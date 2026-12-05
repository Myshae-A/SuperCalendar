"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from "firebase/auth";
import {
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Plus,
  Printer,
  Check,
  Copy,
  ClipboardPaste,
  Undo2,
  Redo2,
} from "lucide-react";
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  addYearForUser,
  bootstrapUser,
  loadYearDocument,
  saveCellsBatch,
  saveMonthNotes,
  saveOverflowLabel,
} from "@/lib/calendarStore";
import { MONTH_NAMES, resolveSlotOwner } from "@/lib/calendarMath";
import {
  CellEdit,
  MonthClipboard,
  RangeClipboard,
  applyEditsToYear,
  captureMonth,
  matrixSignature,
  normalizeCell,
  planAdjacentMigration,
  planMonthPaste,
  planRangePaste,
} from "@/lib/cellClipboard";
import {
  createBlankMonthData,
  createBlankYearDocument,
  createSeeded2026YearDocument,
  isSeeded2026Email,
} from "@/lib/seed2026";
import {
  CellData,
  SheetTabId,
  TextColor,
  UserProfile,
  YearDocument,
} from "@/types/calendar";
import { YearView } from "@/components/YearView";
import { MonthView, SelectedCellInfo } from "@/components/MonthView";
import { AddYearModal } from "@/components/AddYearModal";
import { LoginScreen } from "@/components/LoginScreen";

type SaveStatus = "idle" | "saving" | "saved" | "error" | "preview";

interface HistoryEntry {
  undo: CellEdit[];
  redo: CellEdit[];
  view: { year: number; sheet: SheetTabId };
  coalesce?: string;
  time: number;
}

