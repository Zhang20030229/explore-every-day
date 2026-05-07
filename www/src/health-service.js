import { HEALTH_METRIC_META } from "./config.js";
import { formatTime } from "./date-utils.js";
import { loadHealthData as loadHealthDataFromStorage, saveHealthData as saveHealthDataFromStorage } from "./store.js";

// ===== CSV 解析 =====

function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if ((char === "," || char === "\t") && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSVText(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = parseCSVLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseCSVLine(line);
    const row = {};
    headers.forEach((h, i) => {
      row[h] = values[i] || "";
    });
    return row;
  });
}

function detectDataType(headers) {
  const headerStr = headers.join(",").toLowerCase();

  if (headerStr.includes("心率") || headerStr.includes("heartrate") || headerStr.includes("heart_rate")) {
    return "heartRate";
  }
  if (headerStr.includes("压力") || headerStr.includes("stress")) {
    return "stress";
  }
  if (headerStr.includes("步数") || headerStr.includes("steps") || headerStr.includes("step")) {
    return "steps";
  }
  if (headerStr.includes("睡眠") || headerStr.includes("sleep") || headerStr.includes("入睡") || headerStr.includes("深睡")) {
    return "sleep";
  }
  if (headerStr.includes("血氧") || headerStr.includes("spo2") || headerStr.includes("spo_2") || headerStr.includes("oxygen")) {
    return "spo2";
  }
  if (headerStr.includes("运动类型") || headerStr.includes("运动名称") || headerStr.includes("exercise") || headerStr.includes("workout")) {
    return "exercise";
  }
  if (headerStr.includes("卡路里") || headerStr.includes("calor")) {
    return "calories";
  }
  return null;
}

function extractTimeFromValue(val) {
  if (!val) return null;
  const s = val.trim();
  const match = s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (match) {
    return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  }
  return null;
}

function extractDateFromValue(val) {
  if (!val) return null;
  const s = val.trim();
  const match = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const match2 = s.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (match2) {
    return `${match2[1]}-${match2[2].padStart(2, "0")}-${match2[3].padStart(2, "0")}`;
  }
  return null;
}

function extractMinuteFromRow(row, timeKeys, dateKeys) {
  for (const key of timeKeys) {
    const m = extractTimeFromValue(row[key]);
    if (m !== null) return m;
  }
  for (const key of dateKeys) {
    const m = extractTimeFromValue(row[key]);
    if (m !== null) return m;
  }
  return null;
}

function extractNumberValue(val) {
  if (val === undefined || val === null) return NaN;
  const num = parseFloat(String(val).replace(/[^0-9.\-]/g, ""));
  return num;
}

function extractDateKeyFromRow(row, dateKeys) {
  for (const key of dateKeys) {
    const d = extractDateFromValue(row[key]);
    if (d) return d;
  }
  for (const key of Object.keys(row)) {
    const d = extractDateFromValue(row[key]);
    if (d) return d;
  }
  return null;
}

// ===== 各类数据解析器 =====

function parseHeartRate(rows, targetDate) {
  const timeKeys = ["时间", "开始时间", "记录时间", "time", "start_time", "timestamp", "Time"];
  const records = [];

  for (const row of rows) {
    const minute = extractMinuteFromRow(row, timeKeys, []);
    const value = extractNumberValue(row["心率"] || row["heartRate"] || row["heart_rate"] || row["value"] || row["Value"]);
    if (minute !== null && !isNaN(value) && value > 30 && value < 220) {
      records.push({ minute, value: Math.round(value) });
    }
  }

  return records;
}

function parseStress(rows, targetDate) {
  const timeKeys = ["时间", "记录时间", "time", "start_time", "timestamp", "Time"];
  const records = [];

  for (const row of rows) {
    const minute = extractMinuteFromRow(row, timeKeys, []);
    const value = extractNumberValue(row["压力"] || row["压力值"] || row["stress"] || row["value"] || row["Value"]);
    if (minute !== null && !isNaN(value) && value >= 0 && value <= 100) {
      records.push({ minute, value: Math.round(value) });
    }
  }

  return records;
}

