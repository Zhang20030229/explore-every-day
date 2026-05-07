import { CATEGORY_META, DEFAULT_DURATION, HEALTH_METRIC_META, PIXELS_PER_MINUTE, QUICK_TEMPLATES, TAB_ANALYSIS, TAB_REPORT, TAB_SCHEDULE, TAB_WARDROBE, WARDROBE_CATEGORY_META, WARDROBE_SUB_CATEGORIES, SEASON_META } from "./config.js";
import {
  addDays,
  formatLongDate,
  formatTime,
  humanizeDuration,
  isToday,
  snapMinute,
  todayKey,
  toMinuteOfDay,
  toTimeInput
} from "./date-utils.js";
import {
  copyPreviousDay,
  createDraftTask,
  deleteTask,
  getReport,
  loadDemoForSelectedDate,
  loadHealthData,
  loadReports,
  loadSettings,
  loadState,
  saveHealthData,
  saveSettings,
  saveState,
  toggleTaskDone,
  upsertHealthRecords,
  upsertReport,
  upsertTask,
  loadWardrobe,
  saveWardrobe,
  addClothingItem,
  updateClothingItem,
  deleteClothingItem,
  toggleClothingFavorite,
  incrementWearCount,
  addOutfit,
  deleteOutfit,
  getClothingBySeason,
  getClothingByCategory
} from "./store.js";
import {
  describeNextTask,
  formatStatDuration,
  getAgendaHint,
  getCapacityMessage,
  getCapacitySegments,
  getSummary,
  getTasksForDate,
  layoutTasks
} from "./schedule-service.js";
import {
  buildTaskHealthText,
  correlateHealthWithTask,
  generateDemoHealthData,
  getDailyHealthSummary,
  getHeartRateTimeline,
  parseHealthCSV,
  inferEmotionFromHealth,
  inferDayMoodSummary
} from "./health-service.js";
import { generateDailyReport, formatReportMarkdown } from "./ai-service.js";
import { generateOutfitSuggestion, getWardrobeStats, compressImage } from "./wardrobe-service.js";

// ===== DOM References =====

const dom = {
  selectedDateLabel: document.querySelector("#selectedDateLabel"),
  selectedDateInput: document.querySelector("#selectedDateInput"),
  quickTemplates: document.querySelector("#quickTemplates"),
  busyHoursValue: document.querySelector("#busyHoursValue"),
  busyHoursHint: document.querySelector("#busyHoursHint"),
  freeHoursValue: document.querySelector("#freeHoursValue"),
  freeHoursHint: document.querySelector("#freeHoursHint"),
  focusHoursValue: document.querySelector("#focusHoursValue"),
  focusHoursHint: document.querySelector("#focusHoursHint"),
  nextTaskValue: document.querySelector("#nextTaskValue"),
  nextTaskHint: document.querySelector("#nextTaskHint"),
  capacityBar: document.querySelector("#capacityBar"),
  capacityMessage: document.querySelector("#capacityMessage"),
  timelineScroll: document.querySelector("#timelineScroll"),
  timeMarks: document.querySelector("#timeMarks"),
  timelineLane: document.querySelector("#timelineLane"),
  taskList: document.querySelector("#taskList"),
  agendaHint: document.querySelector("#agendaHint"),
  taskDialog: document.querySelector("#taskDialog"),
  taskForm: document.querySelector("#taskForm"),
  dialogTitle: document.querySelector("#dialogTitle"),
  formMessage: document.querySelector("#formMessage"),
  deleteTaskButton: document.querySelector("#deleteTaskButton"),
  closeDialogButton: document.querySelector("#closeDialogButton"),
  cancelTaskButton: document.querySelector("#cancelTaskButton"),
  toast: document.querySelector("#toast"),
  taskIdInput: document.querySelector("#taskIdInput"),
  taskTitleInput: document.querySelector("#taskTitleInput"),
  taskDateInput: document.querySelector("#taskDateInput"),
  taskStartInput: document.querySelector("#taskStartInput"),
  taskEndInput: document.querySelector("#taskEndInput"),
  taskCategoryInput: document.querySelector("#taskCategoryInput"),
  taskNoteInput: document.querySelector("#taskNoteInput"),
  taskDoneInput: document.querySelector("#taskDoneInput"),
  // Analysis tab
  analysisDateLabel: document.querySelector("#analysisDateLabel"),
  csvFileInput: document.querySelector("#csvFileInput"),
  importStatus: document.querySelector("#importStatus"),
  healthDataTags: document.querySelector("#healthDataTags"),
  healthSummaryGrid: document.querySelector("#healthSummaryGrid"),
  emotionOverviewCard: document.querySelector("#emotionOverviewCard"),
  emotionOverviewBody: document.querySelector("#emotionOverviewBody"),
  heartRateTimelineCard: document.querySelector("#heartRateTimelineCard"),
  heartRateChart: document.querySelector("#heartRateChart"),
  taskHealthCard: document.querySelector("#taskHealthCard"),
  taskHealthList: document.querySelector("#taskHealthList"),
  // Report tab
  reportDateLabel: document.querySelector("#reportDateLabel"),
  reportLoadingCard: document.querySelector("#reportLoadingCard"),
  reportContentCard: document.querySelector("#reportContentCard"),
  reportTitle: document.querySelector("#reportTitle"),
  reportGeneratedAt: document.querySelector("#reportGeneratedAt"),
  reportBody: document.querySelector("#reportBody"),
  reportEmptyCard: document.querySelector("#reportEmptyCard"),
  reportHistoryCard: document.querySelector("#reportHistoryCard"),
  reportHistoryList: document.querySelector("#reportHistoryList"),
  // Settings
  settingsDialog: document.querySelector("#settingsDialog"),
  settingsForm: document.querySelector("#settingsForm"),
  glmApiKeyInput: document.querySelector("#glmApiKeyInput"),
  glmModelInput: document.querySelector("#glmModelInput"),
  closeSettingsButton: document.querySelector("#closeSettingsButton"),
  cancelSettingsButton: document.querySelector("#cancelSettingsButton"),
  // Tabs
  tabSchedule: document.querySelector("#tabSchedule"),
  tabAnalysis: document.querySelector("#tabAnalysis"),
  tabReport: document.querySelector("#tabReport"),
  tabWardrobe: document.querySelector("#tabWardrobe"),
  // Wardrobe
  wardrobeCategoryTabs: document.querySelector("#wardrobeCategoryTabs"),
  wardrobeStatsGrid: document.querySelector("#wardrobeStatsGrid"),
  wardrobeGrid: document.querySelector("#wardrobeGrid"),
  wardrobeEmpty: document.querySelector("#wardrobeEmpty"),
  wardrobeClothingCount: document.querySelector("#wardrobeClothingCount"),
  wardrobeSort: document.querySelector("#wardrobeSort"),
  outfitList: document.querySelector("#outfitList"),
  outfitEmpty: document.querySelector("#outfitEmpty"),
  outfitOccasion: document.querySelector("#outfitOccasion"),
  outfitLoadingCard: document.querySelector("#outfitLoadingCard"),
  outfitSuggestion: document.querySelector("#outfitSuggestion"),
  // Clothing dialog
  clothingDialog: document.querySelector("#clothingDialog"),
  clothingForm: document.querySelector("#clothingForm"),
  clothingDialogTitle: document.querySelector("#clothingDialogTitle"),
  clothingIdInput: document.querySelector("#clothingIdInput"),
  clothingNameInput: document.querySelector("#clothingNameInput"),
  clothingCategoryInput: document.querySelector("#clothingCategoryInput"),
  clothingSubCategoryInput: document.querySelector("#clothingSubCategoryInput"),
  clothingColorInput: document.querySelector("#clothingColorInput"),
  clothingBrandInput: document.querySelector("#clothingBrandInput"),
  clothingSizeInput: document.querySelector("#clothingSizeInput"),
  clothingTagsInput: document.querySelector("#clothingTagsInput"),
  clothingLinkInput: document.querySelector("#clothingLinkInput"),
  clothingNoteInput: document.querySelector("#clothingNoteInput"),
  clothingImageInput: document.querySelector("#clothingImageInput"),
  clothingImagePreview: document.querySelector("#clothingImagePreview"),
  clothingImagePreviewImg: document.querySelector("#clothingImagePreviewImg"),
  clothingImageUploadLabel: document.querySelector("#clothingImageUploadLabel"),
  clothingFormMessage: document.querySelector("#clothingFormMessage"),
  closeClothingDialog: document.querySelector("#closeClothingDialog"),
  cancelClothingButton: document.querySelector("#cancelClothingButton"),
  deleteClothingButton: document.querySelector("#deleteClothingButton"),
  // Outfit dialog
  outfitDialog: document.querySelector("#outfitDialog"),
  outfitForm: document.querySelector("#outfitForm"),
  outfitNameInput: document.querySelector("#outfitNameInput"),
  outfitOccasionInput: document.querySelector("#outfitOccasionInput"),
  outfitItemPicker: document.querySelector("#outfitItemPicker"),
  outfitSelectedItems: document.querySelector("#outfitSelectedItems"),
  outfitNoteInput: document.querySelector("#outfitNoteInput"),
  outfitFormMessage: document.querySelector("#outfitFormMessage"),
  closeOutfitDialog: document.querySelector("#closeOutfitDialog"),
  cancelOutfitButton: document.querySelector("#cancelOutfitButton")
};