export function CalendarWorkspace() {
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [previewEmail, setPreviewEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [yearsCache, setYearsCache] = useState<Record<number, YearDocument>>({});
  const [activeYear, setActiveYear] = useState<number>(2026);
  const [activeSheet, setActiveSheet] = useState<SheetTabId>("year");
  const [loadingYear, setLoadingYear] = useState<boolean>(false);

  const [selectedCell, setSelectedCell] = useState<SelectedCellInfo | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [isAddYearOpen, setIsAddYearOpen] = useState(false);
  const [monthClip, setMonthClip] = useState<MonthClipboard | null>(null);
  const [rangeClip, setRangeClip] = useState<RangeClipboard | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const migratedRef = useRef<Set<string>>(new Set());
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const [historySize, setHistorySize] = useState({ undo: 0, redo: 0 });
  const syncHistorySize = () =>
    setHistorySize({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1600);
  };

  // Debounced Firestore write timers keyed by unique operation key
  const pendingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const clearAllPendingTimers = useCallback(() => {
    pendingTimersRef.current.forEach((timer) => clearTimeout(timer));
    pendingTimersRef.current.clear();
  }, []);

  // Listen to Firebase Auth when configured
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setProfile(null);
        setYearsCache({});
        setAuthLoading(false);
        return;
      }

      try {
        setLoadingYear(true);
        const userProfile = await bootstrapUser(user);
        setProfile(userProfile);
        const initialYear = userProfile.years.includes(2026)
          ? 2026
          : userProfile.years[0] ?? 2026;
        setActiveYear(initialYear);
        setActiveSheet("year");

        const yearDoc = await loadYearDocument(
          user.uid,
          initialYear,
          user.email
        );
        setYearsCache({ [initialYear]: yearDoc });
        setSaveStatus("saved");
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : "Failed to load your calendar data."
        );
      } finally {
        setAuthLoading(false);
        setLoadingYear(false);
      }
    });

    return () => {
      unsubscribe();
      clearAllPendingTimers();
    };
  }, [clearAllPendingTimers]);

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Google Sign-In failed."
      );
    }
  };

  const handleStartLocalPreview = (email: string) => {
    const normalized = email.trim().toLowerCase();
    const seeded = isSeeded2026Email(normalized);
    const initialYear = 2026;
    const yearDoc = seeded
      ? createSeeded2026YearDocument()
      : createBlankYearDocument(initialYear);

    migratedRef.current.clear();
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistorySize({ undo: 0, redo: 0 });
    setPreviewEmail(normalized);
    setProfile({
      email: normalized,
      years: [initialYear],
      seeded2026: seeded,
      createdAt: new Date().toISOString(),
    });
    setYearsCache({ [initialYear]: yearDoc });
    setActiveYear(initialYear);
    setActiveSheet("year");
    setSaveStatus("preview");
  };

  const handleSignOut = async () => {
    clearAllPendingTimers();
    setSelectedCell(null);
    migratedRef.current.clear();
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistorySize({ undo: 0, redo: 0 });
    setMonthClip(null);
    setRangeClip(null);
    if (previewEmail) {
      setPreviewEmail(null);
      setProfile(null);
      setYearsCache({});
      return;
    }
    if (auth) {
      await signOut(auth);
    }
  };

  const handleSelectYear = async (year: number) => {
    if (year === activeYear) return;
    setSelectedCell(null);
    setActiveYear(year);

    if (yearsCache[year]) return;

    if (firebaseUser) {
      try {
        setLoadingYear(true);
        const docData = await loadYearDocument(
          firebaseUser.uid,
          year,
          firebaseUser.email
        );
        setYearsCache((prev) => ({ ...prev, [year]: docData }));
      } finally {
        setLoadingYear(false);
      }
    }
  };

  const handleAddYear = async (newYear: number) => {
    let newDoc: YearDocument;
    if (firebaseUser) {
      newDoc = await addYearForUser(firebaseUser.uid, newYear);
    } else {
      newDoc = createBlankYearDocument(newYear);
    }

    setProfile((prev) => {
      if (!prev) return prev;
      const merged = Array.from(new Set([...prev.years, newYear])).sort(
        (a, b) => a - b
      );
      return { ...prev, years: merged };
    });
    setYearsCache((prev) => ({ ...prev, [newYear]: newDoc }));
    setSelectedCell(null);
    setActiveYear(newYear);
    setActiveSheet("year");
  };

  const scheduleCloudWrite = (key: string, fn: () => Promise<void>) => {
    if (!firebaseUser) {
      setSaveStatus("preview");
      return;
    }
    setSaveStatus("saving");
    const existing = pendingTimersRef.current.get(key);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(async () => {
      pendingTimersRef.current.delete(key);
      try {
        await fn();
        if (pendingTimersRef.current.size === 0) {
          setSaveStatus("saved");
        }
      } catch {
        setSaveStatus("error");
      }
    }, 350);

    pendingTimersRef.current.set(key, timer);
  };

  /**
   * Applies cell edits to the cache and saves them. Edits may target other
   * months (white cells) or the adjacent years; years that are not part of this
   * user's calendar are ignored.
   */
  const applyCellEdits = (
    edits: CellEdit[],
    debounceKey: string,
    opts?: { coalesce?: string; skipHistory?: boolean }
  ) => {
    const knownYears = new Set([activeYear, ...(profile?.years ?? [])]);
    const usable = edits.filter((e) => knownYears.has(e.year));
    if (usable.length === 0) return;

    if (!opts?.skipHistory) {
      // Remember what each cell held so the change can be undone
      const undo: CellEdit[] = usable
        .filter((e) => yearsCache[e.year] || e.year === activeYear)
        .map((e) => ({
          ...e,
          cell: normalizeCell(
            yearsCache[e.year]?.months?.[String(e.monthIndex)]?.cells?.[e.key]
          ),
        }));
      const changed = undo.some(
        (u, i) => JSON.stringify(u.cell) !== JSON.stringify(normalizeCell(usable[i]?.cell))
      );
      if (undo.length === usable.length && changed) {
        const stack = undoStackRef.current;
        const top = stack[stack.length - 1];
        const now = Date.now();
        if (opts?.coalesce && top && top.coalesce === opts.coalesce && now - top.time < 1200) {
          top.redo = usable; // keep typing in one cell as a single undo step
          top.time = now;
        } else {
          stack.push({
            undo,
            redo: usable,
            view: { year: activeYear, sheet: activeSheet },
            coalesce: opts?.coalesce,
            time: now,
          });
          if (stack.length > 200) stack.shift();
        }
        redoStackRef.current = [];
        syncHistorySize();
      }
    }

    setYearsCache((prev) => {
      const next = { ...prev };
      const years = new Set(usable.map((e) => e.year));
      years.forEach((y) => {
        const base =
          next[y] ?? (y === activeYear ? createBlankYearDocument(y) : null);
        if (base) next[y] = applyEditsToYear(base, usable);
      });
      return next;
    });

    const byYear = new Map<number, CellEdit[]>();
    usable.forEach((e) => byYear.set(e.year, [...(byYear.get(e.year) || []), e]));
    byYear.forEach((yearEdits, y) => {
      scheduleCloudWrite(`cells:${y}:${debounceKey}`, () =>
        saveCellsBatch(
          firebaseUser!.uid,
          y,
          yearEdits.map((e) => ({
            monthIndex: e.monthIndex,
            slotKey: e.key,
            cell: e.cell,
          }))
        )
      );
    });
  };

  /** Content of a slot; white cells show their real month's cell. */
  const getEffectiveCell = (
    year: number,
    monthIndex: number,
    slotKey: string
  ): CellData => {
    const owner = resolveSlotOwner(year, monthIndex, slotKey);
    const own =
      yearsCache[owner.year]?.months?.[String(owner.monthIndex)]?.cells?.[owner.key];
    if (own) return own;
    if (slotKey !== owner.key) {
      // Legacy value not yet migrated (e.g. neighbour is in an unloaded year)
      const legacy = yearsCache[year]?.months?.[String(monthIndex)]?.cells?.[slotKey];
      if (legacy) return legacy;
    }
    return { text: "" };
  };

  // Move legacy white-cell data into the month it really belongs to (once per year doc)
  useEffect(() => {
    const who = firebaseUser?.uid ?? previewEmail ?? "";
    Object.entries(yearsCache).forEach(([yStr, yr]) => {
      const marker = `${who}:${yStr}`;
      if (migratedRef.current.has(marker)) return;
      migratedRef.current.add(marker);
      const edits = planAdjacentMigration(yr);
      if (edits.length === 0) return;
      const y = Number(yStr);
      setYearsCache((prev) =>
        prev[y] ? { ...prev, [y]: applyEditsToYear(prev[y], edits) } : prev
      );
      scheduleCloudWrite(`migrate:${y}`, () =>
        saveCellsBatch(
          firebaseUser!.uid,
          y,
          edits.map((e) => ({ monthIndex: e.monthIndex, slotKey: e.key, cell: e.cell }))
        )
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearsCache, firebaseUser, previewEmail]);

  // Load neighbouring years so January/December white cells stay in sync
  useEffect(() => {
    if (!firebaseUser || !profile) return;
    [activeYear - 1, activeYear + 1].forEach(async (y) => {
      if (!profile.years.includes(y) || yearsCache[y]) return;
      try {
        const docData = await loadYearDocument(firebaseUser.uid, y, firebaseUser.email);
        setYearsCache((prev) => (prev[y] ? prev : { ...prev, [y]: docData }));
      } catch {
        /* non-critical */
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeYear, profile, firebaseUser]);

  /** Edits for one slot: the owning month's cell, plus clearing any stale white-cell copy */
  const buildSlotEdits = (
    monthIndex: number,
    slotKey: string,
    cell: CellData | null
  ): CellEdit[] => {
    const owner = resolveSlotOwner(activeYear, monthIndex, slotKey);
    const edits: CellEdit[] = [{ ...owner, cell: normalizeCell(cell) }];
    if (slotKey !== owner.key) {
      edits.push({ year: activeYear, monthIndex, key: slotKey, cell: null });
    }
    return edits;
  };

  const handleUpdateCell = (
    monthIndex: number,
    slotKey: string,
    cell: CellData,
    isTyping = false
  ) => {
    const edits = buildSlotEdits(monthIndex, slotKey, cell);
    const o = edits[0];
    applyCellEdits(edits, `${o.monthIndex}:${o.key}`, {
      coalesce: isTyping ? `type:${o.year}:${o.monthIndex}:${o.key}` : undefined,
    });

    if (
      selectedCell &&
      selectedCell.monthIndex === monthIndex &&
      selectedCell.slotKey === slotKey
    ) {
      setSelectedCell({
        ...selectedCell,
        color: cell.color === "red" ? "red" : "black",
      });
    }
  };

  const handleClearCells = (slotKeys: string[]) => {
    if (activeSheet === "year") return;
    const month = activeSheet;
    applyCellEdits(
      slotKeys.flatMap((k) => buildSlotEdits(month, k, null)),
      `clear:${Date.now()}`
    );
  };

  const runHistory = (dir: "undo" | "redo") => {
    const from = dir === "undo" ? undoStackRef : redoStackRef;
    const to = dir === "undo" ? redoStackRef : undoStackRef;
    const entry = from.current.pop();
    if (!entry) return;
    applyCellEdits(dir === "undo" ? entry.undo : entry.redo, `${dir}:${Date.now()}`, {
      skipHistory: true,
    });
    to.current.push(entry);
    syncHistorySize();
    // Like a spreadsheet, jump to where the change happened
    if (entry.view.year !== activeYear && yearsCache[entry.view.year]) {
      setActiveYear(entry.view.year);
    }
    setActiveSheet(entry.view.sheet);
    setSelectedCell(null);
    showToast(dir === "undo" ? "Undo" : "Redo");
  };

  const historyHandlersRef = useRef({ undo: () => {}, redo: () => {} });
  useEffect(() => {
    historyHandlersRef.current = {
      undo: () => runHistory("undo"),
      redo: () => runHistory("redo"),
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      // Real single-line inputs (notes, labels, modal) keep their own undo
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        historyHandlersRef.current.undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        historyHandlersRef.current.redo();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const handleToggleSelectedColor = (color: TextColor) => {
    if (!selectedCell) return;
    const { monthIndex, slotKey } = selectedCell;
    const existingCell = getEffectiveCell(activeYear, monthIndex, slotKey);
    handleUpdateCell(monthIndex, slotKey, {
      text: existingCell.text || "",
      color,
    });
  };

  // ---- Copy / paste ----
  const handleCopyMonth = () => {
    if (activeSheet === "year") return;
    const month = activeSheet;
    setMonthClip(
      captureMonth(activeYear, month, (k) => getEffectiveCell(activeYear, month, k))
    );
    showToast(`${MONTH_NAMES[month]} ${activeYear} copied`);
  };

  const handlePasteMonth = () => {
    if (activeSheet === "year" || !monthClip) return;
    applyCellEdits(
      planMonthPaste(activeYear, activeSheet, monthClip),
      `paste:${Date.now()}`
    );
    showToast(`Pasted into ${MONTH_NAMES[activeSheet]} ${activeYear}`);
  };

  const handleCopyRange = (matrix: (CellData | null)[][]): string => {
    const signature = matrixSignature(matrix);
    setRangeClip({ matrix, signature });
    showToast("Cells copied");
    return signature;
  };

  const handlePasteRange = (anchorWeek: number, anchorDow: number) => {
    if (activeSheet === "year" || !rangeClip) return;
    applyCellEdits(
      planRangePaste(activeYear, activeSheet, anchorWeek, anchorDow, rangeClip.matrix),
      `paste:${Date.now()}`
    );
    showToast("Cells pasted");
  };

  const handleUpdateOverflowLabel = (
    monthIndex: number,
    slotKey: string,
    label: string
  ) => {
    const yearForWrite = activeYear;
    setYearsCache((prev) => {
      const yr = prev[yearForWrite] || createBlankYearDocument(yearForWrite);
      const mKey = String(monthIndex);
      const existingMonth = yr.months[mKey] || createBlankMonthData();
      const nextOverflow = { ...(existingMonth.overflowLabels || {}) };
      if (!label.trim()) {
        delete nextOverflow[slotKey];
      } else {
        nextOverflow[slotKey] = label.trim();
      }
      return {
        ...prev,
        [yearForWrite]: {
          ...yr,
          months: {
            ...yr.months,
            [mKey]: {
              ...existingMonth,
              overflowLabels: nextOverflow,
            },
          },
        },
      };
    });

    scheduleCloudWrite(`overflow:${yearForWrite}:${monthIndex}:${slotKey}`, () =>
      saveOverflowLabel(
        firebaseUser!.uid,
        yearForWrite,
        monthIndex,
        slotKey,
        label
      )
    );
  };

  const handleUpdateNotes = (monthIndex: number, notes: string) => {
    const yearForWrite = activeYear;
    setYearsCache((prev) => {
      const yr = prev[yearForWrite] || createBlankYearDocument(yearForWrite);
      const mKey = String(monthIndex);
      const existingMonth = yr.months[mKey] || createBlankMonthData();
      return {
        ...prev,
        [yearForWrite]: {
          ...yr,
          months: {
            ...yr.months,
            [mKey]: {
              ...existingMonth,
              notes,
            },
          },
        },
      };
    });

    scheduleCloudWrite(`notes:${yearForWrite}:${monthIndex}`, () =>
      saveMonthNotes(firebaseUser!.uid, yearForWrite, monthIndex, notes)
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f3f4]">
        <div className="flex items-center gap-2.5 text-gray-600 text-[14px]">
          <Loader2 className="w-5 h-5 animate-spin text-[#004561]" />
          <span>Loading your calendar...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser && !previewEmail) {
    return (
      <LoginScreen
        firebaseReady={isFirebaseConfigured}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onStartLocalPreview={handleStartLocalPreview}
      />
    );
  }

  const activeYearDoc =
    yearsCache[activeYear] || createBlankYearDocument(activeYear);
  const yearsList = profile?.years || [activeYear];
  const userDisplayEmail = firebaseUser?.email || previewEmail || "";

  return (
    <div className="min-h-screen flex flex-col bg-[#e8eaed]">
      {/* Top Google Sheets-inspired Header & Year Tabs Bar */}
      <header className="no-print bg-white border-b border-gray-300 sticky top-0 z-30">
        {/* Row 1: App Brand + Year Tabs + User Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2">
          {/* Left: Google Sheets green icon + Title */}
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded bg-[#0f9d58] flex items-center justify-center text-white shrink-0 shadow-xs"
              title="Annual Calendar"
            >
              <svg
                className="w-4.5 h-4.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="9" y1="9" x2="9" y2="21" />
                <line x1="15" y1="9" x2="15" y2="21" />
                <line x1="3" y1="15" x2="21" y2="15" />
              </svg>
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-medium text-gray-900">
                  Annual Calendar
                </span>
                <span className="text-[11.5px] text-gray-500 flex items-center gap-1">
                  {saveStatus === "saving" && (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Saving...
                    </>
                  )}
                  {saveStatus === "saved" && (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0f9d58]" />
                      Saved
                    </>
                  )}
                  {saveStatus === "error" && (
                    <>
                      <CloudOff className="w-3.5 h-3.5 text-red-600" />
                      <span className="text-red-600">Save error</span>
                    </>
                  )}
                  {saveStatus === "preview" && (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-amber-600" />
                      <span className="text-amber-700">Local Preview</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Center: Year Tabs + "+" Add Year Button */}
          <div className="flex items-center gap-1 bg-[#f1f3f4] p-1 rounded-lg border border-gray-200 overflow-x-auto max-w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 px-2 shrink-0">
              Year:
            </span>
            {yearsList.map((yr) => {
              const isCurrent = yr === activeYear;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => handleSelectYear(yr)}
                  className={`px-3 py-1 rounded-md text-[13px] font-medium transition-colors cursor-pointer shrink-0 ${
                    isCurrent
                      ? "bg-[#004561] text-white shadow-xs"
                      : "text-gray-700 hover:bg-white/80"
                  }`}
                >
                  {yr}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsAddYearOpen(true)}
              title="Add a new year calendar"
              aria-label="Add year"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[13px] font-medium text-[#004561] hover:bg-white border border-dashed border-[#004561]/40 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Year</span>
            </button>
          </div>

          {/* Right: Print & User Account */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              title="Print current sheet (Ctrl+P)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-[12.5px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
              <span
                className="text-[12.5px] text-gray-700 max-w-[180px] truncate"
                title={userDisplayEmail}
              >
                {userDisplayEmail}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[12.5px] text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Compact Sheets Formatting Bar */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-4 py-1.5 bg-[#edf2fa] border-t border-gray-200 text-[12px] text-gray-700">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-gray-800">
              {activeSheet === "year"
                ? `Year Overview (${activeYear})`
                : `${MONTH_NAMES[activeSheet]} ${activeYear}`}
            </span>

            {activeSheet !== "year" && (
              <div className="flex items-center gap-1.5 pl-3 border-l border-gray-300">
                <span className="text-gray-500">
                  {selectedCell
                    ? `Cell: ${selectedCell.label}`
                    : "Click any day cell to edit"}
                </span>
                {selectedCell && (
                  <div className="inline-flex items-center gap-1 ml-1 bg-white rounded border border-gray-300 px-1 py-0.5">
                    <span className="text-[11px] text-gray-500 px-1">
                      Text color:
                    </span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToggleSelectedColor("black");
                      }}
                      className={`px-2 py-0.5 rounded text-[11.5px] font-bold cursor-pointer ${
                        selectedCell.color === "black"
                          ? "bg-gray-200 text-black"
                          : "text-black hover:bg-gray-100"
                      }`}
                    >
                      A
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleToggleSelectedColor("red");
                      }}
                      className={`px-2 py-0.5 rounded text-[11.5px] font-bold text-[#ff0000] cursor-pointer ${
                        selectedCell.color === "red"
                          ? "bg-red-100 ring-1 ring-red-400"
                          : "hover:bg-red-50"
                      }`}
                    >
                      A
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            {activeSheet !== "year" && (
              <>
                <button
                  type="button"
                  onClick={handleCopyMonth}
                  title="Copy every cell of this month (keeps weekday positions, not day numbers)"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-gray-300 bg-white text-[12px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy month
                </button>
                <button
                  type="button"
                  onClick={handlePasteMonth}
                  disabled={!monthClip}
                  title={
                    monthClip
                      ? "Paste the copied month's cells into this month"
                      : "Copy a month first"
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-gray-300 bg-white text-[12px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Paste month
                </button>
                <span className="mx-1 h-5 w-px bg-gray-300" aria-hidden />
                <button
                  type="button"
                  onClick={() => runHistory("undo")}
                  disabled={historySize.undo === 0}
                  title="Undo (Ctrl+Z)"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-gray-300 bg-white text-[12px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={() => runHistory("redo")}
                  disabled={historySize.redo === 0}
                  title="Redo (Ctrl+Y)"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-gray-300 bg-white text-[12px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  Redo
                </button>
              </>
            )}
          </div>

          <div className="text-[11.5px] text-gray-500 hidden md:block text-right">
            {activeSheet === "year"
              ? "Click any month to jump directly to its sheet"
              : "Drag across cells to select • Changes auto-save"}
          </div>
        </div>
      </header>

      {/* Main Sheet Canvas */}
      <main className="print-sheet-container flex-1 overflow-auto p-3 sm:p-6">
        {loadingYear ? (
          <div className="h-64 flex items-center justify-center text-gray-600 text-[14px] gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#004561]" />
            <span>Loading {activeYear} calendar...</span>
          </div>
        ) : activeSheet === "year" ? (
          <YearView
            year={activeYear}
            yearDoc={activeYearDoc}
            onSelectMonth={(monthIdx) => {
              setSelectedCell(null);
              setActiveSheet(monthIdx as SheetTabId);
            }}
          />
        ) : (
          <MonthView
            key={`${activeYear}-${activeSheet}`}
            year={activeYear}
            monthIndex={activeSheet}
            monthData={
              activeYearDoc.months?.[String(activeSheet)] ||
              createBlankMonthData()
            }
            getCell={(slotKey) => getEffectiveCell(activeYear, activeSheet, slotKey)}
            rangeSignature={rangeClip?.signature ?? null}
            onCopyRange={handleCopyRange}
            onPasteRange={handlePasteRange}
            selectedCell={selectedCell}
            onSelectCell={setSelectedCell}
            onUpdateCell={(slotKey, cell) =>
              handleUpdateCell(activeSheet, slotKey, cell, true)
            }
            onClearCells={handleClearCells}
            canUndo={historySize.undo > 0}
            canRedo={historySize.redo > 0}
            onUndo={() => runHistory("undo")}
            onRedo={() => runHistory("redo")}
            onUpdateOverflowLabel={(slotKey, label) =>
              handleUpdateOverflowLabel(activeSheet, slotKey, label)
            }
            onUpdateNotes={(notes) => handleUpdateNotes(activeSheet, notes)}
          />
        )}
      </main>

      {/* Bottom Google Sheets Tab Bar */}
      <footer className="no-print bg-[#f1f3f4] border-t border-gray-300 px-2 sm:px-4 sticky bottom-0 z-30">
        <div className="flex items-center overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setSelectedCell(null);
              setActiveSheet("year");
            }}
            className={`px-4 py-2 text-[13px] border-r border-gray-300 shrink-0 transition-colors cursor-pointer ${
              activeSheet === "year"
                ? "bg-white font-semibold text-[#004561] border-t-2 border-t-[#004561] -mt-[1px]"
                : "text-gray-700 hover:bg-gray-200/70"
            }`}
          >
            Year
          </button>

          {MONTH_NAMES.map((monthName, idx) => {
            const isActive = activeSheet === idx;
            return (
              <button
                key={monthName}
                type="button"
                onClick={() => {
                  setSelectedCell(null);
                  setActiveSheet(idx as SheetTabId);
                }}
                className={`px-3.5 py-2 text-[13px] border-r border-gray-300 shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? "bg-white font-semibold text-[#0f9d58] border-t-2 border-t-[#0f9d58] -mt-[1px]"
                    : "text-gray-700 hover:bg-gray-200/70"
                }`}
              >
                {monthName}
              </button>
            );
          })}
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          className="no-print fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
        >
          <div className="flex items-center gap-2 rounded-xl bg-gray-900/90 px-5 py-3 text-[14px] font-medium text-white shadow-xl">
            <Check className="w-4 h-4 text-[#34d399]" />
            {toast}
          </div>
        </div>
      )}

      <AddYearModal
        isOpen={isAddYearOpen}
        existingYears={yearsList}
        onClose={() => setIsAddYearOpen(false)}
        onAddYear={handleAddYear}
      />
    </div>
  );
}
