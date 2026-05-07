import { GLM_API_URL, GLM_DEFAULT_MODEL, WARDROBE_CATEGORY_META, SEASON_META } from "./config.js";

// ===== 数据模型 =====
// clothingItem: {
//   id, name, category, subCategory, season, color, brand, size,
//   image (base64 or URL), shoppingLink, tags[], note,
//   wearCount, lastWorn, addedAt, favorited
// }
// outfit: { id, name, season, occasion, items:[], image, note, createdAt, favorited }

// ===== 穿搭建议生成 =====

function getCurrentSeason() {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

function buildWardrobeSummary(clothingItems, outfits, season) {
  const filteredItems = clothingItems.filter((item) => item.season.includes(season));
  const byCategory = {};

  for (const item of filteredItems) {
    const meta = WARDROBE_CATEGORY_META[item.category] || {};
    const label = meta.label || item.category;
    if (!byCategory[label]) byCategory[label] = [];
    byCategory[label].push({
      name: item.name,
      color: item.color,
      brand: item.brand,
      subCategory: item.subCategory,
      tags: item.tags,
      wearCount: item.wearCount || 0
    });
  }

  const categoryText = Object.entries(byCategory)
    .map(([label, items]) => {
      const list = items.map((i) => `  - ${i.name}${i.color ? `（${i.color}）` : ""}${i.tags?.length ? ` [${i.tags.join(", ")}]` : ""}，穿过${i.wearCount}次`).join("\n");
      return `${label}（${items.length}件）：\n${list}`;
    })
    .join("\n\n");

  const seasonLabel = SEASON_META[season]?.label || season;
  const recentOutfits = outfits
    .filter((o) => o.season.includes(season))
    .slice(-3)
    .map((o) => `  - ${o.name}：${o.items?.map((id) => {
      const item = clothingItems.find((c) => c.id === id);
      return item?.name || "未知";
    }).join(" + ")}${o.note ? `，备注：${o.note}` : ""}`)
    .join("\n");

  return `## 当前季节：${seasonLabel}

${categoryText || "该季节暂无衣物。"}

${recentOutfits ? `\n## 近期穿搭记录：\n${recentOutfits}` : "暂无穿搭记录。"}`;
}

export function buildOutfitPrompt(clothingItems, outfits, occasion) {
  const season = getCurrentSeason();
  const wardrobeSummary = buildWardrobeSummary(clothingItems, outfits, season);

  return `你是一位专业的穿搭顾问。请根据用户的衣橱数据和需求，给出具体的穿搭建议。

${wardrobeSummary}

## 用户需求
场景：${occasion || "日常通勤"}

## 要求
1. 从用户已有的衣物中挑选合适的单品组合成2-3套穿搭方案
2. 每套方案要列出具体的上装、下装、鞋子和配饰
3. 考虑颜色搭配、风格协调性、穿着频率（优先推荐穿得少的衣物）
4. 每套方案给出简短的搭配理由和适用场合

## 输出格式
对每套方案：
- 方案名称（如"清新通勤风"、"休闲周末风"）
- 搭配单品列表
- 搭配理由
- 小贴士（可选）

最后给出一条整体建议。`;
}

export async function generateOutfitSuggestion(clothingItems, outfits, occasion, apiKey, model) {
  if (!apiKey) {
    return { success: false, error: "请先设置 AI API Key" };
  }

  if (clothingItems.length === 0) {
    return { success: false, error: "衣橱还是空的，请先添加一些衣物" };
  }

  const prompt = buildOutfitPrompt(clothingItems, outfits, occasion);

  try {
    const response = await fetch(GLM_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model || GLM_DEFAULT_MODEL,
        messages: [
          {
            role: "system",
            content: "你是一位专业的穿搭顾问，擅长根据用户的衣橱和个人风格给出实用、时尚的搭配建议。请用中文回复。"
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      const errBody = await response.text();
      let msg = `API 请求失败 (${response.status})`;
      try {
        const errJson = JSON.parse(errBody);
        msg = errJson.error?.message || msg;
      } catch {}
      return { success: false, error: msg };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return { success: false, error: "API 返回内容为空" };
    }

    return { success: true, content };
  } catch (err) {
    return { success: false, error: `网络请求失败: ${err.message}` };
  }
}

// ===== 衣橱统计 =====

export function getWardrobeStats(clothingItems) {
  const total = clothingItems.length;
  const bySeason = { spring: 0, summer: 0, autumn: 0, winter: 0 };
  const byCategory = {};

  for (const item of clothingItems) {
    for (const s of item.season) {
      if (bySeason[s] !== undefined) bySeason[s]++;
    }
    const meta = WARDROBE_CATEGORY_META[item.category];
    const label = meta?.label || item.category;
    byCategory[label] = (byCategory[label] || 0) + 1;
  }

  const leastWorn = [...clothingItems]
    .sort((a, b) => (a.wearCount || 0) - (b.wearCount || 0))
    .slice(0, 5);

  const favorites = clothingItems.filter((item) => item.favorited);

  return { total, bySeason, byCategory, leastWorn, favorites };
}

// ===== 图片压缩工具 =====

export function compressImage(file, maxWidth = 600, quality = 0.7) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = (maxWidth / width) * height;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