function parseSteps(rows, targetDate) {
  const timeKeys = ["时间", "记录时间", "time", "start_time", "Time"];
  const records = [];

  for (const row of rows) {
    const minute = extractMinuteFromRow(row, timeKeys, []);
    const value = extractNumberValue(row["步数"] || row["steps"] || row["step_count"] || row["value"]);
    if (minute !== null && !isNaN(value) && value >= 0) {
      records.push({ minute, value: Math.round(value) });
    }
  }

  return records;
}

function parseSpo2(rows, targetDate) {
  const timeKeys = ["时间", "记录时间", "time", "start_time", "Time"];
  const records = [];

  for (const row of rows) {
    const minute = extractMinuteFromRow(row, timeKeys, []);
    const value = extractNumberValue(row["血氧"] || row["spo2"] || row["spo_2"] || row["oxygen"] || row["value"]);
    if (minute !== null && !isNaN(value) && value > 70 && value <= 100) {
      records.push({ minute, value: Math.round(value * 10) / 10 });
    }
  }

  return records;
}

function parseSleep(rows, targetDate) {
  const headers = Object.keys(rows[0] || {});

  let startKey = null;
  let endKey = null;
  let deepKey = null;
  let lightKey = null;
  let remKey = null;
  let totalKey = null;

  for (const h of headers) {
    const hl = h.toLowerCase();
    if (hl.includes("入睡") || hl.includes("start")) startKey = h;
    if (hl.includes("起床") || hl.includes("end") || hl.includes("wake")) endKey = h;
    if (hl.includes("深睡") || hl.includes("deep")) deepKey = h;
    if (hl.includes("浅睡") || hl.includes("light")) lightKey = h;
    if (hl.includes("rem") || hl.includes("快速眼动")) remKey = h;
    if (hl.includes("总") || hl.includes("total")) totalKey = h;
  }

  const sleepData = {};

  for (const row of rows) {
    if (startKey) sleepData.start = row[startKey];
    if (endKey) sleepData.end = row[endKey];
    if (deepKey) sleepData.deepMinutes = extractNumberValue(row[deepKey]);
    if (lightKey) sleepData.lightMinutes = extractNumberValue(row[lightKey]);
    if (remKey) sleepData.remMinutes = extractNumberValue(row[remKey]);
    if (totalKey) sleepData.totalMinutes = extractNumberValue(row[totalKey]);
  }

  if (!sleepData.totalMinutes) {
    sleepData.totalMinutes = (sleepData.deepMinutes || 0) + (sleepData.lightMinutes || 0) + (sleepData.remMinutes || 0);
  }

  return sleepData;
}

function parseExercise(rows, targetDate) {
  const records = [];

  for (const row of rows) {
    const type = row["运动类型"] || row["运动名称"] || row["exercise_type"] || row["type"] || row["Type"] || "未知运动";
    const startStr = row["开始时间"] || row["start_time"] || row["startTime"] || "";
    const endStr = row["结束时间"] || row["end_time"] || row["endTime"] || "";
    const duration = extractNumberValue(row["时长(分钟)"] || row["时长"] || row["duration"]);
    const calories = extractNumberValue(row["卡路里"] || row["calories"] || row["calorie"]);
    const avgHR = extractNumberValue(row["平均心率"] || row["avg_heart_rate"]);
    const maxHR = extractNumberValue(row["最大心率"] || row["max_heart_rate"]);
    const steps = extractNumberValue(row["步数"] || row["steps"]);
    const distance = extractNumberValue(row["距离(公里)"] || row["距离"] || row["distance"]);

    const startMinute = extractTimeFromValue(startStr);
    const endMinute = extractTimeFromValue(endStr);

    if (startMinute !== null) {
      records.push({
        type,
        startMinute,
        endMinute: endMinute || (startMinute + (isNaN(duration) ? 60 : duration)),
        duration: isNaN(duration) ? (endMinute ? endMinute - startMinute : 60) : duration,
        calories: isNaN(calories) ? null : calories,
        avgHeartRate: isNaN(avgHR) ? null : avgHR,
        maxHeartRate: isNaN(maxHR) ? null : maxHR,
        steps: isNaN(steps) ? null : steps,
        distance: isNaN(distance) ? null : distance
      });
    }
  }

  return records;
}

