export const PIXELS_PER_MINUTE = 1.18;
export const DEFAULT_DURATION = 60;

export const CATEGORY_META = {
  focus: { label: "专注", color: "#d85f4b" },
  study: { label: "学习", color: "#d39a2f" },
  meeting: { label: "会议", color: "#377cbf" },
  life: { label: "生活", color: "#7a9150" },
  health: { label: "运动", color: "#208d84" },
  admin: { label: "杂务", color: "#c16464" }
};

export const QUICK_TEMPLATES = [
  { id: "deep-work", label: "90 分钟专注", category: "focus", duration: 90, title: "深度专注时段" },
  { id: "standup", label: "30 分钟会议", category: "meeting", duration: 30, title: "同步会议" },
  { id: "workout", label: "60 分钟运动", category: "health", duration: 60, title: "运动训练" },
  { id: "review", label: "45 分钟复盘", category: "study", duration: 45, title: "晚间复盘" }
];

export const HEALTH_METRIC_META = {
  heartRate: { label: "心率", unit: "bpm", icon: "\u2764", color: "#e74c3c", thresholds: { low: 60, high: 100 } },
  stress: { label: "压力", unit: "", icon: "\uD83C\uDF0A", color: "#9b59b6", thresholds: { low: 40, high: 70 } },
  steps: { label: "步数", unit: "步", icon: "\uD83D\uDEB6", color: "#2ecc71" },
  sleep: { label: "睡眠", unit: "h", icon: "\uD83D\uDE34", color: "#3498db", thresholds: { good: 7 } },
  spo2: { label: "血氧", unit: "%", icon: "\uD83E\uDE78", color: "#1abc9c", thresholds: { low: 95 } },
  calories: { label: "卡路里", unit: "kcal", icon: "\uD83D\uDD25", color: "#e67e22" },
  exercise: { label: "运动", unit: "min", icon: "\uD83C\uDFC3", color: "#208d84" }
};

export const GLM_API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions";
export const GLM_DEFAULT_MODEL = "glm-4-flash";

export const TAB_SCHEDULE = "schedule";
export const TAB_ANALYSIS = "analysis";
export const TAB_REPORT = "report";
export const TAB_WARDROBE = "wardrobe";

export const WARDROBE_CATEGORY_META = {
  top: { label: "上装", icon: "\uD83D\uDC55", color: "#d85f4b" },
  bottom: { label: "下装", icon: "\uD83D\uDC54", color: "#377cbf" },
  dress: { label: "连衣裙", icon: "\uD83D\uDC57", color: "#c16464" },
  coat: { label: "外套", icon: "\uD83E\uDDE5", color: "#208d84" },
  shoes: { label: "鞋子", icon: "\uD83D\uDC5E", color: "#7a9150" },
  bag: { label: "包包", icon: "\uD83D\uDC5C", color: "#d39a2f" },
  accessory: { label: "配饰", icon: "\u2728", color: "#9b59b6" },
  other: { label: "其他", icon: "\uD83D\uDCE6", color: "#95a5a6" }
};

export const WARDROBE_SUB_CATEGORIES = {
  top: ["T恤", "衬衫", "卫衣", "毛衣", "背心", "针织衫", "其他上装"],
  bottom: ["牛仔裤", "休闲裤", "西装裤", "短裤", "半身裙", "运动裤", "其他下装"],
  dress: ["长裙", "短裙", "连体裤", "旗袍", "其他连衣裙"],
  coat: ["羽绒服", "棉服", "风衣", "西装外套", "夹克", "大衣", "其他外套"],
  shoes: ["运动鞋", "皮鞋", "凉鞋", "靴子", "帆布鞋", "高跟鞋", "其他鞋子"],
  bag: ["双肩包", "手提包", "斜挎包", "钱包", "其他包"],
  accessory: ["帽子", "围巾", "腰带", "手表", "项链", "耳环", "墨镜", "其他配饰"],
  other: ["内衣", "睡衣", "运动服", "泳衣", "其他"]
};

export const SEASON_META = {
  spring: { label: "春季", icon: "\uD83C\uDF38", color: "#e8a0bf" },
  summer: { label: "夏季", icon: "\u2600\uFE0F", color: "#f39c12" },
  autumn: { label: "秋季", icon: "\uD83C\uDF42", color: "#e67e22" },
  winter: { label: "冬季", icon: "\u2744\uFE0F", color: "#3498db" }
};

export const OCCASION_OPTIONS = [
  "日常通勤", "休闲周末", "运动健身", "约会聚会",
  "商务正式", "旅行出游", "居家休闲", "拍照打卡"
];
