export const VALUE_MOMENT_EVENT = "sg:value-moment";

export type ValueMomentDetail = {
  sourcePage?: string;
  model?: string | null;
};

export function notifyValueMoment(detail: ValueMomentDetail = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ValueMomentDetail>(VALUE_MOMENT_EVENT, { detail })
  );
}

export function subscribeValueMoment(
  handler: (detail: ValueMomentDetail) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => {
    handler((event as CustomEvent<ValueMomentDetail>).detail ?? {});
  };
  window.addEventListener(VALUE_MOMENT_EVENT, listener);
  return () => window.removeEventListener(VALUE_MOMENT_EVENT, listener);
}
