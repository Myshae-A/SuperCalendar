"use client";

import React, { useEffect, useRef, useState } from "react";
import { ClipboardPaste, Copy, Redo2, Undo2 } from "lucide-react";
import {
  DEFAULT_MONTH_NOTE,
  MONTH_NAMES_UPPER,
  WEEKDAY_NAMES_FULL,
  buildMonthGrid,
} from "@/lib/calendarMath";
import { CellData, MonthData, TextColor } from "@/types/calendar";
import { normalizeCell, sameClipboardText } from "@/lib/cellClipboard";

export interface SelectedCellInfo {
  monthIndex: number;
  slotKey: string;
  label: string;
  color: TextColor;
}

interface MonthViewProps {
  year: number;
  monthIndex: number;
  monthData: MonthData;
  /** Effective content of a slot (white cells resolve to their real month) */
  getCell: (slotKey: string) => CellData;
  /** Text signature of the current drag-copy clipboard, if any */
  rangeSignature: string | null;
  /** Called with the copied block; returns the text to put on the system clipboard */
  onCopyRange: (matrix: (CellData | null)[][]) => string;
  onPasteRange: (anchorWeek: number, anchorDow: number) => void;
  /** Clears the contents (never the day numbers) of the given slots */
  onClearCells: (slotKeys: string[]) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  selectedCell: SelectedCellInfo | null;
  onSelectCell: (info: SelectedCellInfo | null) => void;
  onUpdateCell: (slotKey: string, cell: CellData) => void;
  onUpdateOverflowLabel: (slotKey: string, label: string) => void;
  onUpdateNotes: (notes: string) => void;
}

interface AutoTextareaProps {
  value: string;
  color: TextColor;
  onChange: (val: string) => void;
  onFocus: () => void;
  ariaLabel: string;
  week: number;
  dow: number;
}

interface CellRange {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

function AutoTextarea({
  value,
  color,
  onChange,
  onFocus,
  ariaLabel,
  week,
  dow,
}: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(96, el.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      value={value}
      aria-label={ariaLabel}
      data-week={week}
      data-dow={dow}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.blur();
        }
      }}
      rows={4}
      spellCheck={false}
      style={{ color: color === "red" ? "#FF0000" : "#000000" }}
      className="w-full min-h-[96px] bg-transparent resize-none outline-none border-0 p-1.5 text-[14px] leading-[1.28] font-[Arial,Helvetica,sans-serif] overflow-hidden focus:bg-white/60 transition-colors"
    />
  );
}