// ===== State =====

let state = loadState();
let settings = loadSettings();
let healthData = loadHealthData();
let reports = loadReports();
let wardrobe = loadWardrobe();
let activeTab = settings.activeTab || TAB_SCHEDULE;
let toastTimer = 0;
let shouldPreserveScroll = false;
let wardrobeSeasonFilter = "all";
let wardrobeCategoryFilter = "all";
let wardrobeClothingImage = "";
let outfitSelectedIds = [];

// ===== Utility =====

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function persist(nextState, message) {
  state = nextState;
  saveState(state);
  renderSchedule();
  if (activeTab === TAB_ANALYSIS) renderAnalysis();
  if (activeTab === TAB_REPORT) renderReport();
  if (message) showToast(message);
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  dom.toast.hidden = false;
  dom.toast.textContent = message;
  toastTimer = window.setTimeout(() => {
    dom.toast.hidden = true;
  }, 2200);
}

function switchTab(tab) {
  activeTab = tab;
  settings = { ...settings, activeTab: tab };
  saveSettings(settings);

  dom.tabSchedule.hidden = tab !== TAB_SCHEDULE;
  dom.tabSchedule.classList.toggle("active", tab === TAB_SCHEDULE);
  dom.tabAnalysis.hidden = tab !== TAB_ANALYSIS;
  dom.tabAnalysis.classList.toggle("active", tab === TAB_ANALYSIS);
  dom.tabReport.hidden = tab !== TAB_REPORT;
  dom.tabReport.classList.toggle("active", tab === TAB_REPORT);
  dom.tabWardrobe.hidden = tab !== TAB_WARDROBE;
  dom.tabWardrobe.classList.toggle("active", tab === TAB_WARDROBE);

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });

  if (tab === TAB_ANALYSIS) renderAnalysis();
  if (tab === TAB_REPORT) renderReport();
  if (tab === TAB_WARDROBE) renderWardrobe();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ===== Schedule Tab: Original Rendering =====

function buildCategoryOptions() {
  dom.taskCategoryInput.innerHTML = Object.entries(CATEGORY_META)
    .map(([value, meta]) => `<option value="${value}">${meta.label}</option>`)
    .join("");
}

function renderQuickTemplates() {
  dom.quickTemplates.innerHTML = QUICK_TEMPLATES.map((template) => {
    const meta = CATEGORY_META[template.category];
    return `
      <button type="button" class="template-chip" data-template-id="${template.id}" style="--chip-color:${meta.color}">
        ${template.label}
      </button>`;
  }).join("");
}

function renderDateSummary() {
  dom.selectedDateLabel.textContent = formatLongDate(state.selectedDate);
  dom.selectedDateInput.value = state.selectedDate;
}

function renderSummary(tasks) {
  const summary = getSummary(tasks, state.selectedDate);
  const nextTask = describeNextTask(summary.nextTask);

  dom.busyHoursValue.textContent = formatStatDuration(summary.busyMinutes);
  dom.busyHoursHint.textContent = `${summary.taskCount} 项安排，已完成 ${summary.completedCount} 项`;
  dom.freeHoursValue.textContent = formatStatDuration(summary.freeMinutes);
  dom.freeHoursHint.textContent = summary.freeMinutes > 6 * 60 ? "还有较充足的缓冲空间" : "建议留出至少 30 分钟机动时间";
  dom.focusHoursValue.textContent = formatStatDuration(summary.focusMinutes);
  dom.focusHoursHint.textContent = summary.focusMinutes >= 2 * 60 ? "主线任务时间比较扎实" : "可以再补一个完整的专注块";
  dom.nextTaskValue.textContent = nextTask.title;
  dom.nextTaskHint.textContent = nextTask.hint;
  dom.capacityMessage.textContent = getCapacityMessage(summary);
  dom.agendaHint.textContent = getAgendaHint(summary);

  const segments = getCapacitySegments(tasks);
  dom.capacityBar.innerHTML = segments
    .map((segment) => {
      const classes = ["capacity-segment"];
      if (segment.state === "busy") classes.push("busy");
      if (segment.state === "conflict") classes.push("conflict");
      const style = segment.color ? ` style="--segment-color:${segment.color}"` : "";
      return `<span class="${classes.join(" ")}" title="${escapeHtml(segment.label)}"${style}></span>`;
    })
    .join("");
}

function renderTimeMarks() {
  const totalHeight = 24 * 60 * PIXELS_PER_MINUTE;
  document.documentElement.style.setProperty("--timeline-height", `${totalHeight}px`);
  dom.timeMarks.innerHTML = Array.from({ length: 24 }, (_, hour) => {
    const top = hour * 60 * PIXELS_PER_MINUTE;
    return `<div class="time-label" style="top:${top}px">${String(hour).padStart(2, "0")}:00</div>`;
  }).join("");
}

function renderTimeline(tasks) {
  const layout = layoutTasks(tasks);
  const dayHealth = healthData[state.selectedDate] || null;

  const hourLines = Array.from({ length: 25 }, (_, hour) => {
    const top = hour * 60 * PIXELS_PER_MINUTE;
    return `<div class="hour-line" style="top:${top}px"></div>`;
  }).join("");

  const halfLines = Array.from({ length: 24 }, (_, hour) => {
    const top = (hour * 60 + 30) * PIXELS_PER_MINUTE;
    return `<div class="half-line" style="top:${top}px"></div>`;
  }).join("");

  const taskBlocks = layout.map((task) => {
    const meta = CATEGORY_META[task.category] || CATEGORY_META.focus;
    const gap = 8;
    const top = task.startMinute * PIXELS_PER_MINUTE;
    const height = Math.max((task.endMinute - task.startMinute) * PIXELS_PER_MINUTE, 56);
    const width = `calc((100% - ${(task.totalColumns - 1) * gap}px) / ${task.totalColumns})`;
    const left = `calc(${task.columnIndex} * (${width} + ${gap}px))`;
    const note = task.note ? `<p class="task-note">${escapeHtml(task.note)}</p>` : "";

    // Health overlay on task blocks
    let healthOverlay = "";
    if (dayHealth && height > 80) {
      const corr = correlateHealthWithTask(task, dayHealth);
      if (corr) {
        const badges = [];
        if (corr.heartRate) {
          const trendIcon = corr.heartRate.trend === "rising" ? "^" : corr.heartRate.trend === "falling" ? "v" : "-";
          badges.push(`<span class="task-hr-badge">&#10084; ${corr.heartRate.avg} ${trendIcon}</span>`);
        }
        if (corr.stress) {
          const stressColor = corr.stress.avg < 25 ? "#2ecc71" : corr.stress.avg < 40 ? "#27ae60" : corr.stress.avg < 55 ? "#27ae60" : corr.stress.avg < 70 ? "#e67e22" : corr.stress.avg < 85 ? "#e74c3c" : "#c0392b";
          badges.push(`<span class="task-stress-badge" style="color:${stressColor}">&#127756; ${corr.stress.avg}</span>`);
        }
        if (badges.length > 0) {
          healthOverlay = `<div class="task-health-overlay">${badges.join("")}</div>`;
        }
      }
    }

    return `
      <button type="button" class="task-block ${task.done ? "done" : ""} ${task.isConflict ? "is-conflict" : ""}"
        data-task-id="${task.id}"
        style="top:${top}px;height:${height}px;left:${left};width:${width};--task-color:${meta.color}"
        title="${escapeHtml(`${task.title} ${formatTime(task.startMinute)}-${formatTime(task.endMinute)}`)}">
        <span class="task-category">${meta.label}</span>
        <p class="task-title">${escapeHtml(task.title)}</p>
        <span class="task-time">${formatTime(task.startMinute)} - ${formatTime(task.endMinute)}</span>
        ${note}
        ${healthOverlay}
      </button>`;
  }).join("");

  const currentLine = isToday(state.selectedDate)
    ? (() => {
        const now = new Date();
        const minute = now.getHours() * 60 + now.getMinutes();
        return `<div class="current-line" style="top:${minute * PIXELS_PER_MINUTE}px"></div>`;
      })()
    : "";

  dom.timelineLane.innerHTML = `${hourLines}${halfLines}${currentLine}${taskBlocks}`;
}