// ===== 统一解析入口 =====

export function parseHealthCSV(csvText) {
  const rows = parseCSVText(csvText);
  if (rows.length === 0) {
    return { success: false, error: "文件内容为空或格式无法识别" };
  }

  const headers = Object.keys(rows[0]);
  const dataType = detectDataType(headers);

  if (!dataType) {
    return {
      success: false,
      error: "无法自动识别数据类型。请确认文件来自华为运动健康导出。支持的类型：心率、压力、步数、睡眠、血氧、运动数据。",
      detectedHeaders: headers
    };
  }

  let data = null;
  switch (dataType) {
    case "heartRate":
      data = parseHeartRate(rows);
      break;
    case "stress":
      data = parseStress(rows);
      break;
    case "steps":
      data = parseSteps(rows);
      break;
    case "sleep":
      data = parseSleep(rows);
      break;
    case "spo2":
      data = parseSpo2(rows);
      break;
    case "exercise":
      data = parseExercise(rows);
      break;
    default:
      return { success: false, error: `不支持的类型: ${dataType}` };
  }

  const count = Array.isArray(data) ? data.length : 1;
  return {
    success: true,
    dataType,
    dataTypeLabel: HEALTH_METRIC_META[dataType]?.label || dataType,
    data,
    count
  };
}

// ===== 任务-健康数据关联 =====

