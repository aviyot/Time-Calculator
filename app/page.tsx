"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ChangeEvent } from "react";
import {
  calculateTotalSeconds,
  formatTime,
  getFriendlyTimeDesc,
} from "../lib/time";
import type { TimeColumns, TimeField, TimeValues } from "../lib/time";

type TimeRow = TimeValues & { id: number };
type DurationField = Exclude<TimeField, "multiplier">;
type PersistedState = {
  rows: TimeRow[];
  columns: TimeColumns;
};
type ActiveMenu =
  | {
      type: "row";
      rowId: number;
      anchorRect: DOMRect;
      triggerEl: HTMLButtonElement;
    }
  | {
      type: "global";
      anchorRect: DOMRect;
      triggerEl: HTMLButtonElement;
    }
  | null;
type UndoState = {
  rows: TimeRow[];
  label: string;
} | null;

const STORAGE_KEY = "time-sum-calc:v1";

const timeFields: { key: DurationField; label: string; placeholder: string }[] = [
  { key: "hour", label: "Hours", placeholder: "hh" },
  { key: "minute", label: "Minutes", placeholder: "mm" },
  { key: "second", label: "Seconds", placeholder: "ss" },
];

function createRow(id: number): TimeRow {
  return { id, hour: "", minute: "", second: "", multiplier: "1" };
}

function getNextRowId(rows: readonly TimeRow[]): number {
  return rows.reduce((max, row) => Math.max(max, row.id), -1) + 1;
}

function isRowEmpty(row: TimeRow): boolean {
  return (
    row.hour === "" &&
    row.minute === "" &&
    row.second === "" &&
    (row.multiplier === "" || row.multiplier === "1")
  );
}

function normalizeMultiplierValue(rawValue: string): string {
  const parsed = Number(rawValue);
  return !Number.isFinite(parsed) || parsed <= 0 ? "1" : rawValue;
}

function getMultiplierBadge(multiplier: string): string | null {
  const value = Number(multiplier);
  if (Number.isFinite(value) && value > 0 && value !== 1) {
    return `×${value}`;
  }
  return null;
}

const DEFAULT_STATE: PersistedState = {
  rows: [createRow(0), createRow(1)],
  columns: {
    hour: true,
    minute: true,
    second: true,
    multiplier: true,
  },
};

let cachedState: PersistedState | null = null;
const listeners = new Set<() => void>();

function isValidTimeRow(value: unknown): value is TimeRow {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "number" &&
    Number.isFinite(candidate.id) &&
    Number.isInteger(candidate.id) &&
    typeof candidate.hour === "string" &&
    typeof candidate.minute === "string" &&
    typeof candidate.second === "string" &&
    typeof candidate.multiplier === "string"
  );
}

function isValidColumns(value: unknown): value is TimeColumns {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.hour === "boolean" &&
    typeof candidate.minute === "boolean" &&
    typeof candidate.second === "boolean" &&
    typeof candidate.multiplier === "boolean" &&
    (candidate.hour || candidate.minute || candidate.second)
  );
}

function readStorage(): PersistedState {
  if (typeof window === "undefined") return DEFAULT_STATE;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_STATE;

    const data = parsed as Record<string, unknown>;
    if (!Array.isArray(data.rows) || !isValidColumns(data.columns)) {
      return DEFAULT_STATE;
    }

    const seenIds = new Set<number>();
    const validRows: TimeRow[] = [];
    for (const item of data.rows) {
      if (!isValidTimeRow(item)) continue;
      let id = item.id;
      while (seenIds.has(id)) {
        id += 1;
      }
      seenIds.add(id);
      validRows.push({
        id,
        hour: item.hour,
        minute: item.minute,
        second: item.second,
        multiplier: item.multiplier,
      });
    }

    return {
      rows: validRows,
      columns: data.columns,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function getSnapshot(): PersistedState {
  if (cachedState === null) {
    cachedState = readStorage();
  }
  return cachedState;
}

function getServerSnapshot(): PersistedState {
  return DEFAULT_STATE;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  function handleStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    cachedState = null;
    for (const notify of listeners) {
      notify();
    }
  }

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function updatePersistedState(
  updater: (current: PersistedState) => PersistedState,
) {
  const next = updater(getSnapshot());
  cachedState = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or access errors
  }
  for (const notify of listeners) {
    notify();
  }
}

function DotsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M14.74 9l-.346 9m-4.788 0L9.24 9m4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
      />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.666 3.888A2.25 2.25 0 0 0 13.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 0 1-.75.75H9a.75.75 0 0 1-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 0 1 1.927-.184"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2.5"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m4.5 12.75 6 6 9-13.5"
      />
    </svg>
  );
}

