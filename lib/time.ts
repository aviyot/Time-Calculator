export type TimeField = "hour" | "minute" | "second" | "multiplier";
export type TimeValues = Record<TimeField, string>;
export type TimeColumns = Record<TimeField, boolean>;

function parseFinite(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundSeconds(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 1e6) / 1e6;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function padZero(value: number): string {
  return String(value).padStart(2, "0");
}

export function calculateTotalSeconds(
  rows: readonly TimeValues[],
  columns: TimeColumns,
): number {
  const total = rows.reduce((sum, row) => {
    const hours = columns.hour ? parseFinite(row.hour) : 0;
    const minutes = columns.minute ? parseFinite(row.minute) : 0;
    const seconds = columns.second ? parseFinite(row.second) : 0;
    const rawMul = columns.multiplier ? Number(row.multiplier) : 1;
    const multiplier = Number.isFinite(rawMul) && rawMul > 0 ? rawMul : 1;

    return sum + (hours * 3600 + minutes * 60 + seconds) * multiplier;
  }, 0);

  return roundSeconds(total);
}

export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return "00:00:00";

  const normalized = roundSeconds(totalSeconds);
  const isNegative = normalized < 0;
  const wholeSeconds = Math.trunc(Math.abs(normalized));

  const days = Math.trunc(wholeSeconds / 86400);
  const dayRemainder = wholeSeconds % 86400;
  const hours = Math.trunc(dayRemainder / 3600);
  const hourRemainder = dayRemainder % 3600;
  const minutes = Math.trunc(hourRemainder / 60);
  const seconds = hourRemainder % 60;

  const hms = `${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`;
  const formatted = days > 0 ? `${days}d ${hms}` : hms;

  return isNegative && wholeSeconds > 0 ? `-${formatted}` : formatted;
}

export function getFriendlyTimeDesc(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return "0 hours, 0 minutes, 0 seconds";

  const normalized = roundSeconds(totalSeconds);
  const isNegative = normalized < 0;
  const absSeconds = Math.abs(normalized);

  if (absSeconds === 0) return "0 hours, 0 minutes, 0 seconds";

  const days = Math.floor(absSeconds / 86400);
  const dayRemainder = roundSeconds(absSeconds - days * 86400);
  const hours = Math.floor(dayRemainder / 3600);
  const hourRemainder = roundSeconds(dayRemainder - hours * 3600);
  const minutes = Math.floor(hourRemainder / 60);
  const seconds = roundSeconds(hourRemainder - minutes * 60);

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  if (minutes > 0) {
    parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  }
  if (seconds > 0) {
    parts.push(`${seconds} ${seconds === 1 ? "second" : "seconds"}`);
  }

  const text = parts.join(", ");
  return isNegative ? `-${text}` : text;
}