export function correlateHealthWithTask(task, healthRecords) {
  if (!healthRecords) return null;

  const result = {};

  const timeSeriesTypes = ["heartRate", "stress", "steps", "spo2"];

  for (const type of timeSeriesTypes) {
    const series = healthRecords[type];
    if (!Array.isArray(series) || series.length === 0) continue;

    const matching = series.filter(
      (r) => r.minute >= task.startMinute && r.minute <= task.endMinute
    );

    if (matching.length === 0) continue;

    const values = matching.map((r) => r.value);
    result[type] = {
      avg: Math.round(values.reduce((s, v) => s + v, 0) / values.length),
      min: Math.min(...values),
      max: Math.max(...values),
      count: matching.length,
      trend: computeTrend(matching)
    };
  }

  if (healthRecords.exercise && Array.isArray(healthRecords.exercise)) {
    const matching = healthRecords.exercise.filter(
      (e) => e.startMinute < task.endMinute && e.endMinute > task.startMinute
    );
    if (matching.length > 0) {
      result.exercise = matching;
    }
  }

  if (healthRecords.sleep && typeof healthRecords.sleep === "object" && Object.keys(healthRecords.sleep).length > 0) {
    const sl = healthRecords.sleep;
    if (task.startMinute < 6 * 60 && task.endMinute > 0) {
      result.sleepContext = sl;
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

function computeTrend(records) {
  if (records.length < 3) return "stable";

  const firstThird = records.slice(0, Math.floor(records.length / 3));
  const lastThird = records.slice(-Math.floor(records.length / 3));

  const firstAvg = firstThird.reduce((s, r) => s + r.value, 0) / firstThird.length;
  const lastAvg = lastThird.reduce((s, r) => s + r.value, 0) / lastThird.length;

  const diff = (lastAvg - firstAvg) / Math.max(firstAvg, 1);

  if (diff > 0.1) return "rising";
  if (diff < -0.1) return "falling";
  return "stable";
}

// ===== 情绪推断模型 =====

const EMOTION_PROFILES = {
  relaxed: {
    label: "放松",
    icon: "😌",
    color: "#2ecc71",
    description: "身心放松，处于舒适状态"
  },
  focused: {
    label: "专注",
    icon: "🧠",
    color: "#377cbf",
    description: "注意力集中，适度投入"
  },
  energized: {
    label: "充沛",
    icon: "⚡",
    color: "#f39c12",
    description: "精力充沛，充满活力"
  },
  joyful: {
    label: "愉悦",
    icon: "😊",
    color: "#e91e8c",
    description: "心情愉快，积极向上"
  },
  calm: {
    label: "平静",
    icon: "☁️",
    color: "#9b59b6",
    description: "内心平和，情绪稳定"
  },
  tired: {
    label: "疲惫",
    icon: "😩",
    color: "#95a5a6",
    description: "体力下降，需要休息"
  },
  anxious: {
    label: "焦虑",
    icon: "😰",
    color: "#e67e22",
    description: "压力偏高，有些紧张"
  },
  stressed: {
    label: "紧张",
    icon: "😬",
    color: "#e74c3c",
    description: "压力较大，处于高负荷状态"
  },
  bored: {
    label: "低迷",
    icon: "😶",
    color: "#7f8c8d",
    description: "活力较低，缺乏动力"
  }
};

/**
 * 根据心率、压力、步数等数据推断任务期间的情绪状态
 */
export function inferEmotionFromHealth(healthCorrelation, taskCategory) {
  if (!healthCorrelation) return null;

  const hr = healthCorrelation.heartRate;
  const stress = healthCorrelation.stress;
  const steps = healthCorrelation.steps;
  const exercise = healthCorrelation.exercise;

  const avgHR = hr?.avg ?? null;
  const stressAvg = stress?.avg ?? null;
  const stressTrend = stress?.trend ?? null;
  const hrTrend = hr?.trend ?? null;
  const isExercise = exercise && exercise.length > 0;

  // 运动中的特殊判断
  if (isExercise) {
    if (avgHR && avgHR >= 120) return { ...EMOTION_PROFILES.energized, confidence: 0.85 };
    return { ...EMOTION_PROFILES.energized, confidence: 0.7 };
  }

  let scores = {};
  // 初始化所有情绪分数
  for (const key of Object.keys(EMOTION_PROFILES)) {
    scores[key] = 0;
  }

  // ---- 基于压力值的推断 ----
  if (stressAvg !== null) {
    if (stressAvg < 25) {
      scores.relaxed += 3;
      scores.calm += 2;
      scores.joyful += 1;
    } else if (stressAvg < 40) {
      scores.relaxed += 2;
      scores.calm += 2;
      scores.joyful += 1;
      scores.focused += 1;
    } else if (stressAvg < 55) {
      scores.focused += 3;
      scores.calm += 1;
      scores.joyful += 1;
    } else if (stressAvg < 70) {
      scores.focused += 1;
      scores.anxious += 2;
      scores.stressed += 1;
    } else if (stressAvg < 85) {
      scores.anxious += 3;
      scores.stressed += 2;
      scores.tired += 1;
    } else {
      scores.stressed += 3;
      scores.anxious += 2;
      scores.tired += 1;
    }

    // 压力趋势加成
    if (stressTrend === "rising") {
      scores.anxious += 1;
      scores.stressed += 1;
      scores.relaxed -= 1;
      scores.calm -= 1;
    } else if (stressTrend === "falling") {
      scores.relaxed += 1;
      scores.calm += 1;
      scores.joyful += 1;
      scores.anxious -= 1;
    }
  }

  // ---- 基于心率的推断 ----
  if (avgHR !== null) {
    if (avgHR < 60) {
      scores.calm += 2;
      scores.tired += 2;
      scores.bored += 1;
    } else if (avgHR < 70) {
      scores.calm += 2;
      scores.relaxed += 1;
      scores.bored += 1;
    } else if (avgHR < 80) {
      scores.focused += 2;
      scores.energized += 1;
      scores.joyful += 1;
    } else if (avgHR < 95) {
      scores.energized += 2;
      scores.anxious += 1;
      scores.joyful += 1;
    } else {
      scores.stressed += 2;
      scores.energized += 1;
      scores.anxious += 1;
    }

    // 心率趋势加成
    if (hrTrend === "rising") {
      scores.anxious += 1;
      scores.energized += 1;
    } else if (hrTrend === "falling") {
      scores.relaxed += 1;
      scores.tired += 1;
      scores.calm += 1;
    }
  }

  // ---- 基于心率变异性的推断（心率范围越大说明波动越大）----
  if (hr && hr.max - hr.min > 30) {
    scores.anxious += 1;
    scores.energized += 1;
  } else if (hr && hr.max - hr.min < 10) {
    scores.calm += 1;
    scores.bored += 1;
  }

  // ---- 基于步数的推断 ----
  if (steps && steps.avg > 0) {
    if (steps.avg > 500) {
      scores.energized += 2;
      scores.joyful += 1;
    } else if (steps.avg > 200) {
      scores.energized += 1;
      scores.joyful += 1;
    }
  }

  // ---- 基于任务类型的先验调整 ----
  if (taskCategory === "focus" || taskCategory === "study") {
    scores.focused += 1;
    scores.tired += 1;
  } else if (taskCategory === "meeting") {
    scores.anxious += 1;
    scores.focused += 1;
  } else if (taskCategory === "health") {
    scores.energized += 1;
    scores.joyful += 1;
    scores.tired += 1;
  } else if (taskCategory === "life") {
    scores.joyful += 1;
    scores.relaxed += 1;
  }

  // ---- 选出得分最高的情绪 ----
  let bestEmotion = "calm";
  let bestScore = -Infinity;
  let totalScore = 0;

  for (const [key, score] of Object.entries(scores)) {
    totalScore += Math.max(score, 0);
    if (score > bestScore) {
      bestScore = score;
      bestEmotion = key;
    }
  }

  // 计算置信度（最高分占总分的比例）
  const confidence = totalScore > 0 ? Math.min(bestScore / totalScore * 1.2, 0.95) : 0.3;
  const profile = EMOTION_PROFILES[bestEmotion];

  // 生成次要情绪（第二高分）
  const sorted = Object.entries(scores).sort(([, a], [, b]) => b - a);
  const secondaryEmotion = sorted.length > 1 && sorted[1][1] > 0 ? EMOTION_PROFILES[sorted[1][0]] : null;

  return {
    ...profile,
    key: bestEmotion,
    confidence: Math.round(confidence * 100) / 100,
    scores,
    secondaryEmotion: secondaryEmotion ? { ...secondaryEmotion, key: sorted[1][0] } : null
  };
}

/**
 * 推断全天整体情绪状态
 */
export function inferDayMoodSummary(taskEmotions) {
  if (!taskEmotions || taskEmotions.length === 0) return null;

  const emotionCounts = {};
  const emotionDurations = {};
  let totalTime = 0;

  for (const item of taskEmotions) {
    if (!item.emotion) continue;
    const key = item.emotion.key;
    const duration = item.duration || 60;
    emotionCounts[key] = (emotionCounts[key] || 0) + 1;
    emotionDurations[key] = (emotionDurations[key] || 0) + duration;
    totalTime += duration;
  }

  if (totalTime === 0) return null;

  // 按持续时间排序，选出主导情绪
  const sorted = Object.entries(emotionDurations).sort(([, a], [, b]) => b - a);
  const primary = sorted[0];
  const secondary = sorted.length > 1 && sorted[1][1] > totalTime * 0.15 ? sorted[1] : null;

  // 计算情绪多样性指数（0-1，越高表示情绪越丰富）
  const uniqueCount = Object.keys(emotionCounts).length;
  const diversity = Math.min(uniqueCount / 5, 1);

  // 判断情绪稳定性
  let stable = true;
  const keys = Object.keys(emotionCounts);
  if (keys.length >= 3) {
    const values = keys.map((k) => emotionDurations[k] / totalTime);
    const maxRatio = Math.max(...values);
    if (maxRatio < 0.5) stable = false;
  }

  const primaryProfile = EMOTION_PROFILES[primary[0]];
  const secondaryProfile = secondary ? EMOTION_PROFILES[secondary[0]] : null;

  // 生成情绪曲线数据点
  const timeline = taskEmotions
    .filter((item) => item.emotion)
    .map((item) => ({
      time: item.startMinute,
      emotion: item.emotion.key,
      label: item.emotion.label,
      color: item.emotion.color
    }))
    .sort((a, b) => a.time - b.time);

  return {
    primary: { ...primaryProfile, key: primary[0], percentage: Math.round(primary[1] / totalTime * 100) },
    secondary: secondaryProfile ? { ...secondaryProfile, key: secondary[0], percentage: Math.round(secondary[1] / totalTime * 100) } : null,
    diversity: Math.round(diversity * 100) / 100,
    stable,
    uniqueEmotions: uniqueCount,
    timeline
  };
}

// ===== 每日健康摘要 =====

export function getDailyHealthSummary(healthRecords) {
  if (!healthRecords || Object.keys(healthRecords).length === 0) {
    return null;
  }

  const summary = { hasData: true };

  if (Array.isArray(healthRecords.heartRate) && healthRecords.heartRate.length > 0) {
    const vals = healthRecords.heartRate.map((r) => r.value);
    summary.heartRate = {
      avg: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length),
      min: Math.min(...vals),
      max: Math.max(...vals),
      count: vals.length
    };
  }

  if (Array.isArray(healthRecords.stress) && healthRecords.stress.length > 0) {
    const vals = healthRecords.stress.map((r) => r.value);
    summary.stress = {
      avg: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length),
      min: Math.min(...vals),
      max: Math.max(...vals),
      count: vals.length
    };
  }

  if (Array.isArray(healthRecords.steps) && healthRecords.steps.length > 0) {
    const total = healthRecords.steps.reduce((s, r) => s + r.value, 0);
    summary.steps = { total: Math.round(total) };
  }

  if (healthRecords.sleep && typeof healthRecords.sleep === "object" && Object.keys(healthRecords.sleep).length > 0) {
    summary.sleep = { ...healthRecords.sleep };
    if (summary.sleep.totalMinutes && !isNaN(summary.sleep.totalMinutes)) {
      summary.sleep.totalHours = Math.round(summary.sleep.totalMinutes / 60 * 10) / 10;
    }
  }

  if (Array.isArray(healthRecords.spo2) && healthRecords.spo2.length > 0) {
    const vals = healthRecords.spo2.map((r) => r.value);
    summary.spo2 = {
      avg: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length * 10) / 10,
      min: Math.min(...vals),
      count: vals.length
    };
  }

  if (Array.isArray(healthRecords.exercise) && healthRecords.exercise.length > 0) {
    summary.exercise = {
      count: healthRecords.exercise.length,
      totalDuration: healthRecords.exercise.reduce((s, e) => s + (e.duration || 0), 0),
      items: healthRecords.exercise
    };
  }

  return summary;
}

