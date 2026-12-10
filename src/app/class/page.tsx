"use client";

import { useDisplayName } from "@/lib/profile/store";
import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft, BellRing, CalendarClock, Check, ClipboardPaste, Copy, ExternalLink, FileText, Link2, LogIn, Megaphone, Pencil, Pin, PinOff, Plus, Search, Send, Share2, ShieldCheck, Trash2, UserPlus, Wand2, X,
} from "lucide-react";
import { useDataStore } from "@/lib/repository";
import { BoardConfig, ClassPost, PostKind, PostLink, claimBoard, findLinks, removePost, renameBoard, savePost, setPosters, useBoardConfig, useClassPosts } from "@/lib/class-board/store";
import { findDate, findSubject } from "@/lib/assignments/capture";
import { SUBJECTS, getSubject, subjectColor } from "@/lib/notes/curriculum";
import { cn } from "@/lib/utils";
import { OwnershipFooter } from "@/components/brand/ownership";
import { FlowerMark } from "@/components/brand/flower-mark";

const KINDS: { id: PostKind; label: string; plural: string; icon: React.ElementType; color: string }[] = [
  { id: "announcement", label: "Announcement", plural: "Announcements", icon: Megaphone, color: "#A78BFA" },
  { id: "notes", label: "Notes", plural: "Notes", icon: FileText, color: "#34D399" },
  { id: "deadline", label: "Deadline", plural: "Deadlines", icon: CalendarClock, color: "#F59E0B" },
];
const kindOf = (k: PostKind) => KINDS.find((x) => x.id === k)!;
const SEEN_KEY = "vc_class_seen";
const todayStr = () => new Date().toISOString().slice(0, 10);

