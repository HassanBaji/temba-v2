import {
  addProductDays,
  PRODUCT_TIMEZONE,
} from "@repo/domain/product-timezone";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: PRODUCT_TIMEZONE, ...options });

const dayFormat = formatter({
  day: "numeric",
  month: "short",
  year: "numeric",
});
const weekdayFormat = formatter({
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const timeFormat = formatter({ hour: "2-digit", minute: "2-digit" });
const shortWeekday = formatter({ weekday: "short" });
const numberFormat = new Intl.NumberFormat("en-GB");

export const formatNumber = (value: number) => numberFormat.format(value);

/** `1 Jan 2027`, on the Bahrain calendar. */
export const formatDay = (date: Date | null) =>
  date ? dayFormat.format(date) : "–";

export const formatTime = (date: Date) => timeFormat.format(date);

/** `Friday 1 January 2027`. */
export const formatLongDay = (date: Date) => weekdayFormat.format(date);

/** `Fri 1 Jan 2027, 18:30`. */
export const formatDateTime = (date: Date | null) =>
  date
    ? `${shortWeekday.format(date)} ${dayFormat.format(date)}, ${timeFormat.format(date)}`
    : "–";

/** A `YYYY-MM-DD` Bahrain day as `1 Jan`. */
export function formatDayKey(day: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(new Date(`${day}T00:00:00Z`));
}

/** `12 min ago`, `5 h ago`, `yesterday`, `9 days ago`, then the day itself. */
export function formatAgo(date: Date | null, now = new Date()) {
  if (!date) {
    return "–";
  }
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < 0) {
    return formatDay(date);
  }
  if (elapsed < MINUTE) {
    return "just now";
  }
  if (elapsed < HOUR) {
    return `${Math.floor(elapsed / MINUTE)} min ago`;
  }
  if (elapsed < DAY) {
    return `${Math.floor(elapsed / HOUR)} h ago`;
  }
  if (date >= addProductDays(now, -1)) {
    return "yesterday";
  }
  const days = Math.ceil(elapsed / DAY);
  return days <= 30 ? `${days} days ago` : formatDay(date);
}

export const formatHour = (hour: number) =>
  `${String(hour).padStart(2, "0")}:00`;

/** `+3`, `−2` or `0`, with a real minus sign. */
export const formatDelta = (delta: number) =>
  delta > 0
    ? `+${formatNumber(delta)}`
    : delta < 0
      ? `−${formatNumber(-delta)}`
      : "0";

export const formatPercent = (part: number, whole: number) =>
  whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;

export const formatScore = (sets: readonly (readonly number[])[]) =>
  sets.length === 0 ? "No score" : sets.map((set) => set.join("–")).join("  ");

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;
