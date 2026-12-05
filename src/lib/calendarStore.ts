import {
  arrayUnion,
  deleteField,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/lib/firebase";
import { CellData, UserProfile, YearDocument } from "@/types/calendar";
import { normalizeCell } from "@/lib/cellClipboard";
import {
  createBlankYearDocument,
  createSeeded2026YearDocument,
  isSeeded2026Email,
} from "@/lib/seed2026";

function getDb() {
  if (!db) {
    throw new Error("Firestore is not initialized. Check Firebase environment variables.");
  }
  return db;
}

/**
 * Ensures the signed-in user has a profile document and initial year calendar.
 * For bak2skool33@gmail.com and allenmyshae@gmail.com, seeds 2026 with the
 * exact Granny Excel calendar data on first login into their own private UID path.
 */
export async function bootstrapUser(user: User): Promise<UserProfile> {
  const firestore = getDb();
  const userRef = doc(firestore, "users", user.uid);
  const snap = await getDoc(userRef);

  const email = (user.email || "").trim().toLowerCase();
  const shouldSeed = isSeeded2026Email(email);

  if (!snap.exists()) {
    const defaultYear = shouldSeed ? 2026 : new Date().getFullYear();
    const initialYears = [defaultYear];
    const profile: UserProfile = {
      email,
      displayName: user.displayName || undefined,
      photoURL: user.photoURL || undefined,
      years: initialYears,
      seeded2026: shouldSeed,
      createdAt: new Date().toISOString(),
    };

    const yearRef = doc(firestore, "users", user.uid, "years", String(defaultYear));
    const yearDoc =
      shouldSeed && defaultYear === 2026
        ? createSeeded2026YearDocument()
        : createBlankYearDocument(defaultYear);

    await setDoc(userRef, profile);
    await setDoc(yearRef, yearDoc);
    return profile;
  }

  const existing = snap.data() as UserProfile;
  const sortedYears = [...(existing.years || [])].sort((a, b) => a - b);

  // Backfill if profile existed without 2026 for seeded accounts
  if (shouldSeed && !existing.seeded2026 && !sortedYears.includes(2026)) {
    const yearRef = doc(firestore, "users", user.uid, "years", "2026");
    await setDoc(yearRef, createSeeded2026YearDocument());
    await updateDoc(userRef, {
      years: arrayUnion(2026),
      seeded2026: true,
    });
    sortedYears.push(2026);
    sortedYears.sort((a, b) => a - b);
  }

  return {
    ...existing,
    years: sortedYears.length > 0 ? sortedYears : [2026],
  };
}

export async function loadYearDocument(
  uid: string,
  year: number,
  userEmail?: string | null
): Promise<YearDocument> {
  const firestore = getDb();
  const yearRef = doc(firestore, "users", uid, "years", String(year));
  const snap = await getDoc(yearRef);

  if (snap.exists()) {
    return snap.data() as YearDocument;
  }

  // Fallback: create blank (or seeded 2026 if applicable) if missing
  const fresh =
    year === 2026 && isSeeded2026Email(userEmail)
      ? createSeeded2026YearDocument()
      : createBlankYearDocument(year);
  await setDoc(yearRef, fresh);
  return fresh;
}

export async function addYearForUser(uid: string, year: number): Promise<YearDocument> {
  const firestore = getDb();
  const userRef = doc(firestore, "users", uid);
  const yearRef = doc(firestore, "users", uid, "years", String(year));

  const existing = await getDoc(yearRef);
  let docData: YearDocument;
  if (existing.exists()) {
    docData = existing.data() as YearDocument;
  } else {
    docData = createBlankYearDocument(year);
    await setDoc(yearRef, docData);
  }

  await updateDoc(userRef, {
    years: arrayUnion(year),
  });

  return docData;
}

export async function saveMonthCell(
  uid: string,
  year: number,
  monthIndex: number,
  slotKey: string,
  cell: CellData
): Promise<void> {
  const firestore = getDb();
  const yearRef = doc(firestore, "users", uid, "years", String(year));
  const fieldPath = `months.${monthIndex}.cells.${slotKey}`;

  if (!cell.text && (!cell.color || cell.color === "black")) {
    await updateDoc(yearRef, {
      [fieldPath]: deleteField(),
      updatedAt: new Date().toISOString(),
    });
  } else {
    const cleanCell: CellData = {
      text: cell.text,
      ...(cell.color === "red" ? { color: "red" } : {}),
    };
    await updateDoc(yearRef, {
      [fieldPath]: cleanCell,
      updatedAt: new Date().toISOString(),
    });
  }
}

export async function saveMonthNotes(
  uid: string,
  year: number,
  monthIndex: number,
  notes: string
): Promise<void> {
  const firestore = getDb();
  const yearRef = doc(firestore, "users", uid, "years", String(year));
  await updateDoc(yearRef, {
    [`months.${monthIndex}.notes`]: notes,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveOverflowLabel(
  uid: string,
  year: number,
  monthIndex: number,
  slotKey: string,
  label: string
): Promise<void> {
  const firestore = getDb();
  const yearRef = doc(firestore, "users", uid, "years", String(year));
  const fieldPath = `months.${monthIndex}.overflowLabels.${slotKey}`;

  if (!label.trim()) {
    await updateDoc(yearRef, {
      [fieldPath]: deleteField(),
      updatedAt: new Date().toISOString(),
    });
  } else {
    await updateDoc(yearRef, {
      [fieldPath]: label.trim(),
      updatedAt: new Date().toISOString(),
    });
  }
}

/** Writes many cells of one year document in a single update. `cell: null` clears. */
export async function saveCellsBatch(
  uid: string,
  year: number,
  edits: { monthIndex: number; slotKey: string; cell: CellData | null }[]
): Promise<void> {
  if (edits.length === 0) return;
  const firestore = getDb();
  const yearRef = doc(firestore, "users", uid, "years", String(year));
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const e of edits) {
    const clean = normalizeCell(e.cell);
    updates[`months.${e.monthIndex}.cells.${e.slotKey}`] = clean ?? deleteField();
  }
  await updateDoc(yearRef, updates);
}
