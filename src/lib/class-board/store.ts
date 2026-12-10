"use client";

import * as React from "react";
import { collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { newId } from "@/lib/notes/vault-types";

export type PostKind = "announcement" | "notes" | "deadline";
export interface PostLink {
  label: string;
  url: string;
}
export interface ClassPost {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  subjectId?: string;
  links: PostLink[];
  due?: string; // yyyy-mm-dd
  pinned: boolean;
  authorUid: string;
  authorEmail: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}
export interface BoardConfig {
  ownerUid: string;
  ownerEmail: string;
  posters: string[]; // lower-case emails allowed to post
  name: string;
}

/** Live posts (newest first). null while loading. */
export function useClassPosts(): { posts: ClassPost[] | null; error: string } {
  const [posts, setPosts] = React.useState<ClassPost[] | null>(null);
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    if (!db) {
      setPosts([]);
      setError("The board isn't connected to the database here.");
      return;
    }
    const q = query(collection(db, "classPosts"), orderBy("createdAt", "desc"), limit(300));
    return onSnapshot(
      q,
      (snap) => setPosts(snap.docs.map((d) => ({ ...(d.data() as Omit<ClassPost, "id">), id: d.id }))),
      (e) => {
        setPosts([]);
        setError(/permission/i.test(e.message) ? "The board's database rules aren't switched on yet." : e.message);
      }
    );
  }, []);
  return { posts, error };
}

/** The board settings (owner and who may post). undefined = loading, null = not set up yet. */
export function useBoardConfig(): BoardConfig | null | undefined {
  const [cfg, setCfg] = React.useState<BoardConfig | null | undefined>(undefined);
  React.useEffect(() => {
    if (!db) return setCfg(null);
    return onSnapshot(
      doc(db, "classBoard", "config"),
      (s) => setCfg(s.exists() ? (s.data() as BoardConfig) : null),
      () => setCfg(null)
    );
  }, []);
  return cfg;
}

export async function claimBoard(uid: string, email: string, name: string) {
  if (!db) throw new Error("No database");
  const ref = doc(db, "classBoard", "config");
  const cur = await getDoc(ref);
  if (cur.exists()) throw new Error("This board already has an owner.");
  await setDoc(ref, { ownerUid: uid, ownerEmail: email.toLowerCase(), posters: [], name } satisfies BoardConfig);
}

export async function setPosters(posters: string[]) {
  if (!db) return;
  await updateDoc(doc(db, "classBoard", "config"), { posters: Array.from(new Set(posters.map((p) => p.trim().toLowerCase()).filter(Boolean))) });
}
export async function renameBoard(name: string) {
  if (!db) return;
  await updateDoc(doc(db, "classBoard", "config"), { name: name.trim().slice(0, 80) });
}

export async function savePost(p: Omit<ClassPost, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: string }) {
  if (!db) throw new Error("No database");
  const now = new Date().toISOString();
  const id = p.id ?? newId("post");
  const data: Record<string, unknown> = {
    kind: p.kind,
    title: p.title.trim().slice(0, 160),
    body: p.body.slice(0, 6000),
    links: p.links.filter((l) => /^https?:\/\//i.test(l.url)).slice(0, 12),
    pinned: p.pinned,
    authorUid: p.authorUid,
    authorEmail: p.authorEmail,
    authorName: p.authorName,
    createdAt: p.createdAt ?? now,
    updatedAt: now,
  };
  if (p.subjectId) data.subjectId = p.subjectId;
  if (p.due) data.due = p.due;
  await setDoc(doc(db, "classPosts", id), data);
  return id;
}

export async function removePost(id: string) {
  if (!db) return;
  await deleteDoc(doc(db, "classPosts", id));
}

/** Links found in pasted text (WhatsApp messages, Drive links …). */
export function findLinks(text: string): PostLink[] {
  const out: PostLink[] = [];
  for (const m of text.matchAll(/https?:\/\/[^\s<>()"']+/gi)) {
    const url = m[0].replace(/[.,;:!?]+$/, "");
    if (out.some((l) => l.url === url)) continue;
    let label = "Link";
    try {
      const h = new URL(url).hostname.replace(/^www\./, "");
      label = /drive\.google|docs\.google/.test(h) ? "Google Drive" : /youtu/.test(h) ? "YouTube" : /classroom\.google/.test(h) ? "Classroom" : h;
    } catch {}
    out.push({ label, url });
  }
  return out;
}
