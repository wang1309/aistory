export const ONE_TAP_TRIGGER_DELAY_MS = 2000;
export const ONE_TAP_DEDUPE_WINDOW_MS = 2 * 60 * 60 * 1000;
export const ONE_TAP_LAST_TRIGGER_KEY = "sg:google-one-tap:last-trigger";

export function isOneTapCoolingDown(
  lastTriggeredAt: number | null | undefined,
  now: number = Date.now()
): boolean {
  return (
    typeof lastTriggeredAt === "number" &&
    Number.isFinite(lastTriggeredAt) &&
    lastTriggeredAt > 0 &&
    now - lastTriggeredAt < ONE_TAP_DEDUPE_WINDOW_MS
  );
}

export function readOneTapLastTriggeredAt(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ONE_TAP_LAST_TRIGGER_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function markOneTapTriggered(now: number = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONE_TAP_LAST_TRIGGER_KEY, String(now));
  } catch {
    // Storage can be unavailable in private browsing; the in-memory guard still applies.
  }
}
