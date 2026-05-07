import { DEFAULT_DURATION, GLM_DEFAULT_MODEL } from "./config.js";
import { addDays, formatDateKey, todayKey } from "./date-utils.js";

const STORAGE_KEY = "timeline-planner-state-v1";
const HEALTH_STORAGE_KEY = "timeline-planner-health-v1";
const REPORT_STORAGE_KEY = "timeline-planner-reports-v1";
const SETTINGS_STORAGE_KEY = "timeline-planner-settings-v1";
const WARDROBE_STORAGE_KEY = "timeline-planner-wardrobe-v1";

function createId() {
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function seedTasks(anchorDate) {
  return [
    {
      id: createId(),
      title: "晨间规划",
      date: anchorDate,
      startMinute: 8 * 60,
      endMinute: 8 * 60 + 30,
      category: "life",
      note: "确认今天最重要的 3 件事",
      done: true
    },
    {
      id: createId(),
      title: "项目主任务推进",
      date: anchorDate,
      startMinute: 9 * 60,
      endMinute: 11 * 60,
      category: "focus",
      note: "优先完成最难的部分",
      done: false
    },
    {
      id: createId(),
      title: "午间散步",
      date: anchorDate,
      startMinute: 12 * 60 + 30,
      endMinute: 13 * 60,
      category: "health",
      note: "离开工位，走一走",
      done: false
    },
    {
      id: createId(),
      title: "沟通与回复",
      date: anchorDate,
      startMinute: 14 * 60,
      endMinute: 14 * 60 + 45,
      category: "meeting",
      note: "统一处理消息和同步事项",
      done: false
    },
    {
      id: createId(),
      title: "晚间复盘",
      date: anchorDate,
      startMinute: 20 * 60,
      endMinute: 20 * 60 + 45,
      category: "study",
      note: "记录完成情况和明天的切入点",
      done: false
    },
    {
      id: createId(),
      title: "第二天预留示例",
      date: addDays(anchorDate, 1),
      startMinute: 9 * 60 + 30,
      endMinute: 10 * 60 + 30,
      category: "focus",
      note: "方便体验前后日期切换",
      done: false
    }
  ];
}

export function loadState() {
  const anchorDate = todayKey();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        selectedDate: anchorDate,
        tasks: seedTasks(anchorDate)
      };
    }

    const parsed = JSON.parse(raw);
    const selectedDate = parsed.selectedDate || anchorDate;
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];

    return { selectedDate, tasks };
  } catch (error) {
    return {
      selectedDate: anchorDate,
      tasks: seedTasks(anchorDate)
    };
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ===== 健康数据存储 =====

export function loadHealthData() {
  try {
    const raw = localStorage.getItem(HEALTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveHealthData(healthRecords) {
  localStorage.setItem(HEALTH_STORAGE_KEY, JSON.stringify(healthRecords));
}

export function upsertHealthRecords(dateKey, records) {
  const all = loadHealthData();
  const existing = all[dateKey] || {};
  for (const [type, data] of Object.entries(records)) {
    if (Array.isArray(data)) {
      existing[type] = data;
    } else if (typeof data === "object" && data !== null) {
      existing[type] = { ...(existing[type] || {}), ...data };
    }
  }
  all[dateKey] = existing;
  saveHealthData(all);
  return all;
}

export function clearHealthRecords(dateKey, type) {
  const all = loadHealthData();
  if (all[dateKey]) {
    if (type) {
      delete all[dateKey][type];
      if (Object.keys(all[dateKey]).length === 0) delete all[dateKey];
    } else {
      delete all[dateKey];
    }
  }
  saveHealthData(all);
  return all;
}

// ===== AI 报告存储 =====

export function loadReports() {
  try {
    const raw = localStorage.getItem(REPORT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveReports(reports) {
  localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(reports));
}

export function upsertReport(dateKey, content) {
  const reports = loadReports();
  const existing = reports.findIndex((r) => r.date === dateKey);
  const report = {
    date: dateKey,
    content,
    generatedAt: new Date().toISOString()
  };
  if (existing >= 0) {
    reports[existing] = report;
  } else {
    reports.push(report);
  }
  reports.sort((a, b) => b.date.localeCompare(a.date));
  saveReports(reports);
  return reports;
}

export function getReport(dateKey) {
  return loadReports().find((r) => r.date === dateKey) || null;
}

// ===== 设置存储 =====

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw
      ? JSON.parse(raw)
      : { glmApiKey: "", glmModel: GLM_DEFAULT_MODEL, activeTab: "schedule" };
  } catch {
    return { glmApiKey: "", glmModel: GLM_DEFAULT_MODEL, activeTab: "schedule" };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function createDraftTask(date, startMinute = 9 * 60, duration = DEFAULT_DURATION) {
  return {
    id: "",
    title: "",
    date,
    startMinute,
    endMinute: Math.min(startMinute + duration, 24 * 60),
    category: "focus",
    note: "",
    done: false
  };
}

export function upsertTask(state, task) {
  const nextTask = {
    id: task.id || createId(),
    title: task.title.trim(),
    date: task.date,
    startMinute: task.startMinute,
    endMinute: task.endMinute,
    category: task.category,
    note: task.note.trim(),
    done: Boolean(task.done)
  };

  const existingIndex = state.tasks.findIndex((item) => item.id === nextTask.id);
  let tasks;

  if (existingIndex === -1) {
    tasks = [...state.tasks, nextTask];
  } else {
    tasks = state.tasks.map((item) => (item.id === nextTask.id ? nextTask : item));
  }

  return {
    ...state,
    selectedDate: nextTask.date,
    tasks
  };
}

export function deleteTask(state, taskId) {
  return {
    ...state,
    tasks: state.tasks.filter((task) => task.id !== taskId)
  };
}

export function toggleTaskDone(state, taskId) {
  return {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === taskId ? { ...task, done: !task.done } : task
    )
  };
}

export function loadDemoForSelectedDate(state) {
  const anchorDate = state.selectedDate || formatDateKey(new Date());
  const demoTasks = seedTasks(anchorDate).filter((task) => task.date === anchorDate);
  const remainingTasks = state.tasks.filter((task) => task.date !== anchorDate);

  return {
    ...state,
    tasks: [...remainingTasks, ...demoTasks]
  };
}

export function copyPreviousDay(state) {
  const previousDate = addDays(state.selectedDate, -1);
  const previousTasks = state.tasks.filter((task) => task.date === previousDate);

  if (previousTasks.length === 0) {
    return null;
  }

  const remainingTasks = state.tasks.filter((task) => task.date !== state.selectedDate);
  const copiedTasks = previousTasks.map((task) => ({
    ...task,
    id: createId(),
    date: state.selectedDate,
    done: false
  }));

  return {
    ...state,
    tasks: [...remainingTasks, ...copiedTasks]
  };
}

// ===== 衣帽间数据存储 =====

function createClothingId() {
  return `cloth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createOutfitId() {
  return `outfit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadWardrobe() {
  try {
    const raw = localStorage.getItem(WARDROBE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { clothing: [], outfits: [] };
  } catch {
    return { clothing: [], outfits: [] };
  }
}

export function saveWardrobe(wardrobe) {
  localStorage.setItem(WARDROBE_STORAGE_KEY, JSON.stringify(wardrobe));
}

export function addClothingItem(wardrobe, item) {
  const newItem = {
    id: createClothingId(),
    name: item.name || "",
    category: item.category || "other",
    subCategory: item.subCategory || "",
    season: item.season || ["spring", "summer", "autumn", "winter"],
    color: item.color || "",
    brand: item.brand || "",
    size: item.size || "",
    image: item.image || "",
    shoppingLink: item.shoppingLink || "",
    tags: item.tags || [],
    note: item.note || "",
    wearCount: 0,
    lastWorn: null,
    addedAt: new Date().toISOString(),
    favorited: false
  };
  wardrobe.clothing.push(newItem);
  saveWardrobe(wardrobe);
  return wardrobe;
}

export function updateClothingItem(wardrobe, id, updates) {
  const index = wardrobe.clothing.findIndex((item) => item.id === id);
  if (index === -1) return wardrobe;
  wardrobe.clothing[index] = { ...wardrobe.clothing[index], ...updates };
  saveWardrobe(wardrobe);
  return wardrobe;
}

export function deleteClothingItem(wardrobe, id) {
  wardrobe.clothing = wardrobe.clothing.filter((item) => item.id !== id);
  wardrobe.outfits = wardrobe.outfits.map((o) => ({
    ...o,
    items: o.items.filter((itemId) => itemId !== id)
  }));
  saveWardrobe(wardrobe);
  return wardrobe;
}

export function toggleClothingFavorite(wardrobe, id) {
  const item = wardrobe.clothing.find((i) => i.id === id);
  if (item) {
    item.favorited = !item.favorited;
    saveWardrobe(wardrobe);
  }
  return wardrobe;
}

export function incrementWearCount(wardrobe, id) {
  const item = wardrobe.clothing.find((i) => i.id === id);
  if (item) {
    item.wearCount = (item.wearCount || 0) + 1;
    item.lastWorn = new Date().toISOString();
    saveWardrobe(wardrobe);
  }
  return wardrobe;
}

export function addOutfit(wardrobe, outfit) {
  const newOutfit = {
    id: createOutfitId(),
    name: outfit.name || "",
    season: outfit.season || ["spring", "summer", "autumn", "winter"],
    occasion: outfit.occasion || "",
    items: outfit.items || [],
    image: outfit.image || "",
    note: outfit.note || "",
    createdAt: new Date().toISOString(),
    favorited: false
  };
  wardrobe.outfits.push(newOutfit);
  saveWardrobe(wardrobe);
  return wardrobe;
}

export function deleteOutfit(wardrobe, id) {
  wardrobe.outfits = wardrobe.outfits.filter((o) => o.id !== id);
  saveWardrobe(wardrobe);
  return wardrobe;
}

export function getClothingBySeason(wardrobe, season) {
  return wardrobe.clothing.filter((item) => item.season.includes(season));
}

export function getClothingByCategory(wardrobe, category) {
  return wardrobe.clothing.filter((item) => item.category === category);
}
