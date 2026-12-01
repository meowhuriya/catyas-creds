"use client";

import * as React from "react";
import { Download, Upload } from "lucide-react";
import { writeKey } from "@/lib/notes/study";

const PREFIXES = ["vc_", "valeria_"];
const isMine = (k: string) => PREFIXES.some((p) => k.startsWith(p)) && !/sound|_view$|missed_seen/.test(k);

/**
 * Backup of everything you study with: Q-bank questions and ratings, exams, plans and to-dos, ranks,
 * assignments, mocks. One JSON file; restoring replaces those parts on this device (cloud sync then picks them up).
 */
export function StudyBackup() {
  const [msg, setMsg] = React.useState("");
  const ref = React.useRef<HTMLInputElement>(null);

  const exportIt = () => {
    const keys: Record<string, string | null> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!isMine(k)) continue;
      keys[k] = localStorage.getItem(k); // stored exactly as the app keeps it
    }
    const blob = new Blob([JSON.stringify({ app: "valerias-creds", version: 1, exportedAt: new Date().toISOString(), keys }, null, 1)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `valerias-creds-study-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg(`Saved ${Object.keys(keys).length} parts of your study data.`);
  };

  const importIt = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.app !== "valerias-creds" || typeof data.keys !== "object") throw new Error("This isn't a Valeria's Creds study backup.");
      const ks = Object.keys(data.keys).filter(isMine);
      if (!window.confirm(`Restore ${ks.length} parts from ${new Date(data.exportedAt).toLocaleString()}? This replaces the same data on this device.`)) return;
      for (const k of ks) {
        const raw = data.keys[k];
        if (typeof raw !== "string") writeKey(k, raw);
        else {
          // JSON values go through the app (so cloud sync sees the change); plain text is put back as is
          try { writeKey(k, JSON.parse(raw)); } catch { localStorage.setItem(k, raw); }
        }
      }
      setMsg("Restored. Reloading…");
      setTimeout(() => window.location.reload(), 800);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  };

  return (
    <div className="vc-tile space-y-3 p-5 text-sm">
      <div>
        <h2 className="font-display text-lg text-app-ink">Study data backup</h2>
        <p className="text-xs text-app-ink-muted">Your questions and ratings, exams, plans, to-dos, ranks, assignments and mock scores in one file. Do this before exams, just in case.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={exportIt} className="inline-flex items-center gap-1.5 rounded-full bg-app-accent px-4 py-2 text-xs font-semibold text-white"><Download className="h-3.5 w-3.5" /> Download backup</button>
        <button onClick={() => ref.current?.click()} className="inline-flex items-center gap-1.5 rounded-full border border-app-border px-4 py-2 text-xs font-medium text-app-ink"><Upload className="h-3.5 w-3.5" /> Restore from file</button>
        <input ref={ref} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { importIt(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {msg && <p className="text-xs text-app-ink-muted">{msg}</p>}
    </div>
  );
}
