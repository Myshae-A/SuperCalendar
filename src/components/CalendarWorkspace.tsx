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
  saveMonthCell,
  saveMonthNotes,
  saveOverflowLabel,
} from "@/lib/calendarStore";
import { MONTH_NAMES } from "@/lib/calendarMath";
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

  const handleUpdateCell = (
    monthIndex: number,
    slotKey: string,
    cell: CellData
  ) => {
    const yearForWrite = activeYear;
    setYearsCache((prev) => {
      const yr = prev[yearForWrite] || createBlankYearDocument(yearForWrite);
      const mKey = String(monthIndex);
      const existingMonth = yr.months[mKey] || createBlankMonthData();
      const nextCells = { ...existingMonth.cells };
      if (!cell.text && (!cell.color || cell.color === "black")) {
        delete nextCells[slotKey];
      } else {
        nextCells[slotKey] = cell;
      }
      return {
        ...prev,
        [yearForWrite]: {
          ...yr,
          months: {
            ...yr.months,
            [mKey]: {
              ...existingMonth,
              cells: nextCells,
            },
          },
        },
      };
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

    scheduleCloudWrite(`cell:${yearForWrite}:${monthIndex}:${slotKey}`, () =>
      saveMonthCell(
        firebaseUser!.uid,
        yearForWrite,
        monthIndex,
        slotKey,
        cell
      )
    );
  };

  const handleToggleSelectedColor = (color: TextColor) => {
    if (!selectedCell) return;
    const { monthIndex, slotKey } = selectedCell;
    const currentMonth =
      yearsCache[activeYear]?.months?.[String(monthIndex)] ||
      createBlankMonthData();
    const existingCell = currentMonth.cells?.[slotKey] || { text: "" };
    handleUpdateCell(monthIndex, slotKey, {
      text: existingCell.text || "",
      color,
    });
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 bg-[#edf2fa] border-t border-gray-200 text-[12px] text-gray-700">
          <div className="flex items-center gap-3">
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

          <div className="text-[11.5px] text-gray-500 hidden md:block">
            {activeSheet === "year"
              ? "Click any month to jump directly to its sheet"
              : "Changes auto-save • Ctrl+P to print"}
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
            year={activeYear}
            monthIndex={activeSheet}
            monthData={
              activeYearDoc.months?.[String(activeSheet)] ||
              createBlankMonthData()
            }
            selectedCell={selectedCell}
            onSelectCell={setSelectedCell}
            onUpdateCell={(slotKey, cell) =>
              handleUpdateCell(activeSheet, slotKey, cell)
            }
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

      <AddYearModal
        isOpen={isAddYearOpen}
        existingYears={yearsList}
        onClose={() => setIsAddYearOpen(false)}
        onAddYear={handleAddYear}
      />
    </div>
  );
}
