import { buildMonthGrid, resolveSlotOwner } from "@/lib/calendarMath";
import { CellData, MonthData, YearDocument } from "@/types/calendar";

/** One change to a day cell. `cell: null` clears the cell. */
export interface CellEdit {
  year: number;
  monthIndex: number;
  /** Day number key ("1".."31") in that month's cells */
  key: string;
  cell: CellData | null;
}

export function isEmptyCell(cell: CellData | null | undefined): boolean {
  return !cell || (!cell.text && cell.color !== "red");
}

export function normalizeCell(cell: CellData | null | undefined): CellData | null {
  if (isEmptyCell(cell)) return null;
  return {
    text: cell!.text || "",
    ...(cell!.color === "red" ? { color: "red" as const } : {}),
  };
}

/** Month copy: 42 grid positions (week * 7 + weekday). */
export interface MonthClipboard {
  /** true where the position was a real day of the copied month */
  isDay: boolean[];
  /** content at that position (null = empty cell) */
  slots: (CellData | null)[];
}

/** Drag-selection copy: a rectangle of cells, positioned relative to its top-left corner. */
export interface RangeClipboard {
  matrix: (CellData | null)[][];
  /** Plain-text form placed on the system clipboard; lets Ctrl+V recognise our own copy. */
  signature: string;
}

export function captureMonth(
  year: number,
  monthIndex: number,
  getCell: (slotKey: string) => CellData | null
): MonthClipboard {
  const slots: (CellData | null)[] = new Array(42).fill(null);
  const isDay: boolean[] = new Array(42).fill(false);
  buildMonthGrid(year, monthIndex).forEach((week, w) =>
    week.forEach((slot, d) => {
      if (!slot.isCurrentMonth) return;
      isDay[w * 7 + d] = true;
      slots[w * 7 + d] = normalizeCell(getCell(slot.slotKey));
    })
  );
  return { isDay, slots };
}

/**
 * Month paste: content goes to the same grid position (same week row and
 * weekday), only onto days that exist in the destination month. Day numbers are
 * never touched. Positions that were not a day in the source are left alone.
 */
export function planMonthPaste(
  year: number,
  monthIndex: number,
  clip: MonthClipboard
): CellEdit[] {
  const edits: CellEdit[] = [];
  buildMonthGrid(year, monthIndex).forEach((week, w) =>
    week.forEach((slot, d) => {
      if (!slot.isCurrentMonth || w * 7 + d >= 42) return;
      if (!clip.isDay[w * 7 + d]) return;
      edits.push({ year, monthIndex, key: slot.slotKey, cell: clip.slots[w * 7 + d] });
    })
  );
  return edits;
}

/**
 * Range paste: the top-left of the copied block lands on the anchor cell.
 * Anything past the right edge, the last week, or outside the destination
 * month's own days (the white cells) is truncated.
 */
export function planRangePaste(
  year: number,
  monthIndex: number,
  anchorWeek: number,
  anchorDow: number,
  matrix: (CellData | null)[][]
): CellEdit[] {
  const weeks = buildMonthGrid(year, monthIndex);
  const edits: CellEdit[] = [];
  matrix.forEach((row, r) =>
    row.forEach((cell, c) => {
      const slot = weeks[anchorWeek + r]?.[anchorDow + c];
      if (!slot || !slot.isCurrentMonth) return;
      edits.push({ year, monthIndex, key: slot.slotKey, cell: normalizeCell(cell) });
    })
  );
  return edits;
}

function quote(text: string): string {
  return /[\t\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Tab-separated text (pastes sensibly into spreadsheets) plus an invisible marker. */
export function matrixSignature(matrix: (CellData | null)[][]): string {
  return (
    matrix.map((row) => row.map((c) => quote(c?.text ?? "")).join("\t")).join("\n") +
    "​"
  );
}

export function sameClipboardText(a: string, b: string): boolean {
  return a.replace(/\r\n/g, "\n") === b.replace(/\r\n/g, "\n");
}

/** Applies edits that belong to `yr.year` (others are ignored); returns a new document. */
export function applyEditsToYear(yr: YearDocument, edits: CellEdit[]): YearDocument {
  const months: Record<string, MonthData> = { ...yr.months };
  for (const e of edits) {
    if (e.year !== yr.year) continue;
    const mKey = String(e.monthIndex);
    const month: MonthData = months[mKey] ?? { cells: {} };
    const cells = { ...(month.cells || {}) };
    const clean = normalizeCell(e.cell);
    if (clean) cells[e.key] = clean;
    else delete cells[e.key];
    months[mKey] = { ...month, cells };
  }
  return { ...yr, months };
}

/**
 * Older data stored the white (adjacent-month) cells under "prev-<d>"/"next-<d>"
 * of the month being viewed. Those cells really belong to day <d> of the
 * neighbouring month, so move them there (an existing value there wins).
 * Only handles neighbours inside the same year.
 */
export function planAdjacentMigration(yr: YearDocument): CellEdit[] {
  const edits: CellEdit[] = [];
  const pendingOwner = new Set<string>();
  for (const [mKey, month] of Object.entries(yr.months || {})) {
    const monthIndex = Number(mKey);
    for (const [slotKey, cell] of Object.entries(month.cells || {})) {
      if (!slotKey.startsWith("prev-") && !slotKey.startsWith("next-")) continue;
      const owner = resolveSlotOwner(yr.year, monthIndex, slotKey);
      if (owner.year !== yr.year) continue;
      const ownerId = `${owner.monthIndex}:${owner.key}`;
      const existing = yr.months[String(owner.monthIndex)]?.cells?.[owner.key];
      if (isEmptyCell(existing) && !pendingOwner.has(ownerId)) {
        pendingOwner.add(ownerId);
        edits.push({ year: yr.year, monthIndex: owner.monthIndex, key: owner.key, cell });
      }
      edits.push({ year: yr.year, monthIndex, key: slotKey, cell: null });
    }
  }
  return edits;
}
