"use client";

import * as React from "react";
import { useDataStore } from "@/lib/repository";
import { aiFetch } from "@/lib/ai/client";
import { aiExtractQuestions } from "@/lib/ai/extract";
import { collectMaterial } from "@/lib/notes/material";
import { useNoteTopics } from "@/lib/notes/study";
import { chunkText, parseQuestions, reflowLines } from "@/lib/notes/parse-questions";
import { VaultNote } from "@/lib/notes/vault-types";

type Item = { text: string; chapter?: string; marks?: number };

/**
 * Reads a note's files and adds the questions (or topics) it finds.
 * Questions: the on-device reader first (instant, free). The AI reads it when you ask ("Read with AI"),
 * or by itself when the on-device reader finds nothing (a scan, photos, an odd layout).
 */
export function useImportQuestions(subjectTitle?: string) {
  const { firebaseUser } = useDataStore();
  const nt = useNoteTopics();
  const [busy, setBusy] = React.useState<{ noteId: string; kind: "topics" | "questions" } | null>(null);
  const [msg, setMsg] = React.useState<{ noteId: string; lines: string[] } | null>(null);
  const [progress, setProgress] = React.useState("");

  const run = async (note: VaultNote, kind: "topics" | "questions", opts: { ai?: boolean; replace?: boolean } = {}) => {
    setBusy({ noteId: note.id, kind });
    setMsg(null);
    setProgress("Reading your files");
    const problems: string[] = [];
    let items: Item[] = [];
    let how = "";
    try {
      const m = await collectMaterial([note], firebaseUser?.uid ?? null);
      if (kind === "questions") {
        const local = parseQuestions(m.text);
        const lines = local.length ? [] : reflowLines(m.text).filter((l) => l.length > 12 && /\?\s*$/.test(l));
        const onDevice: Item[] = local.length ? local : lines.length >= 3 ? lines.map((text) => ({ text })) : [];
        if (opts.ai || !onDevice.length) {
          const r = await aiExtractQuestions(m, subjectTitle ?? "", setProgress);
          problems.push(...r.problems);
          if (r.items.length) {
            items = r.items;
            how = " (read by AI)";
          }
        }
        if (!items.length && onDevice.length) {
          items = onDevice;
          how = " (read straight from the file)";
        }
      } else {
        // Topics: the AI lists the topics a file covers.
        for (const c of m.text.trim().length > 40 ? chunkText(m.text) : [""]) {
          const res = await aiFetch("/api/ai/practice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "extract", kind, subject: subjectTitle ?? "", text: c, images: c ? [] : m.images.slice(0, 3) }),
          });
          const data = (await res.json().catch(() => ({}))) as { items?: Item[]; error?: string };
          if (!res.ok) problems.push(data.error || `Error ${res.status}`);
          else items.push(...(data.items ?? []));
        }
      }

      const seen = new Set<string>();
      items = items.filter((i) => {
        const k = i.text.trim().toLowerCase();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      if (!items.length) {
        throw new Error(
          problems[0] ||
            (m.images.length || m.links.length
              ? "This file is a scan or photos and the AI couldn't read it. Type or paste the questions instead."
              : "I couldn't spot questions in this file. Paste them in instead, one per line.")
        );
      }

      const have = new Set((opts.replace ? [] : nt.topics[note.id] ?? []).map((i) => i.text.toLowerCase()));
      const fresh = items.filter((t) => !have.has(t.text.trim().toLowerCase()));
      if (opts.replace) nt.clear(note.id);
      nt.add(note.id, items);
      setMsg({
        noteId: note.id,
        lines: [
          fresh.length
            ? `Added ${fresh.length} ${kind === "questions" ? "questions" : "topics"}${how}. Delete any that don't belong.`
            : "Nothing new found. Your list already has these.",
          ...(problems.length ? [`${problems.length} part(s) failed (${problems[0]}). Press Read with AI again to fill the gaps.`] : []),
          ...(how.includes("straight") ? ["Looks wrong? Press Read with AI."] : []),
          ...m.warnings,
        ],
      });
    } catch (e) {
      setMsg({ noteId: note.id, lines: [e instanceof Error ? e.message : "Something went wrong"] });
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  return { run, busy, msg, progress };
}

export function hasImportSource(note: VaultNote) {
  return !!note.body.trim() || note.files.length > 0 || note.mediaIds.length > 0 || note.links.some((l) => l.kind === "drive");
}

/**
 * Reads the questions out of a note's files without storing anything.
 * With ai: true the AI reads it; it is also asked when the on-device reader finds nothing.
 */
export async function extractQuestionTexts(
  note: VaultNote,
  uid: string | null,
  opts: { ai?: boolean; subject?: string; onProgress?: (s: string) => void } = {}
): Promise<{ items: string[]; full: Item[]; hint?: string; byAi?: boolean }> {
  const m = await collectMaterial([note], uid);
  let full: Item[] = parseQuestions(m.text);
  if (!full.length) {
    const lines = reflowLines(m.text).filter((l) => l.length > 12);
    const asked = lines.filter((l) => /\?\s*$/.test(l) || /^(q\s*\d+|\d+)[.)]\s/i.test(l)).map((l) => l.replace(/^(q\s*\d+|\d+)[.)]\s*/i, ""));
    if (asked.length >= 2) full = asked.map((text) => ({ text }));
  }
  let byAi = false;
  let aiProblem = "";
  if (opts.ai || !full.length) {
    try {
      const r = await aiExtractQuestions(m, opts.subject ?? "", opts.onProgress);
      if (r.items.length) {
        full = r.items;
        byAi = true;
      } else aiProblem = r.problems[0] ?? "";
    } catch (e) {
      aiProblem = e instanceof Error ? e.message : "";
    }
  }
  const seen = new Set<string>();
  full = full.filter((t) => {
    const k = t.text.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const hint = full.length
    ? undefined
    : aiProblem || (m.images.length || m.links.length ? "That file is a scan or photos, so I can't read the questions. Type or paste them below." : "I couldn't spot questions in that file. Type or paste them below.");
  return { items: full.map((i) => i.text), full, hint, byAi };
}
