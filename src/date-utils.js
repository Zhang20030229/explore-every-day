export const MINUTES_PER_DAY = 24 * 60;

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function pad(number) {
  return String(number).padStart(2, "0");
}

export function todayKey() {
  return formatDateKey(new Date());
}

export function formatDateKey(date) {
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatLongDate(dateKey) {
  const date = parseDateKey(dateKey);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${WEEKDAYS[date.getDay()]}`;
}

export function addDays(dateKey, delta) {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return formatDateKey(date);
}

export function isToday(dateKey) {
  return dateKey === todayKey();
}

export function formatTime(minute) {
  const normalized = clampMinute(minute);
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${pad(hours)}:${pad(minutes)}`;
}

export function toMinuteOfDay(timeString) {
  const [hours, minutes] = timeString.split(":").map(Number);
  return clampMinute(hours * 60 + minutes);
}

export function toTimeInput(minute) {
  return formatTime(clampMinute(minute));
}

export function clampMinute(minute) {
  return Math.min(MINUTES_PER_DAY, Math.max(0, Math.round(minute)));
}

export function snapMinute(minute, step = 15) {
  return clampMinute(Math.round(minute / step) * step);
}

export function humanizeDuration(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h`;
  }

  return `${minutes}m`;
}