// ===== 构建时间轴心率分布 =====

export function getHeartRateTimeline(heartRateRecords) {
  if (!Array.isArray(heartRateRecords) || heartRateRecords.length === 0) return [];

  const sorted = [...heartRateRecords].sort((a, b) => a.minute - b.minute);
  return sorted.map((r) => ({
    minute: r.minute,
    value: r.value,
    time: formatTime(r.minute)
  }));
}

// ===== 为 AI 报告构建数据摘要文本 =====

export function buildHealthSummaryText(summary) {
  if (!summary || !summary.hasData) return "当日无健康数据。";

  const parts = [];

  if (summary.heartRate) {
    const hr = summary.heartRate;
    // 心率变异性评估
    const hrVariability = hr.max - hr.min;
    let hrNote = "";
    if (hrVariability > 40) hrNote = "，波动较大，可能与不同活动强度有关";
    else if (hrVariability < 15) hrNote = "，全天较为平稳";
    parts.push(`全天心率：平均 ${hr.avg} bpm（范围 ${hr.min}-${hr.max}，共 ${hr.count} 条记录${hrNote}）`);
  }

  if (summary.stress) {
    const st = summary.stress;
    const stRange = st.max - st.min;
    let level, levelDetail;
    if (st.avg >= 85) {
      level = "非常高";
      levelDetail = "长期处于高压状态，需要立即关注";
    } else if (st.avg >= 70) {
      level = "偏高";
      levelDetail = "部分时段压力较大，注意调节";
    } else if (st.avg >= 55) {
      level = "中等偏高";
      levelDetail = "有一定压力，但处于可控范围";
    } else if (st.avg >= 40) {
      level = "适中";
      levelDetail = "健康的工作生活压力水平";
    } else if (st.avg >= 25) {
      level = "较低";
      levelDetail = "身心较为放松";
    } else {
      level = "很低";
      levelDetail = "非常放松的状态";
    }
    parts.push(`压力水平：平均 ${st.avg}（${level}，范围 ${st.min}-${st.max}，振幅 ${stRange}）— ${levelDetail}`);
  }

  if (summary.steps) {
    const s = summary.steps.total;
    let stepNote = s >= 10000 ? "优秀，超出推荐目标" : s >= 8000 ? "达标，达到健康推荐量" : s >= 5000 ? "一般，建议增加活动量" : "偏少，建议多走动";
    parts.push(`总步数：${s.toLocaleString()} 步（${stepNote}）`);
  }

  if (summary.sleep && summary.sleep.totalMinutes) {
    const sl = summary.sleep;
    const hours = sl.totalHours || Math.round(sl.totalMinutes / 60 * 10) / 10;
    let sleepQuality;
    if (hours >= 7.5 && sl.deepMinutes >= 100) sleepQuality = "优秀";
    else if (hours >= 7 && sl.deepMinutes >= 60) sleepQuality = "良好";
    else if (hours >= 6) sleepQuality = "一般";
    else sleepQuality = "不足";

    let sleepDetail = `总时长 ${hours} 小时（质量${sleepQuality}）`;
    if (sl.deepMinutes) {
      const deepPct = Math.round(sl.deepMinutes / sl.totalMinutes * 100);
      sleepDetail += `，深睡 ${Math.round(sl.deepMinutes)} 分钟（占比 ${deepPct}%${deepPct >= 20 ? "，比例健康" : "，建议提高"}）`;
    }
    if (sl.remMinutes) {
      sleepDetail += `，REM ${Math.round(sl.remMinutes)} 分钟`;
    }
    parts.push(`睡眠：${sleepDetail}`);
  }

  if (summary.spo2) {
    const sp = summary.spo2;
    let spo2Note = sp.avg >= 98 ? "优秀" : sp.avg >= 96 ? "正常" : "偏低，建议关注";
    parts.push(`血氧饱和度：平均 ${sp.avg}%（最低 ${sp.min}%，${spo2Note}）`);
  }

  if (summary.exercise) {
    const ex = summary.exercise;
    parts.push(`运动：共 ${ex.count} 项，总时长 ${ex.totalDuration} 分钟${ex.totalDuration >= 30 ? "，达到推荐运动量" : "，建议增加运动时间"}`);
    ex.items.forEach((item) => {
      parts.push(`  - ${item.type}：${formatTime(item.startMinute)}-${formatTime(item.endMinute)}（${item.duration} 分钟${item.calories ? `，${item.calories} kcal` : ""}${item.avgHeartRate ? `，平均心率 ${item.avgHeartRate} bpm` : ""}）`);
    });
  }

  return parts.join("\n");
}

