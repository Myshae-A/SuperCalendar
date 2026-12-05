export type TextColor = "black" | "red";

export interface CellData {
  text: string;
  color?: TextColor;
}

export interface MonthData {
  /** Keyed by day number ("1".."31") or adjacent slot ("prev-30", "next-1") */
  cells: Record<string, CellData>;
  /** Optional explicit day number label shown in an adjacent-month header slot */
  overflowLabels?: Record<string, string>;
  /** Bottom notes row text */
  notes?: string;
}

export interface YearDocument {
  year: number;
  /** Keyed by month index "0" (January) through "11" (December) */
  months: Record<string, MonthData>;
  updatedAt?: string;
}

export interface UserProfile {
  email: string;
  displayName?: string;
  photoURL?: string;
  years: number[];
  seeded2026?: boolean;
  createdAt: string;
}

export type SheetTabId = "year" | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