export default function Home() {
  const { rows, columns } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null);
  const [undoState, setUndoState] = useState<UndoState>(null);
  const [copied, setCopied] = useState(false);
  const [pendingFocusRowId, setPendingFocusRowId] = useState<number | null>(
    null,
  );

  const timesRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const mulInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalSeconds = calculateTotalSeconds(rows, columns);
  const formattedTotal = formatTime(totalSeconds);
  const activeCount = timeFields.filter((f) => columns[f.key]).length;
  const hasClearableValues = rows.some((row) => !isRowEmpty(row));

  const activeRowIndex =
    activeMenu?.type === "row"
      ? rows.findIndex((row) => row.id === activeMenu.rowId)
      : -1;
  const activeRow = activeRowIndex >= 0 ? rows[activeRowIndex] : null;

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      if (!activeMenu) return;

      if (activeMenu.type === "row") {
        const { rowId } = activeMenu;
        updatePersistedState((current) => ({
          ...current,
          rows: current.rows.map((row) =>
            row.id === rowId
              ? {
                  ...row,
                  multiplier: normalizeMultiplierValue(row.multiplier),
                }
              : row,
          ),
        }));
      }

      const { triggerEl } = activeMenu;
      setActiveMenu(null);
      if (restoreFocus && triggerEl.isConnected) {
        triggerEl.focus();
      }
    },
    [activeMenu],
  );

  function clearUndo() {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoState(null);
  }

  function showUndo(previousRows: TimeRow[], label: string) {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
    }
    setUndoState({ rows: previousRows, label });
    undoTimerRef.current = setTimeout(() => {
      setUndoState(null);
      undoTimerRef.current = null;
    }, 6000);
  }

  function handleUndo() {
    if (!undoState) return;
    const restoredRows = undoState.rows;
    clearUndo();
    updatePersistedState((current) => ({
      ...current,
      rows: restoredRows,
    }));
  }

  async function handleCopyTotal() {
    try {
      await navigator.clipboard.writeText(formattedTotal);
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1500);
    } catch {
      // Clipboard API may be unavailable or denied
    }
  }

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (pendingFocusRowId === null) return;

    const row = timesRef.current?.querySelector(
      `[data-row-id="${pendingFocusRowId}"]`,
    );
    row?.querySelector<HTMLInputElement>("input.time:not(:disabled)")?.focus();
    setPendingFocusRowId(null);
  }, [pendingFocusRowId]);

  const openRowMenuId = activeMenu?.type === "row" ? activeMenu.rowId : null;

  useEffect(() => {
    if (openRowMenuId !== null && mulInputRef.current) {
      mulInputRef.current.focus();
      mulInputRef.current.select();
    }
  }, [openRowMenuId]);

  useEffect(() => {
    if (!activeMenu) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest(".row-menu-btn, .global-menu-btn")
      ) {
        return;
      }
      closeMenu(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    }

    function handleViewportChange() {
      closeMenu(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [activeMenu, closeMenu]);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!activeMenu || !menu) return;

    const { anchorRect } = activeMenu;
    const menuRect = menu.getBoundingClientRect();
    const gap = 6;

    let top = anchorRect.bottom + gap;
    if (top + menuRect.height > window.innerHeight - 8) {
      top = Math.max(8, anchorRect.top - menuRect.height - gap);
    }

    let left = anchorRect.right - menuRect.width;
    if (left < 8) {
      left = 8;
    }

    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
  }, [activeMenu]);

  function updateRow(
    id: number,
    field: TimeField,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const input = event.currentTarget;
    const rawValue = input.value;
    const value =
      (field === "minute" || field === "second") && rawValue.length > 2
        ? rawValue.slice(0, 2)
        : rawValue;

    const currentRow = rows.find((row) => row.id === id);
    const prevValue = currentRow?.[field] ?? "";

    clearUndo();
    updatePersistedState((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      ),
    }));

    if (
      (field === "minute" || field === "second") &&
      value.length === 2 &&
      prevValue.length < 2
    ) {
      const rowEl = input.closest(".time-warp");
      if (!rowEl) return;

      const inputs = Array.from(
        rowEl.querySelectorAll<HTMLInputElement>("input.time"),
      );
      const currentIndex = inputs.indexOf(input);
      const nextInput = inputs
        .slice(currentIndex + 1)
        .find((item) => !item.disabled);
      if (nextInput) {
        nextInput.focus();
      } else {
        const currentRowIndex = rows.findIndex((item) => item.id === id);
        const nextRow =
          currentRowIndex >= 0 ? rows[currentRowIndex + 1] : undefined;
        if (nextRow) {
          const nextRowEl = timesRef.current?.querySelector(
            `[data-row-id="${nextRow.id}"]`,
          );
          nextRowEl
            ?.querySelector<HTMLInputElement>("input.time:not(:disabled)")
            ?.focus();
        } else {
          updatePersistedState((current) => {
            const newId = getNextRowId(current.rows);
            setPendingFocusRowId(newId);
            return {
              ...current,
              rows: [...current.rows, createRow(newId)],
            };
          });
        }
      }
    }
  }

  function addRow() {
    clearUndo();
    updatePersistedState((current) => {
      const newId = getNextRowId(current.rows);
      setPendingFocusRowId(newId);
      return {
        ...current,
        rows: [...current.rows, createRow(newId)],
      };
    });
  }

  function deleteRow(rowId: number) {
    const previousRows = rows;
    setActiveMenu(null);
    updatePersistedState((current) => ({
      ...current,
      rows: current.rows.filter((currentRow) => currentRow.id !== rowId),
    }));
    showUndo(previousRows, "Row deleted");
  }

  function clearRows() {
    if (!hasClearableValues) return;
    const previousRows = rows;
    setActiveMenu(null);
    updatePersistedState((current) => ({
      ...current,
      rows: current.rows.map((row) => createRow(row.id)),
    }));
    showUndo(previousRows, "Values cleared");
  }

  function deleteAllRows() {
    if (rows.length === 0) return;
    const previousRows = rows;
    setActiveMenu(null);
    updatePersistedState((current) => ({
      ...current,
      rows: [],
    }));
    showUndo(previousRows, "All rows deleted");
  }

  function toggleColumn(key: DurationField) {
    updatePersistedState((current) => {
      if (
        current.columns[key] &&
        timeFields.filter((f) => current.columns[f.key]).length <= 1
      ) {
        return current;
      }
      return {
        ...current,
        columns: {
          ...current.columns,
          [key]: !current.columns[key],
        },
      };
    });
  }

  function toggleRowMenu(rowId: number, button: HTMLButtonElement) {
    if (activeMenu?.type === "row" && activeMenu.rowId === rowId) {
      closeMenu(false);
      return;
    }

    if (activeMenu?.type === "row") {
      const prevRowId = activeMenu.rowId;
      updatePersistedState((current) => ({
        ...current,
        rows: current.rows.map((row) =>
          row.id === prevRowId
            ? {
                ...row,
                multiplier: normalizeMultiplierValue(row.multiplier),
              }
            : row,
        ),
      }));
    }

    setActiveMenu({
      type: "row",
      rowId,
      anchorRect: button.getBoundingClientRect(),
      triggerEl: button,
    });
  }

  function toggleGlobalMenu(button: HTMLButtonElement) {
    if (activeMenu?.type === "global") {
      closeMenu(false);
      return;
    }

    if (activeMenu?.type === "row") {
      const prevRowId = activeMenu.rowId;
      updatePersistedState((current) => ({
        ...current,
        rows: current.rows.map((row) =>
          row.id === prevRowId
            ? {
                ...row,
                multiplier: normalizeMultiplierValue(row.multiplier),
              }
            : row,
        ),
      }));
    }

    setActiveMenu({
      type: "global",
      anchorRect: button.getBoundingClientRect(),
      triggerEl: button,
    });
  }

  return (
    <>
      <div className="bg-glow bg-glow-1" aria-hidden="true" />
      <div className="bg-glow bg-glow-2" aria-hidden="true" />

      <main className="calculator-card">
        <header>
          <h1>Time Sum Calculator</h1>
        </header>

        <div className="result-container" aria-live="polite">
          <button
            type="button"
            className={`copy-btn${copied ? " copied" : ""}`}
            aria-label={copied ? "Total duration copied" : "Copy total duration"}
            title={copied ? "Copied!" : "Copy total duration"}
            onClick={handleCopyTotal}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>
          <div className="result-label">Total Duration</div>
          <div id="calc-result" className="result-time">
            {formattedTotal}
          </div>
          <div id="calc-desc" className="result-description">
            {getFriendlyTimeDesc(totalSeconds)}
          </div>
        </div>

        <div className="toggle-bar">
          <span aria-hidden="true" />
          {timeFields.map(({ key, label }) => {
            const isLocked = columns[key] && activeCount === 1;
            return (
              <button
                key={key}
                type="button"
                className={`toggle-btn${columns[key] ? " active" : ""}${isLocked ? " locked" : ""}`}
                id={`${key}Tog`}
                title={
                  isLocked
                    ? "At least one column must stay active"
                    : `Toggle ${label}`
                }
                aria-pressed={columns[key]}
                aria-disabled={isLocked || undefined}
                onClick={() => toggleColumn(key)}
              >
                {label}
              </button>
            );
          })}
          <span aria-hidden="true" />
        </div>

        <div
          id="times-wrapper"
          className="times-container"
          onScroll={() => closeMenu(false)}
        >
          <div className="times" ref={timesRef}>
            {rows.length === 0 ? (
              <div className="empty-state">
                No rows yet. Click Add Row to start.
              </div>
            ) : (
              rows.map((row, index) => {
                const badge = getMultiplierBadge(row.multiplier);
                const isRowMenuOpen =
                  activeMenu?.type === "row" && activeMenu.rowId === row.id;

                return (
                  <div className="time-warp" data-row-id={row.id} key={row.id}>
                    <span className="row-num" aria-hidden="true">
                      {index + 1}
                    </span>
                    {timeFields.map(({ key, label, placeholder }) => (
                      <input
                        key={key}
                        type="number"
                        min="0"
                        inputMode="numeric"
                        placeholder={placeholder}
                        aria-label={`${label} for row ${index + 1}`}
                        className={`${key}-col ${key} time`}
                        disabled={!columns[key]}
                        value={row[key]}
                        onWheel={(event) => event.currentTarget.blur()}
                        onChange={(event) => updateRow(row.id, key, event)}
                      />
                    ))}
                    <button
                      type="button"
                      className={`row-menu-btn${isRowMenuOpen ? " open" : ""}`}
                      title={
                        badge
                          ? `Row actions (Multiplier ${badge})`
                          : "Row actions"
                      }
                      aria-label={`Row ${index + 1} actions`}
                      aria-haspopup="dialog"
                      aria-expanded={isRowMenuOpen}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleRowMenu(row.id, event.currentTarget);
                      }}
                    >
                      {badge && <span className="mul-badge">{badge}</span>}
                      <DotsIcon />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {undoState && (
          <div className="undo-banner" role="status" aria-live="polite">
            <span>{undoState.label}</span>
            <button type="button" className="undo-btn" onClick={handleUndo}>
              Undo
            </button>
          </div>
        )}

        <div className="add-row-section">
          <button
            type="button"
            className="primary-btn"
            id="add-time-btn"
            onClick={addRow}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="2.5"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
            <span>Add Row</span>
          </button>
          <button
            type="button"
            id="global-menu-btn"
            className={`global-menu-btn${activeMenu?.type === "global" ? " open" : ""}`}
            title="More actions"
            aria-label="More actions"
            aria-haspopup="menu"
            aria-expanded={activeMenu?.type === "global"}
            onClick={(event) => {
              event.stopPropagation();
              toggleGlobalMenu(event.currentTarget);
            }}
          >
            <DotsIcon />
          </button>
        </div>
      </main>

      {activeMenu?.type === "row" && activeRow && (
        <div
          id="row-menu"
          ref={menuRef}
          className="row-menu"
          role="dialog"
          aria-label={`Row ${activeRowIndex + 1} actions`}
        >
          <label
            className="row-menu-item row-menu-mul-row"
            htmlFor="row-menu-mul"
          >
            <span>Multiplier</span>
            <div className="row-menu-mul-wrap">
              <span className="mul-symbol">×</span>
              <input
                ref={mulInputRef}
                id="row-menu-mul"
                className="row-menu-mul-input"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={activeRow.multiplier}
                onWheel={(event) => event.currentTarget.blur()}
                onChange={(event) =>
                  updateRow(activeRow.id, "multiplier", event)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    closeMenu(true);
                  }
                }}
              />
            </div>
          </label>
          <div className="row-menu-divider" />
          <button
            type="button"
            id="row-menu-delete"
            className="row-menu-item row-menu-delete"
            onClick={() => deleteRow(activeRow.id)}
          >
            <TrashIcon />
            <span>Delete Row</span>
          </button>
        </div>
      )}

      {activeMenu?.type === "global" && (
        <div
          id="global-menu"
          ref={menuRef}
          className="row-menu"
          role="menu"
        >
          <button
            type="button"
            id="reset-times-btn"
            className="row-menu-item row-menu-clear"
            role="menuitem"
            disabled={!hasClearableValues}
            onClick={clearRows}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="2"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 0 0-3.7-3.7 48.656 48.656 0 0 0-7.324 0 4.006 4.006 0 0 0-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3-3-3M3 12a48.291 48.291 0 0 0 .138 3.662 4.006 4.006 0 0 0 3.7 3.7 48.656 48.656 0 0 0 7.324 0 4.006 4.006 0 0 0 3.7-3.7c.017-.22.032-.441.046-.662M3 12l-3 3m3-3 3 3"
              />
            </svg>
            <span>Clear Values</span>
          </button>
          <div className="row-menu-divider" />
          <button
            type="button"
            id="del-times-btn"
            className="row-menu-item row-menu-delete"
            role="menuitem"
            disabled={rows.length === 0}
            onClick={deleteAllRows}
          >
            <TrashIcon />
            <span>Delete All</span>
          </button>
        </div>
      )}
    </>
  );
}