export function buildTaskHealthText(tasks, healthRecords) {
  if (!healthRecords) return "";

  const parts = [];
  let hasData = false;

  for (const task of tasks) {
    const corr = correlateHealthWithTask(task, healthRecords);
    if (!corr) continue;
    hasData = true;

    const emotion = inferEmotionFromHealth(corr, task.category);
    let line = `${formatTime(task.startMinute)}-${formatTime(task.endMinute)} 【${task.title}】`;
    if (corr.heartRate) {
      const trend = corr.heartRate.trend === "rising" ? "上升" : corr.heartRate.trend === "falling" ? "下降" : "稳定";
      line += ` — 心率 ${corr.heartRate.avg}bpm（${trend}，范围 ${corr.heartRate.min}-${corr.heartRate.max}）`;
    }
    if (corr.stress) {
      let stressLevel;
      if (corr.stress.avg >= 70) stressLevel = "紧张";
      else if (corr.stress.avg >= 55) stressLevel = "中等偏高";
      else if (corr.stress.avg >= 40) stressLevel = "适中";
      else if (corr.stress.avg >= 25) stressLevel = "较低";
      else stressLevel = "很低";
      const stressTrend = corr.stress.trend === "rising" ? "持续升高" : corr.stress.trend === "falling" ? "逐渐缓解" : "保持平稳";
      line += `，压力 ${corr.stress.avg}（${stressLevel}，${stressTrend}）`;
    }
    if (emotion) {
      line += ` → 推断情绪：${emotion.label}（置信度 ${Math.round(emotion.confidence * 100)}%）`;
      if (emotion.secondaryEmotion) {
        line += `，伴随${emotion.secondaryEmotion.label}感`;
      }
    }
    if (corr.exercise) {
      line += `（含运动活动）`;
    }
    parts.push(line);
  }

  return hasData ? parts.join("\n") : "";
}

