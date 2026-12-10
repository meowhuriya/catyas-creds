"use client";

import * as React from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

/** Registers the service worker and remembers the browser's install prompt. Render once (in the app shell). */
export function PwaSetup() {
  React.useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      listeners.forEach((l) => l());
    };
    const onInstalled = () => {
      deferred = null;
      listeners.forEach((l) => l());
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

function useInstallState() {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    listeners.add(force);
    return () => {
      listeners.delete(force);
    };
  }, []);
  const [env, setEnv] = React.useState({ standalone: false, ios: false });
  React.useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setEnv({ standalone, ios });
  }, []);
  return { canPrompt: !!deferred, ...env };
}

async function promptInstall() {
  if (!deferred) return false;
  await deferred.prompt();
  const r = await deferred.userChoice.catch(() => ({ outcome: "dismissed" as const }));
  deferred = null;
  listeners.forEach((l) => l());
  return r.outcome === "accepted";
}

/** "Install app" card for Settings: one tap on Android/Chrome/desktop, steps on iPhone. */
export function InstallAppCard() {
  const s = useInstallState();
  const [steps, setSteps] = React.useState(false);
  return (
    <section className="vc-tile space-y-3 p-5">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/icon-192.png" alt="" width={48} height={48} className="rounded-xl" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-app-ink">Install Valeria&apos;s Creds</h3>
          <p className="text-sm text-app-ink-muted">
            {s.standalone ? "You're using the installed app. ✓" : "Put it on your home screen or dock: opens full-screen like a real app, with the ladybug icon, and pages you've opened work offline."}
          </p>
        </div>
      </div>
      {!s.standalone &&
        (s.canPrompt ? (
          <button onClick={() => void promptInstall()} className="inline-flex items-center gap-2 rounded-full bg-app-accent px-4 py-2 text-sm font-semibold text-white">
            <Download className="h-4 w-4" /> Install app
          </button>
        ) : s.ios ? (
          <ol className="space-y-1.5 rounded-xl bg-[var(--ctl-fill)] p-3 text-sm text-app-ink">
            <li>1. Open this site in <b>Safari</b>.</li>
            <li className="flex items-center gap-1">2. Tap <Share className="mx-0.5 inline h-4 w-4" /> <b>Share</b>.</li>
            <li>3. Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
          </ol>
        ) : (
          <div className="space-y-2">
            <button onClick={() => setSteps((v) => !v)} className="inline-flex items-center gap-2 rounded-full border border-app-border px-4 py-2 text-sm font-semibold text-app-ink">
              <Smartphone className="h-4 w-4" /> How to install
            </button>
            {steps && (
              <ul className="space-y-1 rounded-xl bg-[var(--ctl-fill)] p-3 text-sm text-app-ink">
                <li><b>Android (Chrome):</b> menu ⋮ → <b>Install app</b> (or Add to Home screen).</li>
                <li><b>Mac / Windows (Chrome, Edge):</b> the install icon at the right end of the address bar.</li>
                <li><b>iPhone / iPad:</b> Safari → Share → <b>Add to Home Screen</b>.</li>
                <li><b>Mac Safari:</b> File → <b>Add to Dock</b>.</li>
              </ul>
            )}
          </div>
        ))}
    </section>
  );
}

/** A one-time, dismissible nudge on phones that haven't installed yet. */
export function InstallNudge() {
  const s = useInstallState();
  const [hidden, setHidden] = React.useState(true);
  React.useEffect(() => {
    try {
      setHidden(localStorage.getItem("vc_install_nudge") === "1" || window.innerWidth > 900);
    } catch {
      setHidden(false);
    }
  }, []);
  if (hidden || s.standalone || (!s.canPrompt && !s.ios)) return null;
  const close = () => {
    setHidden(true);
    try {
      localStorage.setItem("vc_install_nudge", "1");
    } catch {}
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-app-border bg-app-surface px-3 py-2.5 shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/icon-192.png" alt="" width={34} height={34} className="rounded-lg" />
      <p className="min-w-0 flex-1 text-xs text-app-ink">
        <b>Get the app</b>
        <span className="block text-app-ink-muted">{s.canPrompt ? "Install it on your home screen." : "Safari → Share → Add to Home Screen"}</span>
      </p>
      {s.canPrompt && (
        <button onClick={() => void promptInstall().then(close)} className="rounded-full bg-app-accent px-3 py-1.5 text-xs font-semibold text-white">Install</button>
      )}
      <button onClick={close} aria-label="Dismiss" className="rounded-full p-1 text-app-ink-muted hover:text-app-ink"><X className="h-4 w-4" /></button>
    </div>
  );
}
