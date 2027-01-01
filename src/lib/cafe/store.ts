"use client";

/**
 * Study Cafe: a shared room where everyone who is studying right now sits at a table with a drink timer.
 * Each person keeps one small record at cafe_presence/{uid} (only they can write it, per the rules) and
 * refreshes it every 30 seconds; a seat whose record is older than ~75 seconds shows as empty.
 * Nicknames, avatar, drink, timer and one short line are all anyone else can see.
 */
import * as React from "react";
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useStored, writeKey, readKey } from "@/lib/notes/study";

export type DrinkId = "greentea" | "espresso" | "chai" | "strawberry" | "latte" | "coldcoffee" | "boba" | "matcha";
export const DRINKS: { id: DrinkId; name: string; minutes: number; note: string }[] = [
  { id: "greentea", name: "Green tea", minutes: 15, note: "A gentle 15 minutes to get going" },
  { id: "espresso", name: "Espresso", minutes: 25, note: "A quick 25-minute shot" },
  { id: "chai", name: "Masala chai", minutes: 30, note: "Half an hour, one cutting chai" },
  { id: "strawberry", name: "Strawberry milk", minutes: 45, note: "45 sweet minutes" },
  { id: "latte", name: "Latte", minutes: 50, note: "50 minutes, a proper sit-down" },
  { id: "coldcoffee", name: "Cold coffee", minutes: 60, note: "A full hour" },
  { id: "boba", name: "Brown-sugar boba", minutes: 75, note: "75 minutes, pearls at the end" },
  { id: "matcha", name: "Iced matcha", minutes: 90, note: "90 minutes of deep work" },
];
export const drinkById = (id: string) => DRINKS.find((d) => d.id === id) ?? DRINKS[0];
export const BREAK_MIN = 5;
export const SEATS = 24;
export const STALE_MS = 75_000;
export const MAIN_ROOM = "main";

export interface Presence {
  uid: string;
  nick: string;
  avatar?: string;
  room: string;
  seat: number;
  drink: DrinkId;
  state: "focus" | "break" | "idle";
  startedAt: number;
  endsAt: number;
  line: string;
  updatedAt: number;
}

// ---------------------------------------------------------------- nickname
const RUDE = ["fuck", "shit", "bitch", "bastard", "slut", "whore", "dick", "pussy", "cunt", "nigg", "fag", "rape", "porn", "sex", "chutiya", "madarchod", "bhenchod", "behenchod", "randi", "gandu", "harami", "kutta", "kamina", "lund", "bsdk", "mc", "bc"];
export function cleanNick(v: string) {
  return v.replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").slice(0, 16);
}
export function nickProblem(v: string): string | null {
  const n = cleanNick(v).trim();
  if (n.length < 2) return "Pick a nickname with at least 2 letters.";
  const flat = n.toLowerCase().replace(/\s/g, "");
  const words = n.toLowerCase().split(" ");
  if (RUDE.some((w) => (w.length <= 3 ? words.includes(w) : flat.includes(w)))) return "Please pick a kinder nickname.";
  return null;
}

// ---------------------------------------------------------------- my cafe card (on the device, synced to the account)
export interface CafeMe {
  nick: string;
  invisible: boolean;
  stamps: number; // 0-9 on the current card
  cards: number; // full loyalty cards
  drinks: number; // drinks finished, ever
  minutes: number; // minutes studied in the cafe, ever
  session: { drink: DrinkId; seat: number; room: string; state: "focus" | "break"; startedAt: number; endsAt: number; line: string } | null;
}
export const CAFE_KEY = "vc_cafe_v1";
const EMPTY_ME: CafeMe = { nick: "", invisible: false, stamps: 0, cards: 0, drinks: 0, minutes: 0, session: null };
export function useCafeMe(): CafeMe {
  return { ...EMPTY_ME, ...useStored<Partial<CafeMe>>(CAFE_KEY, EMPTY_ME) };
}
export function readCafeMe(): CafeMe {
  return { ...EMPTY_ME, ...readKey<Partial<CafeMe>>(CAFE_KEY, EMPTY_ME) };
}
export function patchCafeMe(p: Partial<CafeMe>) {
  writeKey(CAFE_KEY, { ...readCafeMe(), ...p });
}
/** Adds a stamp for a finished drink; every 10 stamps fills a card. Returns true when a card was just filled. */
export function addStamp(minutes: number): boolean {
  const me = readCafeMe();
  let stamps = me.stamps + 1, cards = me.cards, full = false;
  if (stamps >= 10) { stamps = 0; cards += 1; full = true; }
  patchCafeMe({ stamps, cards, drinks: me.drinks + 1, minutes: me.minutes + minutes });
  return full;
}

// ---------------------------------------------------------------- shared room
export function useCafeRoom(room: string, enabled: boolean): { people: Presence[]; ready: boolean; error: boolean } {
  const [people, setPeople] = React.useState<Presence[]>([]);
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);
  React.useEffect(() => {
    if (!enabled || !db) { setReady(true); return; }
    setReady(false); setError(false);
    const q = query(collection(db, "cafe_presence"), where("room", "==", room));
    return onSnapshot(
      q,
      (snap) => {
        setPeople(snap.docs.map((d) => ({ ...(d.data() as Omit<Presence, "uid">), uid: d.id })));
        setReady(true);
      },
      () => { setError(true); setReady(true); }
    );
  }, [room, enabled]);
  const live = React.useMemo(() => people.filter((p) => now - (p.updatedAt || 0) < STALE_MS && typeof p.seat === "number"), [people, now]);
  return { people: live, ready, error };
}

export async function writePresence(uid: string, p: Omit<Presence, "uid" | "updatedAt">) {
  if (!db) return;
  const data: Record<string, unknown> = { ...p, updatedAt: Date.now() };
  if (!p.avatar) delete data.avatar;
  await setDoc(doc(db, "cafe_presence", uid), data);
}
export async function clearPresence(uid: string) {
  if (!db) return;
  await deleteDoc(doc(db, "cafe_presence", uid));
}