// ===== 演示数据生成 =====

function rand(min, max) {
  return Math.round(min + Math.random() * (max - min));
}

export function generateDemoHealthData(dateKey) {
  const heartRate = [];
  const stress = [];
  const steps = [];

  for (let m = 7 * 60; m <= 23 * 60; m += 5) {
    let base = 70;
    if (m >= 9 * 60 && m <= 11 * 60) base = 78; // 工作时段心率稍高
    if (m >= 12 * 60 && m <= 13 * 60) base = 65; // 午休心率低
    if (m >= 14 * 60 && m <= 14 * 60 + 45) base = 75; // 会议
    if (m >= 20 * 60 && m <= 20 * 60 + 45) base = 68; // 复盘放松
    heartRate.push({ minute: m, value: rand(base - 5, base + 8) });
  }

  for (let m = 8 * 60; m <= 22 * 60; m += 10) {
    let base = 35;
    if (m >= 9 * 60 && m <= 11 * 60) base = 55; // 专注压力高
    if (m >= 12 * 60 && m <= 13 * 60) base = 20; // 午休放松
    if (m >= 14 * 60 && m <= 14 * 60 + 45) base = 48; // 会议
    if (m >= 20 * 60 && m <= 20 * 60 + 45) base = 25; // 复盘放松
    stress.push({ minute: m, value: rand(base - 5, base + 10) });
  }

  for (let m = 6 * 60; m <= 22 * 60; m += 30) {
    let base = 50;
    if (m >= 7 * 60 && m <= 7 * 60 + 30) base = 400; // 晨练
    if (m >= 12 * 60 && m <= 12 * 60 + 30) base = 350; // 午间散步
    if (m >= 18 * 60 && m <= 18 * 60 + 30) base = 600; // 晚间散步
    steps.push({ minute: m, value: rand(Math.floor(base * 0.7), Math.ceil(base * 1.3)) });
  }

  const all = {};
  const existing = loadHealthDataFromStorage();
  all[dateKey] = {
    heartRate,
    stress,
    steps,
    sleep: {
      start: "23:15",
      end: "07:05",
      totalMinutes: rand(420, 490),
      deepMinutes: rand(90, 150),
      lightMinutes: rand(180, 240),
      remMinutes: rand(50, 90)
    },
    exercise: [
      { type: "晨跑", startMinute: 7 * 60, endMinute: 7 * 60 + 30, duration: 30, calories: rand(180, 250), avgHeartRate: rand(120, 145), maxHeartRate: rand(150, 170), steps: rand(3000, 5000), distance: rand(3, 5) }
    ]
  };

  const merged = { ...existing, ...all };
  saveHealthDataFromStorage(merged);
  return merged;
}
