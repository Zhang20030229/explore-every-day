import { GLM_API_URL, GLM_DEFAULT_MODEL } from "./config.js";
import { buildHealthSummaryText, buildTaskHealthText } from "./health-service.js";
import { formatTime } from "./date-utils.js";
import { CATEGORY_META } from "./config.js";

const MAX_CONTEXT_LENGTH = 6000;

export function buildAnalysisPrompt(tasks, healthSummary, taskHealthText) {
  const taskList = tasks.map((t) => {
    const meta = CATEGORY_META[t.category] || CATEGORY_META.focus;
    const status = t.done ? "已完成" : "未完成";
    return `  ${formatTime(t.startMinute)}-${formatTime(t.endMinute)} [${meta.label}] ${t.title}（${status}）${t.note ? ` 备注: ${t.note}` : ""}`;
  }).join("\n");

  const healthText = healthSummary ? buildHealthSummaryText(healthSummary) : "当日无健康数据。";
  const correlation = taskHealthText || "暂无任务与身体数据的关联分析。";

  return `你是一位融合了积极心理学、认知行为疗法（CBT）、生物节律学和职业健康心理学的专业生活分析顾问。请根据用户今天的时间安排和健康手环数据，生成一份温暖、专业、有洞见且可执行的每日身心分析报告。

## 今天的日程安排
${taskList}

## 今天的手环健康数据
${healthText}

## 任务与身体数据关联（含推断情绪）
${correlation}

## 分析要求

请从以下几个维度进行深入分析：

1. **情绪全景图**
   - 综合心率、压力、心率变异性、活动量等指标，描绘全天的情绪变化轨迹
   - 识别情绪高峰（最有活力的时刻）和情绪低谷（最疲惫或压力最大的时刻）
   - 分析情绪转换的模式：从高压到放松、从专注到疲惫等转换是否顺畅
   - 特别关注情绪波动幅度——剧烈波动可能暗示压力管理需要改善

2. **任务-身心关联洞察**
   - 哪些活动让用户身心状态最好（心率平稳、压力较低、推断情绪积极）
   - 哪些活动可能造成了较高的生理/心理负荷（心率偏高、压力持续上升）
   - 活动/任务转换之间的恢复情况——切换间隔是否足够
   - 识别"心流时刻"：高专注 + 适度压力 + 稳定心率的活动

3. **心理学与社会学深度分析**
   - 运用积极心理学理论（PERMA 模型五个维度：积极情绪、投入、关系、意义、成就）评估今天的幸福感
   - 运用心流理论(Csikszentmihalyi)分析哪些活动可能进入了心流状态，哪些活动因为挑战-技能不匹配而产生焦虑或无聊
   - 运用认知行为疗法(CBT)视角：压力较大的时刻是否与特定的认知模式有关（如完美主义倾向、过度担忧等）
   - 引用生物节律学解释精力波动规律（如午后低谷的生理原因）
   - 从社会学角度分析：社交活动（会议、协作）对情绪和压力的具体影响

4. **科学依据与理论支撑**
   - 引用具体的心理学/社会学理论或研究结论来支撑你的分析
   - 在每个关键分析点后标注理论来源（如"基于 Csikszentmihalyi 的心流理论..."、"根据 Yerkes-Dodson 法则，适度压力有助于表现..."）
   - 当数据不足以得出确定结论时，请诚实说明，避免过度解读

5. **个性化、可执行的建议**
   - 针对发现的问题给出 2-3 个具体、可立即执行的建议
   - 建议如何优化日程安排以提升整体幸福感和效率
   - 如果发现情绪管理方面的模式，给出改善情绪调节能力的具体方法（如正念练习、番茄工作法调整、运动安排优化等）
   - 给出明天可以尝试的 2-3 个小改变，并解释为什么这些改变可能有效

## 输出格式
请用温暖、有共鸣的语气撰写报告，像一位关心用户的朋友兼专业顾问。使用以下结构：
- **今日情绪画像**：用 2-3 句话概括今天的整体情绪状态和变化趋势
- **关键发现**（4-6 个要点，每个包含具体数据依据 + 心理/社会学解释 + 理论支撑）
- **情绪高峰时刻**及原因分析
- **需要关注的信号**（如果有），包含潜在风险和改善方向
- **明日优化建议**（具体、可执行，并解释预期效果）`;
}

export async function generateDailyReport(tasks, healthSummary, taskHealthText, apiKey, model) {
  if (!apiKey) {
    return { success: false, error: "请先设置智谱 GLM API Key" };
  }

  if (tasks.length === 0) {
    return { success: false, error: "当天没有任务记录，请先安排日程" };
  }

  const prompt = buildAnalysisPrompt(tasks, healthSummary, taskHealthText);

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
            content: "你是一位专业的生活分析顾问，擅长结合心理学和社会学知识分析人的日常行为和身体数据，给出有深度、有温度的分析报告。你会仔细关注数据中的情绪信号，给出有共鸣的解读。请用中文回复。"
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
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

export function formatReportMarkdown(text) {
  if (!text) return "";

  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  html = html.replace(/^### (.+)$/gm, '<h3 class="report-h3">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="report-h2">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="report-h1">$1</h1>');
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/^- (.+)$/gm, '<li class="report-li">$1</li>');

  html = html.replace(/(<li class="report-li">.*<\/li>)/s, '<ul class="report-ul">$1</ul>');

  html = html.replace(/\n\n/g, '<br><br>');
  html = html.replace(/\n/g, '<br>');

  return html;
}