function renderTaskList(tasks) {
  if (tasks.length === 0) {
    dom.taskList.innerHTML = `<li class="task-empty">这一天还没有任何安排。你可以点击上方"新增日程"，也可以直接点时间轴上的空白区域快速排一件事。</li>`;
    return;
  }

  dom.taskList.innerHTML = tasks.map((task) => {
    const meta = CATEGORY_META[task.category] || CATEGORY_META.focus;
    return `
      <li class="task-item">
        <div class="task-item-head">
          <button type="button" class="task-toggle ${task.done ? "is-done" : ""}" data-action="toggle-done"
            data-task-id="${task.id}" style="--task-color:${meta.color}"
            aria-label="${task.done ? "标记为未完成" : "标记为已完成"}"></button>
          <div class="task-main">
            <h3>${escapeHtml(task.title)}</h3>
            ${task.note ? `<p>${escapeHtml(task.note)}</p>` : ""}
          </div>
        </div>
        <div class="task-meta">
          <span class="meta-pill">${meta.label}</span>
          <span class="meta-pill">${formatTime(task.startMinute)} - ${formatTime(task.endMinute)}</span>
          <span class="meta-pill">${humanizeDuration(task.endMinute - task.startMinute)}</span>
          ${task.isConflict ? '<span class="meta-pill">时间冲突</span>' : ""}
        </div>
        <div class="task-item-actions">
          <button class="button-secondary" type="button" data-action="edit-task" data-task-id="${task.id}">编辑</button>
        </div>
      </li>`;
  }).join("");
}

function renderSchedule() {
  renderDateSummary();
  renderTimeMarks();
  const tasks = getTasksForDate(state.tasks, state.selectedDate);
  const laidOutTasks = layoutTasks(tasks);
  renderSummary(laidOutTasks);
  renderTimeline(tasks);
  renderTaskList(laidOutTasks);
  if (shouldPreserveScroll) {
    shouldPreserveScroll = false;
  } else {
    scrollTimelineIntoView(laidOutTasks);
  }
}

// ===== Analysis Tab Rendering =====

function renderAnalysis() {
  dom.analysisDateLabel.textContent = formatLongDate(state.selectedDate);
  const dayHealth = healthData[state.selectedDate] || null;
  renderHealthDataTags(dayHealth);

  if (!dayHealth || Object.keys(dayHealth).length === 0) {
    dom.healthSummaryGrid.hidden = true;
    dom.emotionOverviewCard.hidden = true;
    dom.heartRateTimelineCard.hidden = true;
    dom.taskHealthCard.hidden = true;
    return;
  }

  const summary = getDailyHealthSummary(dayHealth);
  renderHealthSummaryCards(summary);
  renderEmotionOverview(dayHealth);
  renderHeartRateChart(dayHealth.heartRate, dayHealth);
  renderTaskHealthCorrelation(dayHealth);
}

function renderHealthDataTags(dayHealth) {
  if (!dayHealth || Object.keys(dayHealth).length === 0) {
    dom.healthDataTags.innerHTML = "";
    return;
  }

  const typeOrder = ["heartRate", "stress", "steps", "sleep", "spo2", "calories", "exercise"];
  dom.healthDataTags.innerHTML = typeOrder
    .filter((type) => dayHealth[type])
    .map((type) => {
      const meta = HEALTH_METRIC_META[type] || {};
      const count = Array.isArray(dayHealth[type]) ? dayHealth[type].length : 1;
      return `<span class="health-tag">
        <span class="health-tag-dot" style="background:${meta.color || "#999"}"></span>
        ${meta.label || type}
        <button class="health-tag-remove" data-action="remove-health" data-type="${type}" title="移除">&times;</button>
      </span>`;
    })
    .join("");
}

function renderHealthSummaryCards(summary) {
  if (!summary) {
    dom.healthSummaryGrid.hidden = true;
    return;
  }
  dom.healthSummaryGrid.hidden = false;

  const cards = [];

  if (summary.heartRate) {
    cards.push({
      icon: HEALTH_METRIC_META.heartRate.icon,
      color: HEALTH_METRIC_META.heartRate.color,
      label: "心率",
      value: `${summary.heartRate.avg}`,
      unit: "bpm",
      detail: `最低 ${summary.heartRate.min} / 最高 ${summary.heartRate.max}（${summary.heartRate.count} 条记录）`
    });
  }

  if (summary.stress) {
    const level = summary.stress.avg >= 85 ? "非常高" : summary.stress.avg >= 70 ? "偏高" : summary.stress.avg >= 55 ? "中等偏高" : summary.stress.avg >= 40 ? "适中" : summary.stress.avg >= 25 ? "较低" : "很低";
    cards.push({
      icon: HEALTH_METRIC_META.stress.icon,
      color: HEALTH_METRIC_META.stress.color,
      label: "压力",
      value: `${summary.stress.avg}`,
      unit: "",
      detail: `${level}（${summary.stress.min}-${summary.stress.max}）`
    });
  }

  if (summary.steps) {
    cards.push({
      icon: HEALTH_METRIC_META.steps.icon,
      color: HEALTH_METRIC_META.steps.color,
      label: "步数",
      value: summary.steps.total.toLocaleString(),
      unit: "步",
      detail: summary.steps.total >= 8000 ? "达标" : "未达 8000 步目标"
    });
  }

  if (summary.sleep && summary.sleep.totalMinutes) {
    const hours = Math.round(summary.sleep.totalMinutes / 60 * 10) / 10;
    const quality = hours >= 7 ? "充足" : hours >= 6 ? "一般" : "不足";
    cards.push({
      icon: HEALTH_METRIC_META.sleep.icon,
      color: HEALTH_METRIC_META.sleep.color,
      label: "睡眠",
      value: `${hours}`,
      unit: "h",
      detail: `质量${quality}` + (summary.sleep.deepMinutes ? `，深睡 ${Math.round(summary.sleep.deepMinutes)} 分钟` : "")
    });
  }

  if (summary.spo2) {
    cards.push({
      icon: HEALTH_METRIC_META.spo2.icon,
      color: HEALTH_METRIC_META.spo2.color,
      label: "血氧",
      value: `${summary.spo2.avg}`,
      unit: "%",
      detail: `最低 ${summary.spo2.min}%`
    });
  }

  if (summary.exercise) {
    cards.push({
      icon: HEALTH_METRIC_META.exercise.icon,
      color: HEALTH_METRIC_META.exercise.color,
      label: "运动",
      value: `${summary.exercise.totalDuration}`,
      unit: "min",
      detail: `${summary.exercise.count} 项运动`
    });
  }

  dom.healthSummaryGrid.innerHTML = cards.map((c) => `
    <div class="health-metric-card">
      <div class="health-metric-icon" style="background:${c.color}22;color:${c.color}">${c.icon}</div>
      <div class="health-metric-body">
        <p class="health-metric-label">${c.label}</p>
        <p class="health-metric-value" style="color:${c.color}">${c.value}<small style="font-size:0.7em;margin-left:0.2em;opacity:0.7">${c.unit}</small></p>
        <p class="health-metric-detail">${c.detail}</p>
      </div>
    </div>`).join("");
}

function renderHeartRateChart(hrRecords, dayHealth) {
  if (!Array.isArray(hrRecords) || hrRecords.length === 0) {
    dom.heartRateTimelineCard.hidden = true;
    return;
  }
  dom.heartRateTimelineCard.hidden = false;

  const sorted = [...hrRecords].sort((a, b) => a.minute - b.minute);
  const minVal = Math.min(...sorted.map((r) => r.value));
  const maxVal = Math.max(...sorted.map((r) => r.value));
  const range = Math.max(maxVal - minVal, 1);
  const chartHeight = 140;

  const bars = sorted.map((r) => {
    const pct = (r.value - minVal) / range;
    const barHeight = Math.max(4, pct * (chartHeight - 20));
    const leftPct = (r.minute / 1440) * 100;
    const opacity = 0.4 + pct * 0.6;
    return `<div class="hr-chart-bar" style="left:${leftPct}%;height:${barHeight}px;opacity:${opacity};background:${pct > 0.7 ? "rgba(231,76,60,0.9)" : pct > 0.4 ? "rgba(231,76,60,0.6)" : "rgba(46,204,113,0.6)"}"></div>`;
  }).join("");

  // Task overlays
  const tasks = getTasksForDate(state.tasks, state.selectedDate);
  const taskOverlays = tasks.map((t) => {
    const left = (t.startMinute / 1440) * 100;
    const width = ((t.endMinute - t.startMinute) / 1440) * 100;
    const meta = CATEGORY_META[t.category] || CATEGORY_META.focus;
    return `<div class="hr-task-overlay" style="left:${left}%;width:${width}%;border-color:${meta.color}55">
      <span class="hr-task-label" style="color:${meta.color}">${escapeHtml(t.title)}</span>
    </div>`;
  }).join("");

  dom.heartRateChart.innerHTML = `${taskOverlays}${bars}`;
}

