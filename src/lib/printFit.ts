/**
 * Makes the printed sheet fill exactly one landscape page.
 *
 * Just before printing, the sheet is laid out at a fixed design width (so cell
 * text wraps the same way every time), measured, and zoomed by the largest
 * factor at which both its width and height fit the printable area. Everything
 * is restored after printing. Text and borders scale together, so the look is
 * identical to the screen, only smaller.
 */

const DESIGN_WIDTH = 1100; // CSS px the sheet is laid out at before scaling
const MARGIN_IN = 0.35; // keep in sync with @page margin in globals.css
const SAFETY = 0.97; // slack for rounding and hairline borders

function pageSizeInches(): { w: number; h: number } {
  // Landscape. US/Canada/Mexico default to Letter, everyone else to A4.
  const lang = (typeof navigator !== "undefined" && navigator.language) || "en-US";
  const letter = /^(en-(US|CA|PH)|es-(MX|US)|fr-CA)/i.test(lang) || lang === "en";
  return letter ? { w: 11, h: 8.5 } : { w: 11.693, h: 8.268 };
}

function autosizeTextareas(root: HTMLElement) {
  root.querySelectorAll("textarea").forEach((ta) => {
    ta.style.height = "auto";
    ta.style.height = `${Math.max(96, ta.scrollHeight)}px`;
  });
}

function fitForPrint(): () => void {
  const el = document.querySelector<HTMLElement>(".print-month-canvas, .print-year-canvas");
  if (!el) return () => {};

  const savedStyle = el.getAttribute("style");
  const savedHeights = new Map<HTMLTextAreaElement, string>();
  el.querySelectorAll("textarea").forEach((ta) => savedHeights.set(ta, ta.style.height));

  el.style.width = `${DESIGN_WIDTH}px`;
  el.style.maxWidth = "none";
  el.style.overflow = "visible";
  el.style.zoom = "1";
  autosizeTextareas(el);

  const natural = el.getBoundingClientRect();
  const page = pageSizeInches();
  const availW = (page.w - MARGIN_IN * 2) * 96;
  const availH = (page.h - MARGIN_IN * 2) * 96;
  const scale =
    Math.min(availW / natural.width, availH / natural.height) * SAFETY;
  const z = Math.max(0.1, scale);
  el.style.zoom = String(z);

  // Vertical centring: give the page root the exact printable height and let
  // flexbox (see globals.css) centre the sheet using its real printed size.
  const root = document.querySelector<HTMLElement>(".print-root");
  const savedRootStyle = root?.getAttribute("style") ?? null;
  if (root) root.style.height = `${Math.floor(availH) - 2}px`;

  return () => {
    if (savedStyle === null) el.removeAttribute("style");
    else el.setAttribute("style", savedStyle);
    if (root) {
      if (savedRootStyle === null) root.removeAttribute("style");
      else root.setAttribute("style", savedRootStyle);
    }
    savedHeights.forEach((h, ta) => {
      ta.style.height = h;
    });
  };
}

/** Registers the print hooks; returns an unsubscribe function. */
export function installPrintFit(): () => void {
  let restore: (() => void) | null = null;
  const before = () => {
    restore?.();
    restore = fitForPrint();
  };
  const after = () => {
    restore?.();
    restore = null;
  };
  window.addEventListener("beforeprint", before);
  window.addEventListener("afterprint", after);
  return () => {
    window.removeEventListener("beforeprint", before);
    window.removeEventListener("afterprint", after);
    after();
  };
}
