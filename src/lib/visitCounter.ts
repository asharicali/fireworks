import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";

const VISITS_PATH = "stats/visits";
const SESSION_FLAG_KEY = "midnight2027_visit_counted";
const CACHE_KEY = "midnight2027_visit_cache";
const CACHE_TTL_MS = 60_000;

let countedInRuntime = false;
let inFlightPromise: Promise<number | null> | null = null;

interface CachedCount {
  count: number;
  ts: number;
}

function readCachedCount(ignoreTtl = false): number | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedCount>;
    if (
      typeof parsed.count !== "number" ||
      !Number.isFinite(parsed.count) ||
      typeof parsed.ts !== "number"
    ) {
      return null;
    }
    if (!ignoreTtl && Date.now() - parsed.ts > CACHE_TTL_MS) {
      return null;
    }
    return parsed.count;
  } catch {
    return null;
  }
}

function writeCachedCount(count: number): void {
  try {
    const payload: CachedCount = { count, ts: Date.now() };
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function hasSessionCounted(): boolean {
  if (countedInRuntime) return true;
  try {
    return window.sessionStorage.getItem(SESSION_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

function markSessionCounted(): void {
  countedInRuntime = true;
  try {
    window.sessionStorage.setItem(SESSION_FLAG_KEY, "1");
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function getErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    return String((error as { code?: unknown }).code ?? "");
  }
  return "";
}

function isRateOrQuotaError(error: unknown): boolean {
  const code = getErrorCode(error);
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === "resource-exhausted" ||
    code === "unavailable" ||
    msg.includes("quota exceeded") ||
    msg.includes("rate exceeded") ||
    msg.includes("too many requests")
  );
}

/**
 * Increments the shared global app-open counter once per browser tab session
 * using a single atomic FieldValue.increment(1) update (avoiding transaction
 * contention/retry storms). Uses a 60-second session cache for reads and
 * degrades gracefully on rate/quota errors.
 */
export async function recordAndFetchVisitCount(): Promise<number | null> {
  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    const visitRef = doc(db, "stats", "visits");

    if (hasSessionCounted()) {
      const cached = readCachedCount();
      if (cached !== null) {
        return cached;
      }

      try {
        const snap = await getDoc(visitRef);
        if (!snap.exists()) return readCachedCount(true);
        const raw = snap.data().count;
        if (typeof raw === "number" && Number.isFinite(raw)) {
          writeCachedCount(raw);
          return raw;
        }
        return readCachedCount(true);
      } catch (error) {
        if (isRateOrQuotaError(error)) {
          return readCachedCount(true);
        }
        handleFirestoreError(error, OperationType.GET, VISITS_PATH);
      }
    }

    // Mark before async call so StrictMode/rapid remounts never double-increment
    markSessionCounted();

    try {
      try {
        await updateDoc(visitRef, {
          count: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (updateError) {
        if (getErrorCode(updateError) === "not-found") {
          await setDoc(visitRef, {
            count: 1,
            updatedAt: serverTimestamp(),
          });
          writeCachedCount(1);
          return 1;
        }
        throw updateError;
      }

      const snap = await getDoc(visitRef);
      if (snap.exists()) {
        const raw = snap.data().count;
        if (typeof raw === "number" && Number.isFinite(raw)) {
          writeCachedCount(raw);
          return raw;
        }
      }
      return readCachedCount(true);
    } catch (error) {
      if (isRateOrQuotaError(error)) {
        // Keep session flag set so we don't keep hammering Firestore on rate limits
        return readCachedCount(true);
      }

      // Allow retry on next load for transient non-rate errors
      countedInRuntime = false;
      try {
        window.sessionStorage.removeItem(SESSION_FLAG_KEY);
      } catch {
        // Ignore storage errors
      }
      handleFirestoreError(error, OperationType.WRITE, VISITS_PATH);
    }
  })().finally(() => {
    inFlightPromise = null;
  });

  return inFlightPromise;
}