// ===== 情绪概览渲染 =====

function renderEmotionOverview(dayHealth) {
  const tasks = getTasksForDate(state.tasks, state.selectedDate);
  if (tasks.length === 0) {
    dom.emotionOverviewCard.hidden = true;
    return;
  }

  // 为每个任务推断情绪
  const taskEmotions = [];
  for (const task of tasks) {
    const corr = correlateHealthWithTask(task, dayHealth);
    if (!corr) continue;
    const emotion = inferEmotionFromHealth(corr, task.category);
    taskEmotions.push({
      task,
      correlation: corr,
      emotion,
      startMinute: task.startMinute,
      duration: task.endMinute - task.startMinute
    });
  }

  if (taskEmotions.length === 0) {
    dom.emotionOverviewCard.hidden = true;
    return;
  }

  dom.emotionOverviewCard.hidden = false;
  const moodSummary = inferDayMoodSummary(taskEmotions);

  let html = "";

  // 主导情绪总结
  if (moodSummary) {
    html += `<div class="emotion-summary-row">
      <div class="emotion-primary">
        <span class="emotion-primary-icon">${moodSummary.primary.icon}</span>
        <div>
          <p class="emotion-primary-label">主导情绪：${moodSummary.primary.label}</p>
          <p class="emotion-primary-pct">占比 ${moodSummary.primary.percentage}%</p>
        </div>
      </div>`;

    if (moodSummary.secondary) {
      html += `<div class="emotion-secondary">
        <span class="emotion-secondary-icon">${moodSummary.secondary.icon}</span>
        <div>
          <p class="emotion-secondary-label">${moodSummary.secondary.label}</p>
          <p class="emotion-secondary-pct">${moodSummary.secondary.percentage}%</p>
        </div>
      </div>`;
    }

    html += `<div class="emotion-meta">
      <span class="emotion-meta-item" title="情绪种类数">${moodSummary.uniqueEmotions} 种情绪</span>
      <span class="emotion-meta-item" title="情绪多样性">${moodSummary.diversity >= 0.6 ? "丰富" : moodSummary.diversity >= 0.3 ? "适中" : "单一"}</span>
      <span class="emotion-meta-item" title="情绪稳定性">${moodSummary.stable ? "较稳定" : "波动较大"}</span>
    </div></div>`;
  }

  // 情绪时间线
  html += `<div class="emotion-timeline">`;
  html += `<p class="emotion-timeline-title">情绪变化轨迹</p>`;
  html += `<div class="emotion-timeline-track">`;

  for (const item of taskEmotions) {
    const emotion = item.emotion;
    if (!emotion) continue;
    const leftPct = (item.startMinute / 1440) * 100;
    const widthPct = Math.max((item.duration / 1440) * 100, 2);
    const meta = CATEGORY_META[item.task.category] || CATEGORY_META.focus;

    html += `<div class="emotion-timeline-segment" style="left:${leftPct}%;width:${widthPct}%;background:${emotion.color}"
      title="${formatTime(item.startMinute)}-${formatTime(item.task.endMinute)} ${escapeHtml(item.task.title)}：${emotion.label}">
      <span class="emotion-timeline-icon">${emotion.icon}</span>
    </div>`;
  }

  html += `</div>`;

  // 情绪图例
  const emotionKeys = [...new Set(taskEmotions.map((i) => i.emotion?.key).filter(Boolean))];
  html += `<div class="emotion-legend">`;
  for (const key of emotionKeys) {
    const profile = item => item.emotion?.key === key;
    const matching = taskEmotions.find(profile);
    if (!matching || !matching.emotion) continue;
    html += `<span class="emotion-legend-item" style="--legend-color:${matching.emotion.color}">
      <span class="emotion-legend-dot" style="background:${matching.emotion.color}"></span>
      ${matching.emotion.icon} ${matching.emotion.label}
    </span>`;
  }
  html += `</div></div>`;

  // 各任务情绪详情
  html += `<div class="emotion-task-list">`;
  for (const item of taskEmotions) {
    const emotion = item.emotion;
    if (!emotion) continue;
    const meta = CATEGORY_META[item.task.category] || CATEGORY_META.focus;
    const corr = item.correlation;

    let metrics = "";
    if (corr.heartRate) {
      const trendIcon = corr.heartRate.trend === "rising" ? "↑" : corr.heartRate.trend === "falling" ? "↓" : "→";
      metrics += `<span class="emotion-metric">&#10084; ${corr.heartRate.avg} bpm ${trendIcon}</span>`;
    }
    if (corr.stress) {
      const stressLevel = corr.stress.avg >= 70 ? "紧张" : corr.stress.avg >= 55 ? "偏高" : corr.stress.avg >= 40 ? "适中" : corr.stress.avg >= 25 ? "较低" : "很低";
      metrics += `<span class="emotion-metric">&#127756; ${corr.stress.avg}（${stressLevel}）</span>`;
    }

    html += `<div class="emotion-task-item" style="--emotion-color:${emotion.color}">
      <div class="emotion-task-head">
        <span class="emotion-task-time">${formatTime(item.task.startMinute)} - ${formatTime(item.task.endMinute)}</span>
        <span class="emotion-task-name">${escapeHtml(item.task.title)}</span>
        <span class="emotion-badge" style="background:${emotion.color}18;color:${emotion.color}">
          ${emotion.icon} ${emotion.label}
          <small class="emotion-confidence">${Math.round(emotion.confidence * 100)}%</small>
        </span>
      </div>
      <div class="emotion-task-metrics">${metrics}</div>
      ${emotion.secondaryEmotion ? `<p class="emotion-secondary-hint">伴随情绪：${emotion.secondaryEmotion.icon} ${emotion.secondaryEmotion.label}</p>` : ""}
    </div>`;
  }
  html += `</div>`;

  dom.emotionOverviewBody.innerHTML = html;
}

// ===== 任务-身体关联渲染 =====

function renderTaskHealthCorrelation(dayHealth) {
  const tasks = getTasksForDate(state.tasks, state.selectedDate);
  const items = [];

  for (const task of tasks) {
    const corr = correlateHealthWithTask(task, dayHealth);
    if (!corr) continue;

    const metrics = [];

    if (corr.heartRate) {
      const trendLabel = corr.heartRate.trend === "rising" ? "上升" : corr.heartRate.trend === "falling" ? "下降" : "稳定";
      const trendClass = corr.heartRate.trend === "rising" ? "trend-up" : corr.heartRate.trend === "falling" ? "trend-down" : "trend-stable";
      metrics.push(`<span class="task-health-badge" style="color:#e74c3c">&#10084; ${corr.heartRate.avg} bpm <span class="badge-trend ${trendClass}">${trendLabel}</span></span>`);
    }

    if (corr.stress) {
      const stressColor = corr.stress.avg < 25 ? "#2ecc71" : corr.stress.avg < 40 ? "#27ae60" : corr.stress.avg < 55 ? "#27ae60" : corr.stress.avg < 70 ? "#e67e22" : corr.stress.avg < 85 ? "#e74c3c" : "#c0392b";
      const stressLevel = corr.stress.avg >= 85 ? "非常紧张" : corr.stress.avg >= 70 ? "紧张" : corr.stress.avg >= 55 ? "中等偏高" : corr.stress.avg >= 40 ? "适中" : corr.stress.avg >= 25 ? "较低" : "很低";
      metrics.push(`<span class="task-health-badge" style="color:${stressColor}">&#127756; ${corr.stress.avg}（${stressLevel}）</span>`);
    }

    if (corr.exercise) {
      metrics.push(`<span class="task-health-badge" style="color:#208d84">&#127939; 运动中</span>`);
    }

    items.push(`
      <div class="task-health-item">
        <div class="task-health-head">
          <span class="task-health-time">${formatTime(task.startMinute)} - ${formatTime(task.endMinute)}</span>
          <span class="task-health-title">${escapeHtml(task.title)}</span>
        </div>
        <div class="task-health-metrics">${metrics.join("")}</div>
      </div>`);
  }

  if (items.length === 0) {
    dom.taskHealthCard.hidden = true;
    return;
  }

  dom.taskHealthCard.hidden = false;
  dom.taskHealthList.innerHTML = items.join("");
}