export function MonthView({
  year,
  monthIndex,
  monthData,
  getCell,
  rangeSignature,
  onCopyRange,
  onPasteRange,
  onClearCells,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  selectedCell,
  onSelectCell,
  onUpdateCell,
  onUpdateOverflowLabel,
  onUpdateNotes,
}: MonthViewProps) {
  const weeks = buildMonthGrid(year, monthIndex);
  const monthTitle = `${MONTH_NAMES_UPPER[monthIndex]} ${year}`;
  const notesValue = monthData.notes ?? DEFAULT_MONTH_NOTE;

  // ---- Drag-select / copy / paste of day cells ----
  const gridRef = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<CellRange | null>(null);
  const [dragging, setDragging] = useState(false);
  const [popup, setPopup] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ r: number; c: number; active: boolean } | null>(null);
  // Rubber-band selection started from outside any day cell
  const marqueeRef = useRef<{ x0: number; y0: number; active: boolean } | null>(null);
  const [marquee, setMarquee] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const latest = useRef({
    range,
    rangeSignature,
    weeks,
    getCell,
    onCopyRange,
    onPasteRange,
    onClearCells,
  });
  useEffect(() => {
    latest.current = {
      range,
      rangeSignature,
      weeks,
      getCell,
      onCopyRange,
      onPasteRange,
      onClearCells,
    };
  });

  const buildMatrix = (rg: CellRange) => {
    const { weeks: wk, getCell: get } = latest.current;
    const matrix: (CellData | null)[][] = [];
    for (let r = rg.r1; r <= rg.r2; r++) {
      const row: (CellData | null)[] = [];
      for (let c = rg.c1; c <= rg.c2; c++) {
        row.push(normalizeCell(get(wk[r][c].slotKey)));
      }
      matrix.push(row);
    }
    return matrix;
  };

  const copyRangeToClipboards = (rg: CellRange): string => {
    const signature = latest.current.onCopyRange(buildMatrix(rg));
    return signature;
  };

  const focusedCellPos = () => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || !gridRef.current?.contains(el) || el.dataset.week === undefined) return null;
    return { r: Number(el.dataset.week), c: Number(el.dataset.dow), el };
  };

  useEffect(() => {
    const onMouseUp = (e: MouseEvent) => {
      const d = dragRef.current;
      dragRef.current = null;
      setDragging(false);
      if (d?.active) setPopup({ x: e.clientX, y: e.clientY });

      const m = marqueeRef.current;
      marqueeRef.current = null;
      if (m?.active) {
        setMarquee(null);
        setDragging(false);
        if (latest.current.range) setPopup({ x: e.clientX, y: e.clientY });
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      const m = marqueeRef.current;
      if (!m) return;
      if (!(e.buttons & 1)) {
        marqueeRef.current = null;
        setMarquee(null);
        setDragging(false);
        return;
      }
      if (!m.active) {
        if (Math.abs(e.clientX - m.x0) < 4 && Math.abs(e.clientY - m.y0) < 4) return;
        m.active = true;
        setDragging(true);
        (document.activeElement as HTMLElement | null)?.blur?.();
        window.getSelection()?.removeAllRanges();
      }
      const left = Math.min(m.x0, e.clientX);
      const top = Math.min(m.y0, e.clientY);
      const right = Math.max(m.x0, e.clientX);
      const bottom = Math.max(m.y0, e.clientY);
      setMarquee({ left, top, width: right - left, height: bottom - top });

      // Select every day cell the rectangle touches
      let r1 = Infinity,
        c1 = Infinity,
        r2 = -1,
        c2 = -1;
      gridRef.current?.querySelectorAll<HTMLElement>("[data-cell-box]").forEach((box) => {
        const b = box.getBoundingClientRect();
        if (b.right > left && b.left < right && b.bottom > top && b.top < bottom) {
          const r = Number(box.dataset.r);
          const c = Number(box.dataset.c);
          r1 = Math.min(r1, r);
          r2 = Math.max(r2, r);
          c1 = Math.min(c1, c);
          c2 = Math.max(c2, c);
        }
      });
      setRange(r2 >= 0 ? { r1, c1, r2, c2 } : null);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("[data-cell-popup]")) return;
      setRange(null);
      setPopup(null);

      // Pressing on empty space (not a cell or control) starts a rubber-band selection
      if (e.button !== 0 || !target?.closest) return;
      const main = target.closest("main");
      if (!main) return;
      if (target.closest("[data-cell-box], textarea, input, button, a, select")) return;
      const mr = main.getBoundingClientRect();
      if (e.clientX > mr.left + main.clientWidth || e.clientY > mr.top + main.clientHeight) {
        return; // scrollbar
      }
      e.preventDefault(); // no text selection while dragging
      (document.activeElement as HTMLElement | null)?.blur?.();
      marqueeRef.current = { x0: e.clientX, y0: e.clientY, active: false };
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRange(null);
        setPopup(null);
        return;
      }
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const rg = latest.current.range;
      const t = e.target as HTMLElement | null;
      if (!rg || (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT"))) return;
      e.preventDefault();
      const keys: string[] = [];
      for (let r = rg.r1; r <= rg.r2; r++) {
        for (let c = rg.c1; c <= rg.c2; c++) {
          keys.push(latest.current.weeks[r][c].slotKey);
        }
      }
      latest.current.onClearCells(keys);
      setPopup(null);
    };
    const onCopy = (e: ClipboardEvent) => {
      const { range: rg } = latest.current;
      let target: CellRange | null = rg;
      if (!target) {
        // Single focused cell with no text selected: copy the whole cell
        const f = focusedCellPos();
        const ta = f?.el as HTMLTextAreaElement | undefined;
        if (f && ta && ta.selectionStart === ta.selectionEnd) {
          target = { r1: f.r, c1: f.c, r2: f.r, c2: f.c };
        }
      }
      if (!target) return;
      const signature = copyRangeToClipboards(target);
      e.clipboardData?.setData("text/plain", signature);
      e.preventDefault();
      setPopup(null);
    };
    const onPaste = (e: ClipboardEvent) => {
      const { range: rg, rangeSignature: sig } = latest.current;
      if (!sig) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!sameClipboardText(text, sig)) return; // ordinary text paste: leave alone
      let anchor: { r: number; c: number } | null = null;
      if (rg) anchor = { r: rg.r1, c: rg.c1 };
      else {
        const f = focusedCellPos();
        if (f) anchor = { r: f.r, c: f.c };
      }
      if (!anchor) return;
      e.preventDefault();
      latest.current.onPasteRange(anchor.r, anchor.c);
      setPopup(null);
    };
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCellMouseDown = (e: React.MouseEvent, r: number, c: number) => {
    if (e.button !== 0) return;
    dragRef.current = { r, c, active: false };
  };

  const handleCellMouseEnter = (e: React.MouseEvent, r: number, c: number) => {
    const d = dragRef.current;
    if (!d || !(e.buttons & 1)) return;
    if (!d.active) {
      if (d.r === r && d.c === c) return;
      d.active = true;
      setDragging(true);
      const ae = document.activeElement as HTMLTextAreaElement | null;
      if (ae && ae.tagName === "TEXTAREA") {
        ae.setSelectionRange(ae.selectionEnd, ae.selectionEnd);
        ae.blur();
      }
      window.getSelection()?.removeAllRanges();
    }
    setRange({
      r1: Math.min(d.r, r),
      c1: Math.min(d.c, c),
      r2: Math.max(d.r, r),
      c2: Math.max(d.c, c),
    });
  };

  const popupCopy = async () => {
    if (!range) return;
    const signature = copyRangeToClipboards(range);
    try {
      await navigator.clipboard?.writeText(signature);
    } catch {
      /* system clipboard unavailable; in-app paste buttons still work */
    }
    setPopup(null);
  };

  const popupPaste = () => {
    if (!range) return;
    latest.current.onPasteRange(range.r1, range.c1);
    setPopup(null);
  };

  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <div className="print-month-canvas w-full max-w-[1200px] mx-auto bg-[#F3F3F3] text-[#000000] shadow-md font-[Arial,Helvetica,sans-serif] px-5 sm:px-9 py-4 sm:py-5 overflow-x-auto">
      <div className="min-w-[820px]">
        {/* Row 1: Month + Year Title (Arial 24pt bold) */}
        <div className="text-[28px] sm:text-[32px] font-bold leading-[1.2] text-[#000000] pb-1.5 flex items-center">
          {monthTitle}
        </div>

        {/* Row 2: Weekday Headers */}
        <div className="grid grid-cols-7 text-left text-[14px] sm:text-[15px] font-normal text-[#000000] pb-1.5">
          {WEEKDAY_NAMES_FULL.map((dayName) => (
            <div key={dayName} className="pl-1">
              {dayName}
            </div>
          ))}
        </div>

        {/* Calendar Week Rows */}
        <div ref={gridRef} className={dragging ? "select-none" : ""}>
          {weeks.map((week, wIdx) => {
            const isLastWeek = wIdx === weeks.length - 1;
            return (
              <div key={wIdx}>
                {/* Date Number Row */}
                <div className="grid grid-cols-7 border-t border-b border-black">
                  {week.map((slot, colIdx) => {
                    const isSun = colIdx === 0;
                    const isSat = colIdx === 6;
                    const overflowLabel =
                      !slot.isCurrentMonth && monthData.overflowLabels?.[slot.slotKey];
                    const displayNum = slot.isCurrentMonth
                      ? String(slot.dayNumber)
                      : overflowLabel || "";

                    return (
                      <div
                        key={slot.slotKey}
                        className={`h-[30px] flex items-end justify-between px-1 pb-0.5 text-[15px] leading-none text-[#000000] ${
                          isSun ? "border-l border-black" : ""
                        } ${
                          isSat
                            ? "border-r border-black"
                            : "border-r border-black/10 print:border-r-0"
                        } group/date`}
                      >
                        {slot.isCurrentMonth ? (
                          <span>{displayNum}</span>
                        ) : (
                          <input
                            type="text"
                            value={displayNum}
                            placeholder={String(slot.adjacentDayNumber)}
                            aria-label={`Adjacent date label for ${slot.slotKey}`}
                            onChange={(e) =>
                              onUpdateOverflowLabel(slot.slotKey, e.target.value)
                            }
                            className="w-8 bg-transparent outline-none text-[15px] leading-none text-[#000000] placeholder:text-transparent group-hover/date:placeholder:text-black/25 focus:placeholder:text-black/35 print:placeholder:text-transparent"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Event Text-Box Row */}
                <div
                  className={`grid grid-cols-7 ${
                    isLastWeek ? "border-b border-black" : ""
                  }`}
                >
                  {week.map((slot, colIdx) => {
                    const isSun = colIdx === 0;
                    const isSat = colIdx === 6;
                    const cell: CellData = getCell(slot.slotKey);
                    const inRange =
                      !!range &&
                      wIdx >= range.r1 &&
                      wIdx <= range.r2 &&
                      colIdx >= range.c1 &&
                      colIdx <= range.c2;
                    const cellColor: TextColor = cell.color === "red" ? "red" : "black";
                    const isSelected =
                      selectedCell?.monthIndex === monthIndex &&
                      selectedCell?.slotKey === slot.slotKey;

                    const labelDate = slot.isCurrentMonth
                      ? `${MONTH_NAMES_UPPER[monthIndex].slice(0, 3)} ${slot.dayNumber}`
                      : `${MONTH_NAMES_UPPER[monthIndex].slice(0, 3)} (${slot.slotKey})`;

                    return (
                      <div
                        key={slot.slotKey}
                        data-cell-box
                        data-r={wIdx}
                        data-c={colIdx}
                        onMouseDown={(e) => handleCellMouseDown(e, wIdx, colIdx)}
                        onMouseEnter={(e) => handleCellMouseEnter(e, wIdx, colIdx)}
                        className={`min-h-[100px] ${
                          inRange
                            ? "bg-[#1a73e8]/15 ring-2 ring-inset ring-[#1a73e8] print:ring-0 print:bg-transparent"
                            : ""
                        } ${
                          isSun ? "border-l border-black" : ""
                        } ${
                          isSat
                            ? "border-r border-black"
                            : "border-r border-black/10 print:border-r-0"
                        } ${
                          isSelected && !range
                            ? "ring-2 ring-inset ring-[#1a73e8] bg-white/40 print:ring-0 print:bg-transparent"
                            : ""
                        }`}
                      >
                        <AutoTextarea
                          value={cell.text || ""}
                          color={cellColor}
                          ariaLabel={`Events for ${labelDate}, ${year}`}
                          week={wIdx}
                          dow={colIdx}
                          onFocus={() =>
                            onSelectCell({
                              monthIndex,
                              slotKey: slot.slotKey,
                              label: labelDate,
                              color: cellColor,
                            })
                          }
                          onChange={(newText) =>
                            onUpdateCell(slot.slotKey, {
                              text: newText,
                              color: cellColor,
                            })
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Notes Row */}
        <div className="pt-2 pb-1">
          <input
            type="text"
            value={notesValue}
            onChange={(e) => onUpdateNotes(e.target.value)}
            aria-label="Month notes"
            className="w-full bg-transparent outline-none text-[16px] sm:text-[18px] text-[#000000] font-[Arial,Helvetica,sans-serif] px-0.5 py-1 focus:bg-white/60 rounded-xs"
          />
        </div>
      </div>

      {marquee && (
        <div
          aria-hidden
          className="no-print pointer-events-none fixed z-[60] border border-[#1a73e8] bg-[#1a73e8]/20"
          style={{
            left: marquee.left,
            top: marquee.top,
            width: marquee.width,
            height: marquee.height,
          }}
        />
      )}

      {popup && range && (
        <div
          data-cell-popup
          className="no-print fixed z-50 flex flex-col gap-1 rounded-lg border border-gray-300 bg-white p-1 shadow-lg text-[12.5px]"
          style={{
            left: Math.min(popup.x + 10, window.innerWidth - 260),
            top: Math.min(popup.y + 10, window.innerHeight - 90),
          }}
        >
          <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={popupCopy}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-gray-800 hover:bg-gray-100 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy
            <span className="text-[11px] text-gray-400">{isMac ? "⌘C" : "Ctrl+C"}</span>
          </button>
          {rangeSignature && (
            <button
              type="button"
              onClick={popupPaste}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-gray-800 hover:bg-gray-100 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Paste here
            </button>
          )}
          </div>
          <div className="flex items-center gap-1 border-t border-gray-200 pt-1">
            <button type="button" onClick={onUndo} disabled={!canUndo} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-gray-800 hover:bg-gray-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent">
              <Undo2 className="w-3.5 h-3.5" />
              Undo
              <span className="text-[11px] text-gray-400">{isMac ? "⌘Z" : "Ctrl+Z"}</span>
            </button>
            <button type="button" onClick={onRedo} disabled={!canRedo} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-gray-800 hover:bg-gray-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent">
              <Redo2 className="w-3.5 h-3.5" />
              Redo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
