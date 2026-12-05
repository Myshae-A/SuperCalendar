export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTH_NAMES_UPPER = MONTH_NAMES.map((m) => m.toUpperCase());

export const WEEKDAY_NAMES_FULL = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

export const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;

export const DEFAULT_MONTH_NOTE = "";

/** True for the old built-in "CTRL and ENTER" instructions that used to be stored in every month. */
export function isLegacyDefaultNote(note: string | undefined): boolean {
  return !!note && /CTRL and ENTER/i.test(note);
}

export interface GridSlot {
  /** Unique cell key in MonthData.cells: "1".."31", or "prev-<d>" / "next-<d>" */
  slotKey: string;
  /** Current-month day number (1..31), or null if slot belongs to prev/next month */
  dayNumber: number | null;
  /** Adjacent month day number (for optional display/editing) */
  adjacentDayNumber: number;
  isCurrentMonth: boolean;
  weekIndex: number;
  dayOfWeek: number;
}

/**
 * Returns the number of days in a Gregorian calendar month (0-indexed month).
 * Accurate across all years (including 100/400-year leap-year rules).
 */
export function getDaysInMonth(year: number, monthIndex: number): number {
  const d = new Date(Date.UTC(year, monthIndex + 1, 0));
  d.setUTCFullYear(year);
  // Recompute cleanly with setUTCFullYear for safety on any 4-digit year
  const firstNext = new Date(0);
  firstNext.setUTCFullYear(year, monthIndex + 1, 0);
  firstNext.setUTCHours(0, 0, 0, 0);
  return firstNext.getUTCDate();
}

/**
 * Returns day of week (0 = Sunday .. 6 = Saturday) for the 1st of the given month.
 */
export function getFirstDayOfWeek(year: number, monthIndex: number): number {
  const d = new Date(0);
  d.setUTCFullYear(year, monthIndex, 1);
  d.setUTCHours(0, 0, 0, 0);
  return d.getUTCDay();
}

/**
 * Builds the calendar grid rows for a month.
 * If fixedRows is provided (e.g. 6 for the Year overview), always pads to fixedRows.
 * Otherwise uses the exact number of weeks (4, 5, or 6) needed for that month.
 */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  fixedRows?: number
): GridSlot[][] {
  const firstDow = getFirstDayOfWeek(year, monthIndex);
  const daysInMonth = getDaysInMonth(year, monthIndex);

  const prevYear = monthIndex === 0 ? year - 1 : year;
  const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
  const daysInPrevMonth = getDaysInMonth(prevYear, prevMonth);

  const neededWeeks = Math.ceil((firstDow + daysInMonth) / 7);
  const totalWeeks = fixedRows ?? neededWeeks;

  const weeks: GridSlot[][] = [];
  for (let w = 0; w < totalWeeks; w++) {
    const row: GridSlot[] = [];
    for (let dow = 0; dow < 7; dow++) {
      const cellIdx = w * 7 + dow;
      const dayNum = cellIdx - firstDow + 1;
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        row.push({
          slotKey: String(dayNum),
          dayNumber: dayNum,
          adjacentDayNumber: dayNum,
          isCurrentMonth: true,
          weekIndex: w,
          dayOfWeek: dow,
        });
      } else if (dayNum < 1) {
        const prevDay = daysInPrevMonth + dayNum;
        row.push({
          slotKey: `prev-${prevDay}`,
          dayNumber: null,
          adjacentDayNumber: prevDay,
          isCurrentMonth: false,
          weekIndex: w,
          dayOfWeek: dow,
        });
      } else {
        const nextDay = dayNum - daysInMonth;
        row.push({
          slotKey: `next-${nextDay}`,
          dayNumber: null,
          adjacentDayNumber: nextDay,
          isCurrentMonth: false,
          weekIndex: w,
          dayOfWeek: dow,
        });
      }
    }
    weeks.push(row);
  }
  return weeks;
}

export interface SlotOwner {
  year: number;
  monthIndex: number;
  /** Day number key ("1".."31") inside the owning month's cells */
  key: string;
}

/**
 * Resolves which month really owns a grid slot. Current-month slots own
 * themselves; "prev-<d>" / "next-<d>" (the white cells) belong to day <d> of the
 * previous / next month (crossing the year boundary for Jan / Dec).
 */
export function resolveSlotOwner(
  year: number,
  monthIndex: number,
  slotKey: string
): SlotOwner {
  if (slotKey.startsWith("prev-")) {
    return {
      year: monthIndex === 0 ? year - 1 : year,
      monthIndex: monthIndex === 0 ? 11 : monthIndex - 1,
      key: slotKey.slice(5),
    };
  }
  if (slotKey.startsWith("next-")) {
    return {
      year: monthIndex === 11 ? year + 1 : year,
      monthIndex: monthIndex === 11 ? 0 : monthIndex + 1,
      key: slotKey.slice(5),
    };
  }
  return { year, monthIndex, key: slotKey };
}