// ===== Report Tab Rendering =====

function renderReport() {
  dom.reportDateLabel.textContent = formatLongDate(state.selectedDate);
  const existing = getReport(state.selectedDate);

  if (existing) {
    dom.reportEmptyCard.hidden = true;
    dom.reportContentCard.hidden = false;
    dom.reportTitle.textContent = `${formatLongDate(state.selectedDate)} 身心报告`;
    dom.reportGeneratedAt.textContent = `生成于 ${new Date(existing.generatedAt).toLocaleString("zh-CN")}`;
    dom.reportBody.innerHTML = formatReportMarkdown(existing.content);
  } else {
    dom.reportEmptyCard.hidden = false;
    dom.reportContentCard.hidden = true;
  }

  // History
  const otherReports = reports.filter((r) => r.date !== state.selectedDate);
  if (otherReports.length > 0) {
    dom.reportHistoryCard.hidden = false;
    dom.reportHistoryList.innerHTML = otherReports.slice(0, 10).map((r) => {
      const preview = r.content.replace(/[#*\-\n]/g, " ").slice(0, 60);
      return `<li class="report-history-item" data-report-date="${r.date}">
        <span class="report-history-date">${formatLongDate(r.date)}</span>
        <span class="report-history-preview">${escapeHtml(preview)}</span>
        <span class="report-history-arrow">&#8250;</span>
      </li>`;
    }).join("");
  } else {
    dom.reportHistoryCard.hidden = true;
  }
}

async function handleGenerateReport() {
  if (!settings.glmApiKey) {
    switchTab(TAB_REPORT);
    openSettings();
    showToast("请先设置 API Key");
    return;
  }

  const tasks = getTasksForDate(state.tasks, state.selectedDate);
  if (tasks.length === 0) {
    showToast("当天没有任务记录，无法生成报告");
    return;
  }

  dom.reportLoadingCard.hidden = false;
  dom.reportEmptyCard.hidden = true;
  dom.reportContentCard.hidden = true;

  const dayHealth = healthData[state.selectedDate] || null;
  const summary = getDailyHealthSummary(dayHealth);
  const taskHealthText = buildTaskHealthText(tasks, dayHealth);

  const result = await generateDailyReport(tasks, summary, taskHealthText, settings.glmApiKey, settings.glmModel);

  dom.reportLoadingCard.hidden = true;

  if (!result.success) {
    showToast(result.error || "报告生成失败");
    dom.reportEmptyCard.hidden = false;
    return;
  }

  reports = upsertReport(state.selectedDate, result.content);
  renderReport();
  showToast("报告生成成功");
}

// ===== Settings =====

function openSettings() {
  dom.glmApiKeyInput.value = settings.glmApiKey || "";
  dom.glmModelInput.value = settings.glmModel || "glm-4-flash";
  dom.settingsDialog.showModal();
  window.setTimeout(() => dom.glmApiKeyInput.focus(), 40);
}

function closeSettings() {
  dom.settingsDialog.close();
}

function saveSettingsFromForm(e) {
  e.preventDefault();
  settings = {
    ...settings,
    glmApiKey: dom.glmApiKeyInput.value.trim(),
    glmModel: dom.glmModelInput.value
  };
  saveSettings(settings);
  closeSettings();
  showToast("设置已保存");
}

// ===== CSV Import =====

function handleCSVImport(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target.result;
    const result = parseHealthCSV(text);

    if (!result.success) {
      dom.importStatus.hidden = false;
      dom.importStatus.className = "import-status error";
      dom.importStatus.textContent = result.error;
      if (result.detectedHeaders) {
        dom.importStatus.textContent += `\n识别到的列: ${result.detectedHeaders.join(", ")}`;
      }
      return;
    }

    healthData = upsertHealthRecords(state.selectedDate, { [result.dataType]: result.data });
    dom.importStatus.hidden = false;
    dom.importStatus.className = "import-status success";
    dom.importStatus.textContent = `成功导入 ${result.dataTypeLabel} 数据（${result.count} 条记录）`;
    renderAnalysis();
    showToast(`已导入 ${result.dataTypeLabel} 数据`);
  };
  reader.readAsText(file);
}

function handleLoadDemoHealth() {
  healthData = generateDemoHealthData(state.selectedDate);
  dom.importStatus.hidden = false;
  dom.importStatus.className = "import-status success";
  dom.importStatus.textContent = "已载入演示健康数据（心率、压力、步数、睡眠）";
  renderAnalysis();
  showToast("演示健康数据已载入");
}

// ===== Task Editor (unchanged core logic) =====

function findTaskById(taskId) {
  return state.tasks.find((task) => task.id === taskId) || null;
}

function getSuggestedStart(duration = DEFAULT_DURATION) {
  const tasks = getTasksForDate(state.tasks, state.selectedDate);
  const lastTask = tasks[tasks.length - 1];

  if (isToday(state.selectedDate)) {
    const now = new Date();
    const currentMinute = snapMinute(now.getHours() * 60 + now.getMinutes(), 15);
    const candidate = Math.max(lastTask ? lastTask.endMinute + 15 : 8 * 60, currentMinute);
    return Math.min(candidate, 24 * 60 - duration);
  }

  return Math.min(lastTask ? lastTask.endMinute + 15 : 8 * 60, 24 * 60 - duration);
}

function openEditor(task, mode = "create") {
  dom.dialogTitle.textContent = mode === "edit" ? "编辑日程" : "新增日程";
  dom.formMessage.textContent = "";
  dom.taskIdInput.value = task.id || "";
  dom.taskTitleInput.value = task.title || "";
  dom.taskDateInput.value = task.date;
  dom.taskStartInput.value = toTimeInput(task.startMinute);
  dom.taskEndInput.value = toTimeInput(task.endMinute);
  dom.taskCategoryInput.value = task.category;
  dom.taskNoteInput.value = task.note || "";
  dom.taskDoneInput.checked = Boolean(task.done);
  dom.deleteTaskButton.hidden = mode !== "edit";
  dom.taskDialog.showModal();
  window.setTimeout(() => dom.taskTitleInput.focus(), 40);
}

function closeEditor() {
  dom.taskDialog.close();
}

function saveTaskFromForm(event) {
  event.preventDefault();
  const title = dom.taskTitleInput.value.trim();
  const date = dom.taskDateInput.value;
  const startMinute = toMinuteOfDay(dom.taskStartInput.value);
  const endMinute = toMinuteOfDay(dom.taskEndInput.value);

  if (!title) { dom.formMessage.textContent = "请先填写任务标题。"; return; }
  if (!date) { dom.formMessage.textContent = "请选择日期。"; return; }
  if (endMinute <= startMinute) { dom.formMessage.textContent = "结束时间需要晚于开始时间。"; return; }

  const nextState = upsertTask(state, {
    id: dom.taskIdInput.value, title, date, startMinute, endMinute,
    category: dom.taskCategoryInput.value, note: dom.taskNoteInput.value, done: dom.taskDoneInput.checked
  });

  closeEditor();
  shouldPreserveScroll = true;
  persist(nextState, "安排已保存");
}

// ===== Action Handler =====

function handleAction(action, taskId) {
  if (action === "prev-day") {
    persist({ ...state, selectedDate: addDays(state.selectedDate, -1) });
    return;
  }
  if (action === "next-day") {
    persist({ ...state, selectedDate: addDays(state.selectedDate, 1) });
    return;
  }
  if (action === "today") {
    persist({ ...state, selectedDate: todayKey() });
    return;
  }
  if (action === "load-demo") {
    const shouldLoad = window.confirm("这会覆盖当前日期的日程安排，是否继续载入演示日程？");
    if (shouldLoad) persist(loadDemoForSelectedDate(state), "演示日程已载入");
    return;
  }
  if (action === "load-demo-health") {
    handleLoadDemoHealth();
    return;
  }
  if (action === "copy-previous") {
    const nextState = copyPreviousDay(state);
    if (!nextState) { showToast("前一天没有可复制的安排"); return; }
    shouldPreserveScroll = true;
    persist(nextState, "已复制前一天安排");
    return;
  }
  if (action === "add-task") {
    const startMinute = getSuggestedStart(DEFAULT_DURATION);
    openEditor(createDraftTask(state.selectedDate, startMinute, DEFAULT_DURATION), "create");
    return;
  }
  if (action === "edit-task" && taskId) {
    const task = findTaskById(taskId);
    if (task) openEditor(task, "edit");
    return;
  }
  if (action === "toggle-done" && taskId) {
    shouldPreserveScroll = true;
    persist(toggleTaskDone(state, taskId), "任务状态已更新");
    return;
  }
  if (action === "generate-report") {
    handleGenerateReport();
    return;
  }
  if (action === "open-settings") {
    openSettings();
    return;
  }
  if (action === "remove-health") {
    const type = taskId; // reusing taskId param for type
    if (type && healthData[state.selectedDate]) {
      delete healthData[state.selectedDate][type];
      if (Object.keys(healthData[state.selectedDate]).length === 0) {
        delete healthData[state.selectedDate];
      }
      saveHealthData(healthData);
      renderAnalysis();
      showToast("数据已移除");
    }
    return;
  }
  if (action === "add-clothing") {
    openClothingEditor(null, "create");
    return;
  }
  if (action === "edit-clothing" && taskId) {
    const item = wardrobe.clothing.find((c) => c.id === taskId);
    if (item) openClothingEditor(item, "edit");
    return;
  }
  if (action === "delete-clothing" && taskId) {
    const confirmed = window.confirm("确认删除这件衣物吗？");
    if (!confirmed) return;
    wardrobe = deleteClothingItem(wardrobe, taskId);
    renderWardrobe();
    showToast("衣物已删除");
    return;
  }
  if (action === "toggle-clothing-fav" && taskId) {
    wardrobe = toggleClothingFavorite(wardrobe, taskId);
    renderWardrobe();
    return;
  }
  if (action === "remove-clothing-image") {
    wardrobeClothingImage = "";
    dom.clothingImagePreview.hidden = true;
    dom.clothingImageUploadLabel.style.display = "";
    return;
  }
  if (action === "add-outfit") {
    openOutfitEditor();
    return;
  }
  if (action === "delete-outfit" && taskId) {
    const confirmed = window.confirm("确认删除这条穿搭记录吗？");
    if (!confirmed) return;
    wardrobe = deleteOutfit(wardrobe, taskId);
    renderWardrobe();
    showToast("穿搭记录已删除");
    return;
  }
  if (action === "generate-outfit") {
    handleGenerateOutfit();
    return;
  }
}

function handleQuickTemplate(templateId) {
  const template = QUICK_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return;
  const startMinute = getSuggestedStart(template.duration);
  openEditor({ ...createDraftTask(state.selectedDate, startMinute, template.duration), title: template.title, category: template.category }, "create");
}

function handleTimelineClick(event) {
  if (event.target.closest(".task-block")) {
    const block = event.target.closest(".task-block");
    const taskId = block?.dataset.taskId;
    if (taskId) handleAction("edit-task", taskId);
    return;
  }
  const laneRect = dom.timelineLane.getBoundingClientRect();
  const offsetY = event.clientY - laneRect.top;
  const startMinute = Math.min(snapMinute(offsetY / PIXELS_PER_MINUTE, 15), 24 * 60 - DEFAULT_DURATION);
  openEditor(createDraftTask(state.selectedDate, startMinute, DEFAULT_DURATION), "create");
}

function scrollTimelineIntoView(tasks) {
  let targetMinute = 8 * 60;
  if (isToday(state.selectedDate)) {
    const now = new Date();
    targetMinute = Math.max(0, now.getHours() * 60 + now.getMinutes() - 90);
  } else if (tasks.length > 0) {
    targetMinute = Math.max(0, tasks[0].startMinute - 45);
  }
  dom.timelineScroll.scrollTop = targetMinute * PIXELS_PER_MINUTE;
}

// ===== Event Binding =====

function bindEvents() {
  document.addEventListener("click", (event) => {
    // Tab switching
    const tabTarget = event.target.closest("[data-tab]");
    if (tabTarget && tabTarget.closest(".bottom-nav")) {
      switchTab(tabTarget.dataset.tab);
      return;
    }

    // Report history click
    const reportItem = event.target.closest("[data-report-date]");
    if (reportItem) {
      const date = reportItem.dataset.reportDate;
      state = { ...state, selectedDate: date };
      saveState(state);
      switchTab(TAB_REPORT);
      return;
    }

    // Actions
    const actionTarget = event.target.closest("[data-action]");
    if (actionTarget) {
      handleAction(actionTarget.dataset.action, actionTarget.dataset.type || actionTarget.dataset.taskId);
      return;
    }

    // Quick templates
    const templateTarget = event.target.closest("[data-template-id]");
    if (templateTarget) {
      handleQuickTemplate(templateTarget.dataset.templateId);
    }
  });

  dom.selectedDateInput.addEventListener("change", () => {
    persist({ ...state, selectedDate: dom.selectedDateInput.value });
  });

  dom.timelineLane.addEventListener("click", handleTimelineClick);
  dom.taskForm.addEventListener("submit", saveTaskFromForm);
  dom.closeDialogButton.addEventListener("click", closeEditor);
  dom.cancelTaskButton.addEventListener("click", closeEditor);

  dom.deleteTaskButton.addEventListener("click", () => {
    const taskId = dom.taskIdInput.value;
    if (!taskId) return;
    const confirmed = window.confirm("确认删除这项安排吗？");
    if (!confirmed) return;
    closeEditor();
    shouldPreserveScroll = true;
    persist(deleteTask(state, taskId), "安排已删除");
  });

  dom.taskDialog.addEventListener("click", (event) => {
    const dialogRect = dom.taskForm.getBoundingClientRect();
    const insideDialog = event.clientX >= dialogRect.left && event.clientX <= dialogRect.right &&
      event.clientY >= dialogRect.top && event.clientY <= dialogRect.bottom;
    if (!insideDialog) closeEditor();
  });

  // CSV file import
  dom.csvFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) handleCSVImport(file);
    e.target.value = "";
  });

  // Settings dialog
  dom.settingsForm.addEventListener("submit", saveSettingsFromForm);
  dom.closeSettingsButton.addEventListener("click", closeSettings);
  dom.cancelSettingsButton.addEventListener("click", closeSettings);

  dom.settingsDialog.addEventListener("click", (event) => {
    const dialogRect = dom.settingsForm.getBoundingClientRect();
    const insideDialog = event.clientX >= dialogRect.left && event.clientX <= dialogRect.right &&
      event.clientY >= dialogRect.top && event.clientY <= dialogRect.bottom;
    if (!insideDialog) closeSettings();
  });

  // Wardrobe season filter
  document.addEventListener("click", (event) => {
    const seasonTab = event.target.closest(".season-tab");
    if (seasonTab) {
      wardrobeSeasonFilter = seasonTab.dataset.season;
      document.querySelectorAll(".season-tab").forEach((t) => t.classList.remove("active"));
      seasonTab.classList.add("active");
      renderWardrobeGrid();
    }

    const categoryTab = event.target.closest(".category-tab");
    if (categoryTab) {
      wardrobeCategoryFilter = categoryTab.dataset.category;
      document.querySelectorAll(".category-tab").forEach((t) => t.classList.remove("active"));
      categoryTab.classList.add("active");
      renderWardrobeGrid();
    }

    // Outfit item picker
    const outfitItem = event.target.closest("[data-outfit-item-id]");
    if (outfitItem && dom.outfitDialog.open) {
      const id = outfitItem.dataset.outfitItemId;
      if (outfitSelectedIds.includes(id)) {
        outfitSelectedIds = outfitSelectedIds.filter((i) => i !== id);
      } else {
        outfitSelectedIds.push(id);
      }
      renderOutfitItemPicker();
      renderOutfitSelectedItems();
    }

    const removeChip = event.target.closest("[data-remove-outfit-item]");
    if (removeChip) {
      const id = removeChip.dataset.removeOutfitItem;
      outfitSelectedIds = outfitSelectedIds.filter((i) => i !== id);
      renderOutfitItemPicker();
      renderOutfitSelectedItems();
    }
  });

  // Wardrobe sort
  if (dom.wardrobeSort) {
    dom.wardrobeSort.addEventListener("change", () => renderWardrobeGrid());
  }

  // Clothing dialog
  dom.clothingForm.addEventListener("submit", saveClothingFromForm);
  dom.closeClothingDialog.addEventListener("click", closeClothingEditor);
  dom.cancelClothingButton.addEventListener("click", closeClothingEditor);
  dom.clothingCategoryInput.addEventListener("change", () => {
    updateSubCategoryOptions(dom.clothingCategoryInput.value);
  });
  dom.clothingImageInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    wardrobeClothingImage = await compressImage(file);
    dom.clothingImagePreviewImg.src = wardrobeClothingImage;
    dom.clothingImagePreview.hidden = false;
    dom.clothingImageUploadLabel.style.display = "none";
    e.target.value = "";
  });
  dom.deleteClothingButton.addEventListener("click", () => {
    const id = dom.clothingIdInput.value;
    if (!id) return;
    const confirmed = window.confirm("确认删除这件衣物吗？");
    if (!confirmed) return;
    closeClothingEditor();
    wardrobe = deleteClothingItem(wardrobe, id);
    renderWardrobe();
    showToast("衣物已删除");
  });
  dom.clothingDialog.addEventListener("click", (event) => {
    const dialogRect = dom.clothingForm.getBoundingClientRect();
    const insideDialog = event.clientX >= dialogRect.left && event.clientX <= dialogRect.right &&
      event.clientY >= dialogRect.top && event.clientY <= dialogRect.bottom;
    if (!insideDialog) closeClothingEditor();
  });

  // Outfit dialog
  dom.outfitForm.addEventListener("submit", saveOutfitFromForm);
  dom.closeOutfitDialog.addEventListener("click", closeOutfitEditor);
  dom.cancelOutfitButton.addEventListener("click", closeOutfitEditor);
  dom.outfitDialog.addEventListener("click", (event) => {
    const dialogRect = dom.outfitForm.getBoundingClientRect();
    const insideDialog = event.clientX >= dialogRect.left && event.clientX <= dialogRect.right &&
      event.clientY >= dialogRect.top && event.clientY <= dialogRect.bottom;
    if (!insideDialog) closeOutfitEditor();
  });
}

