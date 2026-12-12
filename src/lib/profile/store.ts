"use client";

/**
 * The student's own profile: the name she wants to be called and her hall ticket number.
 * Kept in Firestore at users/{uid}/meta/profile (only she can read or write it, per the rules)
 * and cached on the device so names show instantly.
 */
import * as React from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useDataStore } from "@/lib/repository";

export interface Profile {
  name: string;
  hallTicket: string;
  updatedAt?: string;
}

const CACHE = "vc_profile_cache";

function readCache(uid: string): Profile | null {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE) || "null");
    return v && v.uid === uid ? (v.profile as Profile) : null;
  } catch {
    return null;
  }
}

/** JNTUH hall ticket numbers are 10 letters/digits, e.g. 26L51A0588. */
export function cleanHallTicket(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
}
export function hallTicketProblem(v: string): string | null {
  const h = cleanHallTicket(v);
  if (h.length !== 10) return "Hall ticket numbers have 10 letters and digits (e.g. 26L51A0588).";
  if (!/^\d{2}/.test(h)) return "It should start with your 2-digit batch year (e.g. 26…).";
  return null;
}

export function useProfile(): { profile: Profile | null; loading: boolean; save: (p: Profile) => Promise<void> } {
  const { firebaseUser } = useDataStore();
  const uid = firebaseUser?.uid ?? "";
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!uid || !db) {
      setProfile(null);
      setLoading(!uid ? false : true);
      return;
    }
    const cached = readCache(uid);
    if (cached) {
      setProfile(cached);
      setLoading(false);
    }
    return onSnapshot(
      doc(db, "users", uid, "meta", "profile"),
      (s) => {
        let p = s.exists() ? (s.data() as Profile) : null;
        // a profile saved on this device that hasn't reached the cloud yet still counts (and is re-sent)
        if (!p) {
          try {
            const c = JSON.parse(localStorage.getItem(CACHE) || "null");
            if (c && c.uid === uid && c.pending && c.profile) {
              p = c.profile as Profile;
              void setDoc(doc(db!, "users", uid, "meta", "profile"), p).catch(() => {});
            }
          } catch {}
        }
        setProfile(p);
        setLoading(false);
        try {
          localStorage.setItem(CACHE, JSON.stringify({ uid, profile: p }));
        } catch {}
      },
      () => setLoading(false)
    );
  }, [uid]);

  const save = React.useCallback(
    async (p: Profile) => {
      if (!uid || !db) throw new Error("Sign in first.");
      const clean = { name: p.name.trim().slice(0, 60), hallTicket: cleanHallTicket(p.hallTicket), updatedAt: new Date().toISOString() };
      // Save on the device first, so nothing ever blocks the student; the cloud copy follows.
      setProfile(clean);
      try {
        localStorage.setItem(CACHE, JSON.stringify({ uid, profile: clean, pending: true }));
      } catch {}
      const ref = doc(db, "users", uid, "meta", "profile");
      const push = (left: number) =>
        setDoc(ref, clean)
          .then(() => {
            try {
              localStorage.setItem(CACHE, JSON.stringify({ uid, profile: clean }));
            } catch {}
          })
          .catch(() => {
            if (left > 0) window.setTimeout(() => void push(left - 1), 4000);
          });
      void push(5);
    },
    [uid]
  );

  return { profile, loading, save };
}

/** The name to show for the signed-in student: her own choice, else her Google name. */
export function useDisplayName(fallback = "Student"): string {
  const { firebaseUser, currentUser } = useDataStore();
  const { profile } = useProfile();
  return profile?.name || firebaseUser?.displayName || currentUser?.displayName || fallback;
}
