"use client";

import React from "react";
import {
  MONTH_NAMES_UPPER,
  WEEKDAY_LETTERS,
  buildMonthGrid,
} from "@/lib/calendarMath";
import { YearDocument } from "@/types/calendar";

interface YearViewProps {
  year: number;
  yearDoc: YearDocument;
  onSelectMonth: (monthIndex: number) => void;
}

export function YearView({ year, yearDoc, onSelectMonth }: YearViewProps) {
  return (
    <div className="print-year-canvas w-full max-w-[1160px] mx-auto bg-[#004561] text-white shadow-md select-none font-[Arial,Helvetica,sans-serif]">
      <div className="flex items-stretch px-5 sm:px-9 py-6 sm:py-8 gap-4 sm:gap-8">
        {/* 3x4 Grid of 12 Months */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3! gap-x-8 gap-y-5">
          {MONTH_NAMES_UPPER.map((monthLabel, monthIndex) => {
            const weeks = buildMonthGrid(year, monthIndex, 6);
            const monthCells = yearDoc.months?.[String(monthIndex)]?.cells || {};

            return (
              <div
                key={monthLabel}
                onClick={() => onSelectMonth(monthIndex)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectMonth(monthIndex);
                  }
                }}
                title={`Open ${monthLabel} ${year}`}
                className="group cursor-pointer rounded-sm transition-colors hover:bg-white/[0.06] p-1 -m-1"
              >
                {/* Month Header (white bold, thin solid bottom border) */}
                <div className="text-left font-bold text-[13px] tracking-wide text-[#f5f5f5] pb-[3px] border-b border-[#eef1f1] flex items-center justify-between">
                  <span>{monthLabel}</span>
                </div>

                {/* Weekday Row (S M T W T F S, dotted bottom border) */}
                <div className="grid grid-cols-7 text-center text-[11px] text-white py-[3px] border-b border-dotted border-[#eef1f1]">
                  {WEEKDAY_LETTERS.map((letter, idx) => (
                    <div key={idx} className="leading-[16px]">
                      {letter}
                    </div>
                  ))}
                </div>

                {/* 6 Week Rows */}
                <div className="pt-[2px]">
                  {weeks.map((week, wIdx) => (
                    <div
                      key={wIdx}
                      className="grid grid-cols-7 text-center text-[11.5px] text-white"
                    >
                      {week.map((slot) => {
                        const hasEvent =
                          slot.dayNumber !== null &&
                          Boolean(monthCells[String(slot.dayNumber)]?.text?.trim());
                        return (
                          <div
                            key={slot.slotKey}
                            className="h-[22px] leading-[22px] relative flex items-center justify-center"
                          >
                            {slot.dayNumber !== null ? (
                              <span
                                className={
                                  hasEvent
                                    ? "relative inline-block font-normal after:content-[''] after:block after:w-1 after:h-1 after:rounded-full after:bg-white/60 after:mx-auto after:-mt-[3px] print:after:hidden"
                                    : ""
                                }
                              >
                                {slot.dayNumber}
                              </span>
                            ) : (
                              ""
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Side: Giant Vertical Rotated Year + Subtle Subtitle */}
        <div className="hidden md:flex items-center justify-end gap-4 pr-1 shrink-0">
          <div
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
            className="text-[135px] lg:text-[185px] xl:text-[205px] font-bold leading-[0.88] tracking-tight text-white text-center"
          >
            {year}
          </div>
          <div
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
            className="text-[10px] text-white/85 tracking-wide whitespace-nowrap self-center"
          >
            Create more with themes&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Go to Format &gt;&gt; Theme
          </div>
        </div>
      </div>

      {/* Mobile Year Footer */}
      <div className="md:hidden text-center pb-5 text-4xl font-bold tracking-widest text-white">
        {year}
      </div>
    </div>
  );
}