// ===== Init =====

// ===== Wardrobe Tab Rendering =====

function buildWardrobeCategoryTabs() {
  const categories = [
    { key: "all", label: "全部" },
    ...Object.entries(WARDROBE_CATEGORY_META).map(([key, meta]) => ({ key, label: meta.label }))
  ];
  dom.wardrobeCategoryTabs.innerHTML = categories.map((c) =>
    `<button class="category-tab ${c.key === wardrobeCategoryFilter ? "active" : ""}" data-category="${c.key}">${c.icon || ""} ${c.label}</button>`
  ).join("");
}

function getFilteredClothing() {
  let items = [...wardrobe.clothing];
  if (wardrobeSeasonFilter !== "all") {
    items = items.filter((item) => item.season.includes(wardrobeSeasonFilter));
  }
  if (wardrobeCategoryFilter !== "all") {
    items = items.filter((item) => item.category === wardrobeCategoryFilter);
  }
  const sortBy = dom.wardrobeSort?.value || "newest";
  if (sortBy === "newest") items.sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
  if (sortBy === "most-worn") items.sort((a, b) => (b.wearCount || 0) - (a.wearCount || 0));
  if (sortBy === "least-worn") items.sort((a, b) => (a.wearCount || 0) - (b.wearCount || 0));
  if (sortBy === "category") items.sort((a, b) => a.category.localeCompare(b.category));
  return items;
}

