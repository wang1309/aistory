"use client";

import { signIn } from "next-auth/react";
import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { isAuthEnabled, isGoogleOneTapEnabled } from "@/lib/auth";
import {
  ONE_TAP_TRIGGER_DELAY_MS,
  isOneTapCoolingDown,
  markOneTapTriggered,
  readOneTapLastTriggeredAt,
} from "@/lib/one-tap-trigger";
import { subscribeValueMoment } from "@/lib/value-moment";

type SessionStatus = "loading" | "authenticated" | "unauthenticated";

type GoogleIdentityServices = {
  accounts?: {
    id?: {
      initialize: (options: Record<string, unknown>) => void;
      prompt: () => void;
      cancel?: () => void;
    };
  };
};

const GIS_SCRIPT_ID = "google-one-tap-gsi-script";
const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let gisScriptPromise: Promise<void> | null = null;
let gisInitialized = false;

function getGoogleIdentityServices() {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { google?: GoogleIdentityServices }).google
    ?.accounts;
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (getGoogleIdentityServices()?.id) return Promise.resolve();
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(GIS_SCRIPT_ID);
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.id = GIS_SCRIPT_ID;
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolve();
      },
      { once: true }
    );
    script.addEventListener(
      "error",
      () => {
        script.remove();
        gisScriptPromise = null;
        reject(new Error("Failed to load Google Identity Services"));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

function cancelOneTapPrompt() {
  try {
    getGoogleIdentityServices()?.id?.cancel?.();
  } catch {
    // Ignore when the GIS prompt is not mounted yet.
  }
}

function hasOpenDialog(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[role="dialog"][data-state="open"]'));
}

export default function useOneTapLogin({
  status,
  suppressed = false,
}: {
  status: SessionStatus;
  suppressed?: boolean;
}) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const timerRef = useRef<number | null>(null);
  const suppressedRef = useRef(suppressed);
  const lastTriggeredAtRef = useRef(0);

  const handleLogin = useCallback(async (credential: string) => {
    try {
      await signIn("google-one-tap", {
        credential,
        redirect: false,
      });
    } catch (error) {
      console.log("google one tap sign in failed:", error);
    }
  }, []);

  const oneTapLogin = useCallback(async () => {
    const clientId = process.env.NEXT_PUBLIC_AUTH_GOOGLE_ID;
    if (!clientId) return;

    try {
      await loadGoogleIdentityScript();
      const id = getGoogleIdentityServices()?.id;
      if (!id) return;

      const now = Date.now();
      if (
        isOneTapCoolingDown(lastTriggeredAtRef.current, now) ||
        isOneTapCoolingDown(readOneTapLastTriggeredAt(), now)
      ) {
        return;
      }

      lastTriggeredAtRef.current = now;
      markOneTapTriggered(now);

      if (!gisInitialized) {
        id.initialize({
          client_id: clientId,
          callback: (response: { credential?: string }) => {
            if (response?.credential) {
              void handleLogin(response.credential);
            }
          },
          auto_select: false,
          cancel_on_tap_outside: false,
          context: "signin",
        });
        gisInitialized = true;
      }

      id.prompt();
    } catch (error) {
      console.log("google one tap init failed:", error);
    }
  }, [handleLogin]);

  useEffect(() => {
    suppressedRef.current = suppressed;
    if (!suppressed) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    cancelOneTapPrompt();
  }, [suppressed]);

  useEffect(() => {
    if (
      !isAuthEnabled() ||
      !isGoogleOneTapEnabled() ||
      status !== "unauthenticated"
    ) {
      return;
    }

    const scheduledPathname = pathname;
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const canTrigger = () => {
      if (suppressedRef.current) return false;
      if (pathnameRef.current !== scheduledPathname) return false;
      if (
        typeof document === "undefined" ||
        document.visibilityState !== "visible"
      ) {
        return false;
      }
      if (hasOpenDialog()) return false;

      const now = Date.now();
      if (isOneTapCoolingDown(lastTriggeredAtRef.current, now)) return false;
      if (isOneTapCoolingDown(readOneTapLastTriggeredAt(), now)) return false;
      return true;
    };

    const unsubscribe = subscribeValueMoment(() => {
      if (timerRef.current !== null) return;
      if (!canTrigger()) return;

      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (!canTrigger()) return;
        void oneTapLogin();
      }, ONE_TAP_TRIGGER_DELAY_MS);
    });

    return () => {
      unsubscribe();
      clearTimer();
    };
  }, [oneTapLogin, pathname, status]);
}
