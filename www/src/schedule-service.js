import { CATEGORY_META } from "./config.js";
import { MINUTES_PER_DAY, formatTime, humanizeDuration, isToday } from "./date-utils.js";

function normalizeTask(task) {
  const safeStart = Math.max(0, Math.min(task.startMinute, MINUTES_PER_DAY - 15));
  const safeEnd = Math.min(MINUTES_PER_DAY, Math.max(task.endMinute, safeStart + 15));
  return {
    ...task,
    startMinute: safeStart,
    endMinute: safeEnd
  };
}

export function getTasksForDate(tasks, date) {
  return tasks
    .filter((task) => task.date === date)
    .map(normalizeTask)
    .sort((left, right) => left.startMinute - right.startMinute || left.endMinute - right.endMinute);
}

function assignColumns(tasks) {
  if (tasks.length === 0) {
    return [];
  }

  const clusters = [];
  let currentCluster = [];
  let currentClusterEnd = -1;

  tasks.forEach((task) => {
    if (currentCluster.length === 0 || task.startMinute < currentClusterEnd) {
      currentCluster.push(task);
      currentClusterEnd = Math.max(currentClusterEnd, task.endMinute);
      return;
    }

    clusters.push(currentCluster);
    currentCluster = [task];
    currentClusterEnd = task.endMinute;
  });

  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  return clusters.flatMap((cluster) => {
    const columns = [];
    let totalColumns = 0;

    const withColumns = cluster.map((task) => {
      let columnIndex = columns.findIndex((endMinute) => endMinute <= task.startMinute);

      if (columnIndex === -1) {
        columnIndex = columns.length;
        columns.push(task.endMinute);
      } else {
        columns[columnIndex] = task.endMinute;
      }

      totalColumns = Math.max(totalColumns, columns.length);
      return { ...task, columnIndex };
    });

    return withColumns.map((task) => ({ ...task, totalColumns }));
  });
}

export function layoutTasks(tasks) {
  const sorted = assignColumns(tasks);

  return sorted.map((task, index, allTasks) => {
    const isConflict = allTasks.some(
      (otherTask) =>
        otherTask.id !== task.id &&
        task.startMinute < otherTask.endMinute &&
        otherTask.startMinute < task.endMinute
    );

    return { ...task, isConflict };
  });
}

function mergeBusyIntervals(tasks) {
  if (tasks.length === 0) {
    return [];
  }

  const intervals = tasks
    .map((task) => [task.startMinute, task.endMinute])
    .sort((left, right) => left[0] - right[0]);

  const merged = [intervals[0]];

  for (let index = 1; index < intervals.length; index += 1) {
    const [start, end] = intervals[index];
    const last = merged[merged.length - 1];

    if (start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  return merged;
}

export function getSummary(tasks, date) {
  const merged = mergeBusyIntervals(tasks);
  const busyMinutes = merged.reduce((sum, [start, end]) => sum + (end - start), 0);
  const freeMinutes = MINUTES_PER_DAY - busyMinutes;
  const focusMinutes = tasks
    .filter((task) => ["focus", "study"].includes(task.category))
    .reduce((sum, task) => sum + (task.endMinute - task.startMinute), 0);
  const completedCount = tasks.filter((task) => task.done).length;
  const conflictCount = tasks.filter((task) => task.isConflict).length;
  const taskCount = tasks.length;

  let nextTask = null;

  if (isToday(date)) {
    const now = new Date();
    const nowMinute = now.getHours() * 60 + now.getMinutes();
    nextTask = tasks.find((task) => !task.done && task.endMinute >= nowMinute) || null;
  } else {
    nextTask = tasks.find((task) => !task.done) || null;
  }

  return {
    busyMinutes,
    freeMinutes,
    focusMinutes,
    completedCount,
    conflictCount,
    taskCount,
    nextTask
  };
}

export function getCapacitySegments(tasks, segmentSize = 30) {
  const totalSegments = MINUTES_PER_DAY / segmentSize;

  return Array.from({ length: totalSegments }, (_, index) => {
    const start = index * segmentSize;
    const end = start + segmentSize;
    const overlapping = tasks.filter(
      (task) => task.startMinute < end && task.endMinute > start
    );

    if (overlapping.length === 0) {
      return { state: "free", label: `${formatTime(start)} 空闲` };
    }

    if (overlapping.length > 1) {
      return {
        state: "conflict",
        label: `${formatTime(start)} 存在冲突`
      };
    }

    const task = overlapping[0];
    return {
      state: "busy",
      color: CATEGORY_META[task.category]?.color,
      label: `${formatTime(start)} ${task.title}`
    };
  });
}

export function getAgendaHint(summary) {
  if (summary.conflictCount > 0) {
    return `发现 ${summary.conflictCount} 个时间冲突，建议先合并或移动相邻任务。`;
  }

  if (summary.taskCount === 0) {
    return "今天还没有安排，先从 1 到 2 个最重要事项开始。";
  }

  if (summary.freeMinutes < 4 * 60) {
    return "这一天排得比较满，尽量给自己保留缓冲带。";
  }

  if (summary.focusMinutes >= 3 * 60) {
    return "专注时间很充足，适合推进高价值任务。";
  }

  return "节奏比较均衡，可以继续补充生活或运动安排。";
}

export function getCapacityMessage(summary) {
  if (summary.conflictCount > 0) {
    return "有重叠时段需要调整，先让时间轴保持清晰会更轻松。";
  }

  if (summary.taskCount === 0) {
    return "空闲时间很多，适合安排 2 到 3 个高价值任务。";
  }

  if (summary.busyMinutes >= 10 * 60) {
    return "这一天已经比较饱和，建议给通勤、休息和意外情况留白。";
  }

  if (summary.focusMinutes >= 3 * 60) {
    return "深度工作块很扎实，今天的主线已经比较明确。";
  }

  return "目前还有弹性空间，可以继续把关键事项排进黄金时段。";
}

export function describeNextTask(task) {
  if (!task) {
    return {
      title: "自由安排",
      hint: "还没有下一项任务"
    };
  }

  return {
    title: task.title,
    hint: `${formatTime(task.startMinute)} - ${formatTime(task.endMinute)}`
  };
}

export function formatStatDuration(minutes) {
  return humanizeDuration(minutes);
}