function renderWardrobeStats() {
  const stats = getWardrobeStats(wardrobe.clothing);
  const currentMonth = new Date().getMonth() + 1;
  const currentSeason = currentMonth >= 3 && currentMonth <= 5 ? "spring" : currentMonth >= 6 && currentMonth <= 8 ? "summer" : currentMonth >= 9 && currentMonth <= 11 ? "autumn" : "winter";
  const seasonMeta = SEASON_META[currentSeason];
  const seasonCount = stats.bySeason[currentSeason] || 0;

  dom.wardrobeStatsGrid.innerHTML = `
    <div class="wardrobe-stat-card">
      <div class="wardrobe-stat-icon" style="background:rgba(216,95,75,0.1);color:var(--accent)">👕</div>
      <div class="wardrobe-stat-body">
        <p class="wardrobe-stat-label">衣物总数</p>
        <p class="wardrobe-stat-value">${stats.total}</p>
        <p class="wardrobe-stat-detail">收藏 ${stats.favorites.length} 件</p>
      </div>
    </div>
    <div class="wardrobe-stat-card">
      <div class="wardrobe-stat-icon" style="background:${seasonMeta.color}22;color:${seasonMeta.color}">${seasonMeta.icon}</div>
      <div class="wardrobe-stat-body">
        <p class="wardrobe-stat-label">当季衣物</p>
        <p class="wardrobe-stat-value">${seasonCount}</p>
        <p class="wardrobe-stat-detail">${seasonMeta.label}可穿</p>
      </div>
    </div>
    <div class="wardrobe-stat-card">
      <div class="wardrobe-stat-icon" style="background:rgba(32,141,132,0.1);color:var(--teal)">👗</div>
      <div class="wardrobe-stat-body">
        <p class="wardrobe-stat-label">穿搭记录</p>
        <p class="wardrobe-stat-value">${wardrobe.outfits.length}</p>
        <p class="wardrobe-stat-detail">套搭配方案</p>
      </div>
    </div>
  `;
}

function renderWardrobeGrid() {
  const items = getFilteredClothing();
  dom.wardrobeClothingCount.textContent = `(${items.length})`;

  if (items.length === 0) {
    dom.wardrobeGrid.innerHTML = "";
    dom.wardrobeEmpty.hidden = false;
    return;
  }

  dom.wardrobeEmpty.hidden = true;
  dom.wardrobeGrid.innerHTML = items.map((item) => {
    const meta = WARDROBE_CATEGORY_META[item.category] || {};
    const imageHtml = item.image
      ? `<img class="wardrobe-item-image" src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy" />`
      : `<div class="wardrobe-item-placeholder">${meta.icon || "👕"}</div>`;
    const favBtn = item.favorited
      ? `<button class="wardrobe-item-fav" data-action="toggle-clothing-fav" data-task-id="${item.id}" title="取消收藏">❤️</button>`
      : `<button class="wardrobe-item-fav" data-action="toggle-clothing-fav" data-task-id="${item.id}" title="收藏">🤍</button>`;

    return `
      <div class="wardrobe-item-card" data-action="edit-clothing" data-task-id="${item.id}">
        ${imageHtml}
        ${favBtn}
        <div class="wardrobe-item-info">
          <p class="wardrobe-item-name">${escapeHtml(item.name)}</p>
          <div class="wardrobe-item-meta">
            <span class="wardrobe-item-badge" style="background:${meta.color}18;color:${meta.color}">${meta.label || ""}</span>
            ${item.color ? `<span>${escapeHtml(item.color)}</span>` : ""}
            <span>穿过${item.wearCount || 0}次</span>
          </div>
        </div>
      </div>`;
  }).join("");
}

function renderOutfitList() {
  if (wardrobe.outfits.length === 0) {
    dom.outfitList.innerHTML = "";
    dom.outfitEmpty.hidden = false;
    return;
  }

  dom.outfitEmpty.hidden = false;
  dom.outfitEmpty.hidden = true;
  const sorted = [...wardrobe.outfits].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  dom.outfitList.innerHTML = sorted.map((outfit) => {
    const itemNames = outfit.items.map((id) => {
      const item = wardrobe.clothing.find((c) => c.id === id);
      return item ? item.name : "已删除";
    });
    const seasonLabels = outfit.season.map((s) => SEASON_META[s]?.label || s).join("/");

    return `
      <div class="outfit-card">
        <div class="outfit-card-head">
          <div>
            <span class="outfit-card-name">${escapeHtml(outfit.name)}</span>
            <div class="outfit-card-meta">
              <span>${seasonLabels}</span>
              <span>${outfit.occasion || ""}</span>
              <span>${new Date(outfit.createdAt).toLocaleDateString("zh-CN")}</span>
            </div>
          </div>
          <button class="button-secondary" type="button" data-action="delete-outfit" data-task-id="${outfit.id}" style="font-size:0.75rem;padding:0.3rem 0.6rem">删除</button>
        </div>
        <div class="outfit-card-items">
          ${itemNames.map((n) => `<span class="outfit-item-chip">${escapeHtml(n)}</span>`).join("")}
        </div>
        ${outfit.note ? `<p style="margin:0.4rem 0 0;font-size:0.82rem;color:var(--ink-muted)">${escapeHtml(outfit.note)}</p>` : ""}
      </div>`;
  }).join("");
}

