"use client";

/**
 * The app guide: the app owner's avatar, which pops up on each tab to explain it.
 * Her look is published at app_config/guide (everyone signed in can read it; only the Class board owner can set it).
 */
import * as React from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useDataStore } from "@/lib/repository";

let cached: Promise<string | null> | null = null;
const listeners = new Set<(c: string | null) => void>();

export function useGuideAvatar(): string | null {
  const { firebaseUser } = useDataStore();
  const [code, setCode] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!firebaseUser || !db) return;
    let live = true;
    if (!cached) {
      cached = getDoc(doc(db, "app_config", "guide"))
        .then((s) => { const a = s.exists() ? (s.data() as { avatar?: unknown }).avatar : null; return typeof a === "string" ? a : null; })
        .catch(() => null);
    }
    void cached.then((c) => { if (live) setCode(c); });
    const l = (c: string | null) => setCode(c);
    listeners.add(l);
    return () => { live = false; listeners.delete(l); };
  }, [firebaseUser]);
  return code;
}

/** Publishes the owner's current avatar as the guide everyone sees. */
export async function setGuideAvatar(code: string) {
  if (!db) throw new Error("offline");
  await setDoc(doc(db, "app_config", "guide"), { avatar: code, updatedAt: Date.now() });
  cached = Promise.resolve(code);
  listeners.forEach((l) => l(code));
}

// ---------------------------------------------------------------- which tips you've seen
const SEEN_KEY = "vc_guide_seen_v1";
export function seenTips(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}"); } catch { return {}; }
}
export function markSeen(key: string) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify({ ...seenTips(), [key]: true })); } catch { /* private mode */ }
}
