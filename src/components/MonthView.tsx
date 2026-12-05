"use client";

import React, { useEffect, useRef } from "react";
import {
  DEFAULT_MONTH_NOTE,
  MONTH_NAMES_UPPER,
  WEEKDAY_NAMES_FULL,
  buildMonthGrid,
} from "@/lib/calendarMath";
import { CellData, MonthData, TextColor } from "@/types/calendar";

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
}

function AutoTextarea({
  value,
  color,
  onChange,
  onFocus,
  ariaLabel,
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
  selectedCell,
  onSelectCell,
  onUpdateCell,
  onUpdateOverflowLabel,
  onUpdateNotes,
}: MonthViewProps) {
  const weeks = buildMonthGrid(year, monthIndex);
  const monthTitle = `${MONTH_NAMES_UPPER[monthIndex]} ${year}`;
  const notesValue = monthData.notes ?? DEFAULT_MONTH_NOTE;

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
        <div>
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
                    const cell: CellData = monthData.cells?.[slot.slotKey] || {
                      text: "",
                      color: "black",
                    };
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
                        className={`min-h-[100px] ${
                          isSun ? "border-l border-black" : ""
                        } ${
                          isSat
                            ? "border-r border-black"
                            : "border-r border-black/10 print:border-r-0"
                        } ${
                          isSelected
                            ? "ring-2 ring-inset ring-[#1a73e8] bg-white/40 print:ring-0 print:bg-transparent"
                            : ""
                        }`}
                      >
                        <AutoTextarea
                          value={cell.text || ""}
                          color={cellColor}
                          ariaLabel={`Events for ${labelDate}, ${year}`}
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
    </div>
  );
}
