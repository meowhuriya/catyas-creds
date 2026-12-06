"use client";

import { readKey, useStored, writeKey } from "@/lib/notes/study";

export type Prayer = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
export const PRAYERS: { id: Prayer; name: string; arabic: string; orb: string; when: string }[] = [
  { id: "fajr", name: "Fajr", arabic: "الفجر", orb: "Dawn Blossom", when: "before sunrise" },
  { id: "dhuhr", name: "Dhuhr", arabic: "الظهر", orb: "Noon Sky", when: "after midday" },
  { id: "asr", name: "Asr", arabic: "العصر", orb: "Amber Garden", when: "afternoon" },
  { id: "maghrib", name: "Maghrib", arabic: "المغرب", orb: "Sunset Sakura", when: "after sunset" },
  { id: "isha", name: "Isha", arabic: "العشاء", orb: "Midnight Bloom", when: "night" },
];
export const BUTTERFLY_NAME = "Celestial Butterfly";

export interface DeenDay {
  prayers: Partial<Record<Prayer, boolean>>;
  quran?: boolean;
  /** pages / ayahs / a surah name, whatever she writes */
  quranNote?: string;
}

const KEY = "vc_deen_v1";
const EMPTY: Record<string, DeenDay> = {};
const EMPTY_DAY: DeenDay = { prayers: {} };

export function useDeenDays() {
  return useStored<Record<string, DeenDay>>(KEY, EMPTY);
}

export function updateDeenDay(date: string, fn: (d: DeenDay) => DeenDay) {
  const all = readKey<Record<string, DeenDay>>(KEY, EMPTY);
  writeKey(KEY, { ...all, [date]: fn(all[date] ?? EMPTY_DAY) });
}

export const prayedCount = (d?: DeenDay) => PRAYERS.filter((p) => d?.prayers?.[p.id]).length;
export const isFull = (d?: DeenDay) => prayedCount(d) === 5;
export const isButterfly = (d?: DeenDay) => isFull(d) && !!d?.quran;

/** Days in a row (ending today, or yesterday if today isn't done yet) that pass the test. */
export function streak(days: Record<string, DeenDay>, today: string, test: (d?: DeenDay) => boolean): number {
  const back = (k: string, n: number) => {
    const d = new Date(k + "T00:00:00");
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  let start = test(days[today]) ? 0 : 1;
  let n = 0;
  while (test(days[back(today, start + n)])) n++;
  return n;
}
