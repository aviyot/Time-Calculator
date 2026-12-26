import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateTotalSeconds,
  formatTime,
  getFriendlyTimeDesc,
} from "../lib/time";
import type { TimeColumns } from "../lib/time";

const allColumns: TimeColumns = {
  hour: true,
  minute: true,
  second: true,
  multiplier: true,
};

test("sums rows with multipliers and excludes disabled columns", () => {
  const rows = [
    { hour: "1", minute: "30", second: "15", multiplier: "2" },
    { hour: "", minute: "45", second: "", multiplier: "1" },
  ];

  assert.equal(formatTime(calculateTotalSeconds(rows, allColumns)), "03:45:30");
  assert.equal(
    formatTime(calculateTotalSeconds(rows, { ...allColumns, hour: false })),
    "01:45:30",
  );
  assert.equal(
    formatTime(
      calculateTotalSeconds(rows, {
        ...allColumns,
        hour: false,
        multiplier: false,
      }),
    ),
    "01:15:15",
  );
});

test("uses a multiplier of one for empty or non-positive values", () => {
  const rows = ["", "0", "-2", "1.5"].map((multiplier) => ({
    hour: "",
    minute: "",
    second: "10",
    multiplier,
  }));

  assert.equal(calculateTotalSeconds(rows, allColumns), 45);
  assert.equal(calculateTotalSeconds([], allColumns), 0);
});

test("formats long and fractional durations and friendly descriptions", () => {
  assert.equal(formatTime(86399), "23:59:59");
  assert.equal(formatTime(86400), "1d 00:00:00");
  assert.equal(formatTime(360065), "4d 04:01:05");
  assert.equal(formatTime(61.5), "00:01:01");
  assert.equal(getFriendlyTimeDesc(0), "0 hours, 0 minutes, 0 seconds");
  assert.equal(getFriendlyTimeDesc(3661), "1 hour, 1 minute, 1 second");
  assert.equal(getFriendlyTimeDesc(90061), "1 day, 1 hour, 1 minute, 1 second");
  assert.equal(getFriendlyTimeDesc(172800), "2 days");
  assert.equal(getFriendlyTimeDesc(61.5), "1 minute, 1.5 seconds");
});

test("handles negative durations cleanly", () => {
  assert.equal(formatTime(-65), "-00:01:05");
  assert.equal(getFriendlyTimeDesc(-65), "-1 minute, 5 seconds");
  assert.equal(formatTime(-90061), "-1d 01:01:01");
  assert.equal(
    getFriendlyTimeDesc(-90061),
    "-1 day, 1 hour, 1 minute, 1 second",
  );
  assert.equal(formatTime(-0.5), "00:00:00");
  assert.equal(getFriendlyTimeDesc(-0.5), "-0.5 seconds");
});

test("guards against non-finite and invalid numeric inputs", () => {
  const rows = [
    { hour: "abc", minute: "Infinity", second: "1e309", multiplier: "NaN" },
    { hour: "", minute: "2", second: "5", multiplier: "Infinity" },
  ];

  assert.equal(calculateTotalSeconds(rows, allColumns), 125);
  assert.equal(formatTime(Number.NaN), "00:00:00");
  assert.equal(formatTime(Number.POSITIVE_INFINITY), "00:00:00");
  assert.equal(
    getFriendlyTimeDesc(Number.NaN),
    "0 hours, 0 minutes, 0 seconds",
  );
  assert.equal(
    getFriendlyTimeDesc(Number.NEGATIVE_INFINITY),
    "0 hours, 0 minutes, 0 seconds",
  );
});

test("avoids floating-point precision artifacts", () => {
  const total = calculateTotalSeconds(
    [{ hour: "", minute: "", second: "61", multiplier: "1.1" }],
    allColumns,
  );
  assert.equal(total, 67.1);
  assert.equal(getFriendlyTimeDesc(total), "1 minute, 7.1 seconds");

  const decimalSum = calculateTotalSeconds(
    [
      { hour: "", minute: "", second: "1", multiplier: "0.1" },
      { hour: "", minute: "", second: "1", multiplier: "0.2" },
    ],
    allColumns,
  );
  assert.equal(decimalSum, 0.3);
  assert.equal(getFriendlyTimeDesc(decimalSum), "0.3 seconds");
});
