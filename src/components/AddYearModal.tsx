"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, Plus } from "lucide-react";

interface AddYearModalProps {
  isOpen: boolean;
  existingYears: number[];
  onClose: () => void;
  onAddYear: (year: number) => Promise<void>;
}

export function AddYearModal({
  isOpen,
  existingYears,
  onClose,
  onAddYear,
}: AddYearModalProps) {
  const defaultNext =
    existingYears.length > 0 ? Math.max(...existingYears) + 1 : 2027;
  const [inputValue, setInputValue] = useState(String(defaultNext));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const nextSuggested =
        existingYears.length > 0 ? Math.max(...existingYears) + 1 : 2027;
      setInputValue(String(nextSuggested));
      setError(null);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
    }
  }, [isOpen, existingYears]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(inputValue.trim(), 10);
    if (!Number.isInteger(parsed) || String(parsed) !== inputValue.trim()) {
      setError("Please enter a valid 4-digit year (e.g. 2027).");
      return;
    }
    if (parsed < 1900 || parsed > 2999) {
      setError("Please enter a year between 1900 and 2999.");
      return;
    }
    if (existingYears.includes(parsed)) {
      setError(`Year ${parsed} already exists — click its tab to open it.`);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onAddYear(parsed);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create year calendar."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-lg bg-white shadow-xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-[#f8f9fa]">
          <h2 className="text-[15px] font-semibold text-gray-900">
            Add Calendar Year
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-gray-500 hover:text-gray-800 p-1 rounded hover:bg-gray-200/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="new-year-input"
              className="block text-[13px] font-medium text-gray-700 mb-1.5"
            >
              Which year would you like to add?
            </label>
            <input
              ref={inputRef}
              id="new-year-input"
              type="number"
              min={1900}
              max={2999}
              step={1}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="2027"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-[15px] text-gray-900 focus:border-[#004561] focus:outline-none focus:ring-2 focus:ring-[#004561]/20"
            />
            <p className="mt-1.5 text-[12px] text-gray-500">
              Creates a blank Year overview + 12 monthly sheets with accurate dates
              for that year (works for 2026–2100 and beyond).
            </p>
          </div>

          {error && (
            <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-[12.5px] text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md text-[13px] font-medium text-gray-700 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-[13px] font-medium bg-[#004561] text-white hover:bg-[#00364d] disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {submitting ? "Creating..." : "Create Year"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
