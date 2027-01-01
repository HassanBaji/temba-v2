import { zonedParts } from "@repo/domain/product-timezone";

export type CsvValue = string | number | null | undefined;

/** A cell a spreadsheet would run as a formula is kept as text with a leading apostrophe. */
function cell(value: CsvValue) {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return String(value);
  }
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function csvText(columns: string[], rows: CsvValue[][]) {
  return [columns, ...rows]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}

/** `2026-03-01 18:30`, as the clock in Bahrain reads it. */
export function csvTime(date: Date | null) {
  if (!date) {
    return null;
  }
  const { year, month, day, hour, minute } = zonedParts(date);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${year}-${two(month)}-${two(day)} ${two(hour)}:${two(minute)}`;
}