function renderWardrobe() {
  buildWardrobeCategoryTabs();
  renderWardrobeStats();
  renderWardrobeGrid();
  renderOutfitList();
}

// ===== Clothing Editor =====

function openClothingEditor(item, mode = "create") {
  dom.clothingDialogTitle.textContent = mode === "edit" ? "编辑衣物" : "添加衣物";
  dom.clothingFormMessage.textContent = "";
  dom.clothingIdInput.value = item?.id || "";
  dom.clothingNameInput.value = item?.name || "";
  dom.clothingColorInput.value = item?.color || "";
  dom.clothingBrandInput.value = item?.brand || "";
  dom.clothingSizeInput.value = item?.size || "";
  dom.clothingTagsInput.value = item?.tags?.join(", ") || "";
  dom.clothingLinkInput.value = item?.shoppingLink || "";
  dom.clothingNoteInput.value = item?.note || "";
  dom.deleteClothingButton.hidden = mode !== "edit";

  // Image
  wardrobeClothingImage = item?.image || "";
  if (wardrobeClothingImage) {
    dom.clothingImagePreviewImg.src = wardrobeClothingImage;
    dom.clothingImagePreview.hidden = false;
    dom.clothingImageUploadLabel.style.display = "none";
  } else {
    dom.clothingImagePreview.hidden = true;
    dom.clothingImageUploadLabel.style.display = "";
  }

  // Category options
  dom.clothingCategoryInput.innerHTML = Object.entries(WARDROBE_CATEGORY_META)
    .map(([key, meta]) => `<option value="${key}">${meta.icon} ${meta.label}</option>`)
    .join("");
  dom.clothingCategoryInput.value = item?.category || "top";

  // Sub category
  updateSubCategoryOptions(item?.category || "top");
  dom.clothingSubCategoryInput.value = item?.subCategory || "";

  // Season checks
  const seasonChecks = document.querySelectorAll("#clothingSeasonChecks input[type=checkbox]");
  const seasons = item?.season || ["spring", "summer", "autumn", "winter"];
  seasonChecks.forEach((cb) => { cb.checked = seasons.includes(cb.value); });

  dom.clothingDialog.showModal();
  window.setTimeout(() => dom.clothingNameInput.focus(), 40);
}

function updateSubCategoryOptions(category) {
  const subs = WARDROBE_SUB_CATEGORIES[category] || [];
  dom.clothingSubCategoryInput.innerHTML = `<option value="">请选择</option>` +
    subs.map((s) => `<option value="${s}">${s}</option>`).join("");
}

function closeClothingEditor() {
  dom.clothingDialog.close();
}

async function saveClothingFromForm(event) {
  event.preventDefault();
  const name = dom.clothingNameInput.value.trim();
  if (!name) { dom.clothingFormMessage.textContent = "请输入衣物名称"; return; }

  const seasonChecks = document.querySelectorAll("#clothingSeasonChecks input[type=checkbox]:checked");
  const season = Array.from(seasonChecks).map((cb) => cb.value);
  if (season.length === 0) { dom.clothingFormMessage.textContent = "请至少选择一个季节"; return; }

  const tags = dom.clothingTagsInput.value.split(/[,，]/).map((t) => t.trim()).filter(Boolean);

  const itemData = {
    name,
    category: dom.clothingCategoryInput.value,
    subCategory: dom.clothingSubCategoryInput.value,
    season,
    color: dom.clothingColorInput.value.trim(),
    brand: dom.clothingBrandInput.value.trim(),
    size: dom.clothingSizeInput.value.trim(),
    image: wardrobeClothingImage,
    shoppingLink: dom.clothingLinkInput.value.trim(),
    tags,
    note: dom.clothingNoteInput.value.trim()
  };

  const id = dom.clothingIdInput.value;
  if (id) {
    wardrobe = updateClothingItem(wardrobe, id, itemData);
  } else {
    wardrobe = addClothingItem(wardrobe, itemData);
  }

  closeClothingEditor();
  renderWardrobe();
  showToast(id ? "衣物已更新" : "衣物已添加");
}

// ===== Outfit Editor =====

function openOutfitEditor() {
  dom.outfitFormMessage.textContent = "";
  dom.outfitNameInput.value = "";
  dom.outfitNoteInput.value = "";
  outfitSelectedIds = [];

  // Reset season checks
  const seasonChecks = document.querySelectorAll("#outfitSeasonChecks input[type=checkbox]");
  const currentMonth = new Date().getMonth() + 1;
  const currentSeason = currentMonth >= 3 && currentMonth <= 5 ? "spring" : currentMonth >= 6 && currentMonth <= 8 ? "summer" : currentMonth >= 9 && currentMonth <= 11 ? "autumn" : "winter";
  seasonChecks.forEach((cb) => { cb.checked = cb.value === currentSeason; });

  // Build item picker
  renderOutfitItemPicker();
  renderOutfitSelectedItems();

  dom.outfitDialog.showModal();
  window.setTimeout(() => dom.outfitNameInput.focus(), 40);
}

function renderOutfitItemPicker() {
  const items = wardrobe.clothing;
  if (items.length === 0) {
    dom.outfitItemPicker.innerHTML = '<p style="color:var(--ink-muted);font-size:0.85rem;padding:0.5rem">衣橱还是空的，请先添加衣物</p>';
    return;
  }

  dom.outfitItemPicker.innerHTML = items.map((item) => {
    const selected = outfitSelectedIds.includes(item.id);
    const thumb = item.image
      ? `<img class="outfit-picker-thumb" src="${item.image}" alt="" />`
      : `<span class="outfit-picker-placeholder">${(WARDROBE_CATEGORY_META[item.category]?.icon) || "👕"}</span>`;
    return `<span class="outfit-picker-item ${selected ? "selected" : ""}" data-outfit-item-id="${item.id}">${thumb} ${escapeHtml(item.name)}</span>`;
  }).join("");
}

function renderOutfitSelectedItems() {
  dom.outfitSelectedItems.innerHTML = outfitSelectedIds.map((id) => {
    const item = wardrobe.clothing.find((c) => c.id === id);
    if (!item) return "";
    return `<span class="outfit-selected-chip">${escapeHtml(item.name)} <span class="chip-remove" data-remove-outfit-item="${id}">&times;</span></span>`;
  }).join("");
}

function closeOutfitEditor() {
  dom.outfitDialog.close();
}

function saveOutfitFromForm(event) {
  event.preventDefault();
  const name = dom.outfitNameInput.value.trim();
  if (!name) { dom.outfitFormMessage.textContent = "请输入穿搭名称"; return; }
  if (outfitSelectedIds.length < 2) { dom.outfitFormMessage.textContent = "请至少选择 2 件衣物"; return; }

  const seasonChecks = document.querySelectorAll("#outfitSeasonChecks input[type=checkbox]:checked");
  const season = Array.from(seasonChecks).map((cb) => cb.value);

  wardrobe = addOutfit(wardrobe, {
    name,
    season,
    occasion: dom.outfitOccasionInput.value,
    items: outfitSelectedIds,
    note: dom.outfitNoteInput.value.trim()
  });

  // Increment wear count for selected items
  for (const id of outfitSelectedIds) {
    wardrobe = incrementWearCount(wardrobe, id);
  }

  closeOutfitEditor();
  renderWardrobe();
  showToast("穿搭已记录");
}

// ===== AI Outfit Suggestion =====

async function handleGenerateOutfit() {
  if (!settings.glmApiKey) {
    switchTab(TAB_REPORT);
    openSettings();
    showToast("请先设置 API Key");
    return;
  }

  const items = wardrobe.clothing;
  if (items.length === 0) {
    showToast("请先添加一些衣物到衣橱");
    return;
  }

  dom.outfitLoadingCard.hidden = false;
  dom.outfitSuggestion.hidden = true;

  const occasion = dom.outfitOccasion.value;
  const result = await generateOutfitSuggestion(items, wardrobe.outfits, occasion, settings.glmApiKey, settings.glmModel);

  dom.outfitLoadingCard.hidden = true;

  if (!result.success) {
    showToast(result.error || "生成失败");
    return;
  }

  dom.outfitSuggestion.innerHTML = formatReportMarkdown(result.content);
  dom.outfitSuggestion.hidden = false;
  showToast("穿搭建议已生成");
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function init() {
  buildCategoryOptions();
  renderQuickTemplates();
  buildWardrobeCategoryTabs();
  bindEvents();
  switchTab(activeTab);
  renderSchedule();
  registerServiceWorker();
}

init();