function rel(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
function dueText(d: string) {
  const days = Math.round((new Date(d + "T00:00:00").getTime() - new Date(todayStr() + "T00:00:00").getTime()) / 86400000);
  const date = new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return days < 0 ? `was due ${date}` : days === 0 ? "due today" : days === 1 ? "due tomorrow" : `due ${date} · ${days} days`;
}

/** Text with clickable links and kept line breaks. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>()"']+)/gi);
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-app-ink/90">
      {parts.map((p, i) =>
        /^https?:\/\//i.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="text-[var(--color-accent)] underline underline-offset-2">{p.length > 48 ? p.slice(0, 45) + "…" : p}</a>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        )
      )}
    </p>
  );
}

export default function ClassBoardPage() {
  const { firebaseUser, signInWithGoogle } = useDataStore();
  const myName = useDisplayName("");
  const { posts, error } = useClassPosts();
  const cfg = useBoardConfig();
  const email = firebaseUser?.email?.toLowerCase() ?? "";
  const isOwner = !!firebaseUser && !!cfg && cfg.ownerUid === firebaseUser.uid;
  const canPost = !!firebaseUser && !!cfg && (isOwner || cfg.posters.includes(email));

  const [kind, setKind] = React.useState<PostKind | "all">("all");
  const [subject, setSubject] = React.useState("");
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<ClassPost | "new" | null>(null);
  const [seenAt, setSeenAt] = React.useState<string>("");
  const [flash, setFlash] = React.useState("");

  React.useEffect(() => {
    let prev = "";
    try {
      prev = localStorage.getItem(SEEN_KEY) ?? "";
    } catch {}
    setSeenAt(prev);
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(SEEN_KEY, new Date().toISOString());
      } catch {}
    }, 4000);
    return () => window.clearTimeout(t);
  }, []);
  // jump to a shared post (#post-id)
  React.useEffect(() => {
    if (!posts?.length) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setFlash(id);
      window.setTimeout(() => setFlash(""), 2500);
    }
  }, [posts?.length]);

  const list = posts ?? [];
  const filtered = list
    .filter((p) => kind === "all" || p.kind === kind)
    .filter((p) => !subject || p.subjectId === subject)
    .filter((p) => !q.trim() || `${p.title} ${p.body} ${getSubject(p.subjectId ?? "")?.title ?? ""} ${getSubject(p.subjectId ?? "")?.code ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  const upcoming = list.filter((p) => p.kind === "deadline" && p.due && p.due >= todayStr()).sort((a, b) => a.due!.localeCompare(b.due!));
  const subjectsUsed = Array.from(new Set(list.map((p) => p.subjectId).filter(Boolean))) as string[];
  const newCount = seenAt ? list.filter((p) => p.createdAt > seenAt && p.authorUid !== firebaseUser?.uid).length : 0;

  return (
    <div className="min-h-screen bg-app-bg">
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        {/* header */}
        <header className="relative overflow-hidden rounded-3xl px-5 py-6 text-white sm:px-7" style={{ background: "radial-gradient(ellipse at 12% 0%, #5A1A36 0%, #22161C 46%, #121013 100%)" }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#F7B3C8]"><FlowerMark variant="bloom" size={22} /> Shadan Women&apos;s College · Notes &amp; announcements</p>
              <h1 className="mt-1 font-display text-[30px] font-semibold leading-tight sm:text-[36px]">{cfg?.name || "CSE-B Class Board"}</h1>
              <p className="mt-1 text-sm text-white/70">
                {list.length} post{list.length === 1 ? "" : "s"}
                {newCount > 0 && <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold text-white">{newCount} new since your last visit</span>}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {firebaseUser ? (
                <Link href="/" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"><ArrowLeft className="h-3.5 w-3.5" /> My app</Link>
              ) : (
                <button onClick={() => signInWithGoogle().catch(() => {})} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20" title="Only people allowed to post need to sign in"><LogIn className="h-3.5 w-3.5" /> Sign in to post</button>
              )}
              {canPost && (
                <button onClick={() => setEditing("new")} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#8C1D4A] hover:bg-white/90"><Plus className="h-3.5 w-3.5" /> New post</button>
              )}
            </div>
          </div>
          {upcoming.length > 0 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {upcoming.slice(0, 6).map((p) => (
                <a key={p.id} href={`#${p.id}`} className="shrink-0 rounded-2xl bg-white/10 px-3 py-2 text-xs hover:bg-white/15">
                  <span className="flex items-center gap-1 font-semibold text-amber-200"><BellRing className="h-3 w-3" /> {dueText(p.due!)}</span>
                  <span className="mt-0.5 block max-w-[200px] truncate text-white/85">{getSubject(p.subjectId ?? "")?.code ? `${getSubject(p.subjectId!)!.code} · ` : ""}{p.title}</span>
                </a>
              ))}
            </div>
          )}
        </header>

        {/* set up / owner panel */}
        {firebaseUser && cfg === null && <ClaimCard uid={firebaseUser.uid} email={email} />}
        {isOwner && cfg && <OwnerPanel cfg={cfg} />}
        {firebaseUser && cfg && !canPost && (
          <p className="rounded-2xl bg-[var(--ctl-fill)] px-4 py-3 text-xs text-app-ink-muted">You&apos;re signed in as {email}. Only people the board owner added can post; you can read everything.</p>
        )}

        {editing && canPost && firebaseUser && (
          <Composer
            key={editing === "new" ? "new" : editing.id}
            post={editing === "new" ? undefined : editing}
            author={{ uid: firebaseUser.uid, email, name: myName || email.split("@")[0] }}
            onDone={() => setEditing(null)}
          />
        )}

        {/* filters */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-full border border-app-border bg-app-surface p-1 text-xs">
              {[{ id: "all" as const, plural: "All" }, ...KINDS].map((k) => (
                <button key={k.id} onClick={() => setKind(k.id)} className={cn("rounded-full px-3 py-1 font-semibold transition-colors", kind === k.id ? "bg-app-accent text-white" : "text-app-ink-muted hover:text-app-ink")}>
                  {k.plural} <span className="opacity-70">{k.id === "all" ? list.length : list.filter((p) => p.kind === k.id).length}</span>
                </button>
              ))}
            </div>
            <label className="flex min-w-[180px] flex-1 items-center gap-2 rounded-full border border-app-border bg-app-surface px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-app-ink-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, subjects, deadlines…" className="w-full bg-transparent text-sm text-app-ink outline-none placeholder:text-app-ink-muted/70" />
            </label>
          </div>
          {subjectsUsed.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setSubject("")} className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", !subject ? "bg-app-ink text-app-surface" : "bg-[var(--ctl-fill)] text-app-ink-muted")}>All subjects</button>
              {subjectsUsed.map((id) => {
                const s = getSubject(id);
                return (
                  <button key={id} onClick={() => setSubject(subject === id ? "" : id)} title={s?.title} className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", subject === id ? "text-white" : "bg-[var(--ctl-fill)] text-app-ink-muted")} style={subject === id && s ? { background: subjectColor(s) } : undefined}>
                    {s?.code ?? id}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* posts */}
        {posts === null ? (
          <p className="py-10 text-center text-sm text-app-ink-muted">Loading the board…</p>
        ) : error ? (
          <p className="rounded-2xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">{error}</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-app-border py-12 text-center">
            <p className="font-semibold text-app-ink">{list.length ? "Nothing matches that filter." : "No posts yet."}</p>
            <p className="mt-1 text-sm text-app-ink-muted">{list.length ? "Try another subject or clear the search." : canPost ? "Paste the first WhatsApp message with New post." : "Check back soon."}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((p) => (
              <PostCard key={p.id} p={p} isNew={!!seenAt && p.createdAt > seenAt && p.authorUid !== firebaseUser?.uid} flash={flash === p.id}
                canEdit={canPost && (isOwner || p.authorUid === firebaseUser?.uid)} onEdit={() => { setEditing(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            ))}
          </div>
        )}

        <p className="text-center text-[11px] text-app-ink-muted">Anyone with this link can read; only approved classmates can post.</p>
        <OwnershipFooter />
      </div>
    </div>
  );
}

/* ---------------- one post ---------------- */
function PostCard({ p, isNew, flash, canEdit, onEdit }: { p: ClassPost; isNew: boolean; flash: boolean; canEdit: boolean; onEdit: () => void }) {
  const k = kindOf(p.kind);
  const s = p.subjectId ? getSubject(p.subjectId) : undefined;
  const [copied, setCopied] = React.useState(false);
  const url = typeof window !== "undefined" ? `${window.location.origin}/class#${p.id}` : "";
  const shareText = `${k.label}${s ? ` · ${s.code}` : ""}: ${p.title}${p.due ? ` (${dueText(p.due)})` : ""}\n${url}`;
  const share = async () => {
    try {
      if (navigator.share) return void (await navigator.share({ title: p.title, text: shareText }));
    } catch {
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  const overdue = p.kind === "deadline" && p.due && p.due < todayStr();
  return (
    <article id={p.id} className={cn("vc-tile scroll-mt-6 overflow-hidden p-0 transition-shadow", flash && "ring-2 ring-app-accent", overdue && "opacity-70")} style={{ boxShadow: `inset 3px 0 0 ${k.color}` }}>
      <div className="space-y-2.5 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5" style={{ background: `${k.color}22`, color: k.color }}><k.icon className="h-3 w-3" />{k.label}</span>
          {s && <span className="rounded-full px-2 py-0.5 text-white" style={{ background: subjectColor(s) }} title={s.title}>{s.code}</span>}
          {p.pinned && <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ctl-fill)] px-2 py-0.5 text-app-ink-muted"><Pin className="h-3 w-3" />Pinned</span>}
          {isNew && <span className="rounded-full bg-app-accent px-2 py-0.5 text-white">New</span>}
          {p.due && <span className={cn("rounded-full px-2 py-0.5", overdue ? "bg-[var(--ctl-fill)] text-app-ink-muted" : "bg-amber-500/15 text-amber-700 dark:text-amber-300")}>{dueText(p.due)}</span>}
          <span className="ml-auto font-normal text-app-ink-muted">{p.authorName} · {rel(p.createdAt)}{p.updatedAt !== p.createdAt ? " · edited" : ""}</span>
        </div>
        <h2 className="text-[17px] font-semibold leading-snug text-app-ink">{p.title}</h2>
        {p.body.trim() && <Rich text={p.body} />}
        {p.links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {p.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-app-border bg-app-surface px-3 py-1.5 text-xs font-semibold text-app-ink hover:border-app-accent">
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-app-ink-muted" /><span className="truncate">{l.label}</span>
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t border-app-border px-3 py-1.5 text-xs">
        <button onClick={share} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-app-ink-muted hover:bg-[var(--ctl-fill)] hover:text-app-ink"><Share2 className="h-3.5 w-3.5" />Share</button>
        <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-app-ink-muted hover:bg-[var(--ctl-fill)] hover:text-app-ink">{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? "Copied" : "Copy link"}</button>
        {canEdit && (
          <span className="ml-auto flex items-center gap-1">
            <button onClick={() => savePost({ ...p, pinned: !p.pinned }).catch(() => {})} title={p.pinned ? "Unpin" : "Pin to top"} className="rounded-full p-1.5 text-app-ink-muted hover:bg-[var(--ctl-fill)] hover:text-app-ink">{p.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}</button>
            <button onClick={onEdit} title="Edit" className="rounded-full p-1.5 text-app-ink-muted hover:bg-[var(--ctl-fill)] hover:text-app-ink"><Pencil className="h-3.5 w-3.5" /></button>
            <button onClick={() => window.confirm(`Delete "${p.title}" for everyone?`) && removePost(p.id)} title="Delete" className="rounded-full p-1.5 text-app-ink-muted hover:bg-red-500/10 hover:text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>
          </span>
        )}
      </div>
    </article>
  );
}

/* ---------------- writing a post ---------------- */
const BOARD_SUBJECTS = SUBJECTS.filter((s) => s.year === 1 || s.year === 2);

function Composer({ post, author, onDone }: { post?: ClassPost; author: { uid: string; email: string; name: string }; onDone: () => void }) {
  const [kind, setKind] = React.useState<PostKind>(post?.kind ?? "announcement");
  const [title, setTitle] = React.useState(post?.title ?? "");
  const [body, setBody] = React.useState(post?.body ?? "");
  const [subjectId, setSubjectId] = React.useState(post?.subjectId ?? "");
  const [due, setDue] = React.useState(post?.due ?? "");
  const [pinned, setPinned] = React.useState(post?.pinned ?? false);
  const [links, setLinks] = React.useState<PostLink[]>(post?.links ?? []);
  const [paste, setPaste] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [newUrl, setNewUrl] = React.useState("");
  const [newLabel, setNewLabel] = React.useState("");

  /** Turns a pasted WhatsApp message into a post. */
  const smartFill = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const date = findDate(t);
    const subj = findSubject(t);
    const found = findLinks(t);
    const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
    const first = (lines.find((l) => !/^https?:\/\//i.test(l)) ?? lines[0] ?? "").replace(/^(hi|hello|dear)[^,:]*[,:]\s*/i, "").replace(/https?:\/\/\S+/g, "").trim();
    const k: PostKind = date && /submit|due|deadline|last date|assignment|record|before/i.test(t) ? "deadline" : found.length || /notes?|pdf|ppt|slides|material|q-?bank|question bank/i.test(t) ? "notes" : "announcement";
    setKind(k);
    setTitle(first.slice(0, 120) || "Update");
    setBody(lines.length > 1 ? t : "");
    if (subj) setSubjectId(subj.id);
    if (date) setDue(date.date);
    if (found.length) setLinks((l) => [...l, ...found.filter((f) => !l.some((x) => x.url === f.url))]);
    setPaste("");
  };

  const addLink = () => {
    const url = newUrl.trim();
    if (!/^https?:\/\//i.test(url)) return setErr("Links must start with https://");
    setLinks((l) => [...l, { url, label: newLabel.trim() || findLinks(url)[0]?.label || "Link" }]);
    setNewUrl("");
    setNewLabel("");
    setErr("");
  };

  const submit = async () => {
    if (!title.trim()) return setErr("Give it a title.");
    setBusy(true);
    setErr("");
    try {
      await savePost({
        id: post?.id,
        createdAt: post?.createdAt,
        kind,
        title,
        body,
        subjectId: subjectId || undefined,
        due: kind === "deadline" || due ? due || undefined : undefined,
        links,
        pinned,
        authorUid: post?.authorUid ?? author.uid,
        authorEmail: post?.authorEmail ?? author.email,
        authorName: post?.authorName ?? author.name,
      });
      onDone();
    } catch (e) {
      setErr(e instanceof Error && /permission/i.test(e.message) ? "You're not allowed to post here (or the board's rules aren't switched on yet)." : e instanceof Error ? e.message : "Couldn't post");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="vc-tile space-y-3 p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-app-ink">{post ? "Edit post" : "New post"}</h3>
        <button onClick={onDone} aria-label="Close" className="rounded-full p-1 text-app-ink-muted hover:text-app-ink"><X className="h-4 w-4" /></button>
      </div>

      {!post && (
        <div className="rounded-2xl bg-[var(--ctl-fill)] p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-app-ink"><ClipboardPaste className="h-3.5 w-3.5" /> Paste a WhatsApp message and I&apos;ll fill this in</p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={3} placeholder="e.g. PPS assignment 2 to be submitted by Monday. Notes: https://drive.google.com/…"
            className="w-full resize-y rounded-xl border border-app-border bg-app-surface px-3 py-2 text-sm text-app-ink placeholder:text-app-ink-muted/70" />
          <button onClick={() => smartFill(paste)} disabled={!paste.trim()} className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-app-accent px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"><Wand2 className="h-3.5 w-3.5" /> Fill it in</button>
        </div>
      )}

      <div className="flex flex-wrap gap-1 rounded-full border border-app-border p-1 text-xs sm:w-fit">
        {KINDS.map((k) => (
          <button key={k.id} onClick={() => setKind(k.id)} className={cn("inline-flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-1 font-semibold", kind === k.id ? "text-white" : "text-app-ink-muted")} style={kind === k.id ? { background: k.color } : undefined}>
            <k.icon className="h-3.5 w-3.5" />{k.label}
          </button>
        ))}
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" maxLength={160} className="w-full rounded-xl border border-app-border bg-app-surface px-3 py-2 text-sm font-semibold text-app-ink" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} placeholder="Details (optional). Links in here become clickable." maxLength={6000} className="w-full resize-y rounded-xl border border-app-border bg-app-surface px-3 py-2 text-sm text-app-ink" />
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="rounded-xl border border-app-border bg-app-surface px-3 py-2 text-sm text-app-ink">
          <option value="">General (no subject)</option>
          {BOARD_SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.title}</option>)}
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-app-border bg-app-surface px-3 py-2 text-xs text-app-ink-muted">
          {kind === "deadline" ? "Due" : "Date"}
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="bg-transparent text-sm text-app-ink" />
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-app-border bg-app-surface px-3 py-2 text-xs text-app-ink">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Pin to top
        </label>
      </div>

      <div className="space-y-1.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><Link2 className="h-3.5 w-3.5" /> Files &amp; links <span className="font-normal text-app-ink-muted">(upload PDFs to Google Drive, set &ldquo;Anyone with the link&rdquo;, paste the link)</span></p>
        {links.map((l, i) => (
          <div key={l.url + i} className="flex items-center gap-2 rounded-xl bg-[var(--ctl-fill)] px-3 py-1.5 text-xs">
            <input value={l.label} onChange={(e) => setLinks((ls) => ls.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className="w-32 rounded-md bg-app-surface px-2 py-1 font-semibold text-app-ink" />
            <span className="min-w-0 flex-1 truncate text-app-ink-muted">{l.url}</span>
            <button onClick={() => setLinks((ls) => ls.filter((_, j) => j !== i))} aria-label="Remove link" className="text-app-ink-muted hover:text-red-500"><X className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Name (e.g. Unit 2 notes)" className="w-40 rounded-xl border border-app-border bg-app-surface px-3 py-1.5 text-xs text-app-ink" />
          <input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())} placeholder="https://drive.google.com/…" className="min-w-[180px] flex-1 rounded-xl border border-app-border bg-app-surface px-3 py-1.5 text-xs text-app-ink" />
          <button onClick={addLink} className="rounded-xl border border-app-border px-3 py-1.5 text-xs font-semibold text-app-ink hover:border-app-accent">Add link</button>
        </div>
      </div>

      {err && <p className="text-xs text-red-500">{err}</p>}
      <div className="flex justify-end gap-2">
        <button onClick={onDone} className="rounded-full px-4 py-2 text-sm text-app-ink-muted hover:text-app-ink">Cancel</button>
        <button onClick={submit} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-app-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Send className="h-4 w-4" />{busy ? "Posting…" : post ? "Save" : "Post"}</button>
      </div>
    </section>
  );
}

/* ---------------- owner tools ---------------- */
function ClaimCard({ uid, email }: { uid: string; email: string }) {
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  return (
    <section className="vc-tile flex flex-wrap items-center gap-3 p-4">
      <ShieldCheck className="h-5 w-5 text-app-accent" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-app-ink">This board has no owner yet</p>
        <p className="text-xs text-app-ink-muted">Claim it with {email}. Only the owner decides who can post, and ownership can&apos;t be taken over later.</p>
        {err && <p className="mt-1 text-xs text-red-500">{err}</p>}
      </div>
      <button disabled={busy} onClick={async () => { setBusy(true); try { await claimBoard(uid, email, "CSE-B Class Board"); } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't claim"); } setBusy(false); }}
        className="rounded-full bg-app-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Make me the owner</button>
    </section>
  );
}

function OwnerPanel({ cfg }: { cfg: BoardConfig }) {
  const [open, setOpen] = React.useState(false);
  const [add, setAdd] = React.useState("");
  const [name, setName] = React.useState(cfg.name);
  const [err, setErr] = React.useState("");
  const addPoster = async () => {
    const e = add.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr("That doesn't look like an email.");
    setErr("");
    await setPosters([...cfg.posters, e]).catch((x) => setErr(x.message));
    setAdd("");
  };
  return (
    <section className="vc-tile p-4">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 text-left">
        <ShieldCheck className="h-4 w-4 text-app-accent" />
        <span className="flex-1 text-sm font-semibold text-app-ink">You own this board · {cfg.posters.length} other poster{cfg.posters.length === 1 ? "" : "s"}</span>
        <span className="text-xs text-[var(--color-accent)]">{open ? "Close" : "Manage"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} className="min-w-[200px] flex-1 rounded-xl border border-app-border bg-app-surface px-3 py-1.5 text-sm text-app-ink" />
            <button onClick={() => renameBoard(name)} className="rounded-xl border border-app-border px-3 py-1.5 text-xs font-semibold text-app-ink">Rename board</button>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-app-ink">Who can post (their Google account email)</p>
            <div className="flex flex-wrap gap-1.5">
              {cfg.posters.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-full bg-[var(--ctl-fill)] py-1 pl-3 pr-1.5 text-xs text-app-ink">
                  {p}
                  <button onClick={() => setPosters(cfg.posters.filter((x) => x !== p))} aria-label={`Remove ${p}`} className="rounded-full p-0.5 text-app-ink-muted hover:text-red-500"><X className="h-3 w-3" /></button>
                </span>
              ))}
              {!cfg.posters.length && <span className="text-xs text-app-ink-muted">Only you, for now.</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <input value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addPoster()} placeholder="classmate@gmail.com" className="min-w-[200px] flex-1 rounded-xl border border-app-border bg-app-surface px-3 py-1.5 text-sm text-app-ink" />
              <button onClick={addPoster} className="inline-flex items-center gap-1.5 rounded-xl bg-app-accent px-3 py-1.5 text-xs font-semibold text-white"><UserPlus className="h-3.5 w-3.5" /> Allow to post</button>
            </div>
            {err && <p className="mt-1 text-xs text-red-500">{err}</p>}
            <p className="mt-2 text-[11px] text-app-ink-muted">This list is checked by the database itself, so nobody else can post even if they edit the website.</p>
          </div>
        </div>
      )}
    </section>
  );
}
