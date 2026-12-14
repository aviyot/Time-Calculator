export type TimeField = "hour" | "minute" | "second" | "multiplier";
export type TimeValues = Record<TimeField, string>;
export type TimeColumns = Record<TimeField, boolean>;

export function calculateTotalSeconds(
  rows: readonly TimeValues[],
  columns: TimeColumns,
): number {
  return rows.reduce((total, row) => {
    const hours = columns.hour ? +row.hour : 0;
    const minutes = columns.minute ? +row.minute : 0;
    const seconds = columns.second ? +row.second : 0;
    let multiplier = columns.multiplier ? +row.multiplier : 1;

    if (Number.isNaN(multiplier) || multiplier <= 0) multiplier = 1;

    return total + (hours * 3600 + minutes * 60 + seconds) * multiplier;
  }, 0);
}

function padZero(value: number): string | number {
  return value < 10 ? "0" + value : value;
}

export function formatTime(totalSeconds: number): string {
  const days = Math.trunc(totalSeconds / 86400);
  const dayRemainder = totalSeconds % 86400;
  const hourRemainder = dayRemainder % 3600;

  const hms =
    padZero(Math.trunc(dayRemainder / 3600)) +
    ":" +
    padZero(Math.trunc(hourRemainder / 60)) +
    ":" +
    padZero(Math.trunc(hourRemainder % 60));

  return days > 0 ? `${days}d ${hms}` : hms;
}

export function getFriendlyTimeDesc(totalSeconds: number): string {
  if (totalSeconds === 0) return "0 hours, 0 minutes, 0 seconds";

  const days = Math.floor(totalSeconds / 86400);
  const dayRemainder = totalSeconds % 86400;
  const hours = Math.floor(dayRemainder / 3600);
  const hourRemainder = dayRemainder % 3600;
  const minutes = Math.floor(hourRemainder / 60);
  const seconds = hourRemainder % 60;

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  if (minutes > 0) {
    parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  }
  if (seconds > 0) {
    parts.push(`${seconds} ${seconds === 1 ? "second" : "seconds"}`);
  }

  return parts.join(", ");
}
