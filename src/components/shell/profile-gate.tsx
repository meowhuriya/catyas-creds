"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IdCard, User } from "lucide-react";
import { useDataStore } from "@/lib/repository";
import { Profile, cleanHallTicket, hallTicketProblem, useProfile } from "@/lib/profile/store";
import { FlowerMark } from "@/components/brand/flower-mark";
import { cn } from "@/lib/utils";

/** Name + hall ticket form, used on first sign-in and in Settings. */
export function ProfileForm({ initial, onSaved, submitLabel = "Save" }: { initial?: Partial<Profile>; onSaved?: () => void; submitLabel?: string }) {
  const { save } = useProfile();
  const [name, setName] = React.useState(initial?.name ?? "");
  const [ticket, setTicket] = React.useState(initial?.hallTicket ?? "");
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (initial?.name !== undefined) setName(initial.name);
    if (initial?.hallTicket !== undefined) setTicket(initial.hallTicket);
  }, [initial?.name, initial?.hallTicket]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setErr("Please enter your name.");
    const p = hallTicketProblem(ticket);
    if (p) return setErr(p);
    setBusy(true);
    setErr("");
    try {
      await save({ name, hallTicket: ticket });
      onSaved?.();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 text-left">
      <label className="block space-y-1">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><User className="h-3.5 w-3.5" /> Your name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sayeeda Huriya Fatima" autoComplete="name" maxLength={60}
          className="w-full rounded-xl border border-app-border bg-app-surface px-3 py-2.5 text-sm text-app-ink outline-none focus:border-app-accent" />
      </label>
      <label className="block space-y-1">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-app-ink"><IdCard className="h-3.5 w-3.5" /> Hall ticket number</span>
        <input value={ticket} onChange={(e) => setTicket(cleanHallTicket(e.target.value))} placeholder="e.g. 26L51A0588" autoCapitalize="characters" spellCheck={false} maxLength={10}
          className="w-full rounded-xl border border-app-border bg-app-surface px-3 py-2.5 font-mono text-sm tracking-[0.12em] text-app-ink outline-none focus:border-app-accent" />
        <span className="block text-[11px] text-app-ink-muted">The 10-character number on your JNTUH hall ticket / ID card.</span>
      </label>
      {err && <p className="text-xs text-red-500">{err}</p>}
      <button type="submit" disabled={busy} className={cn("w-full rounded-full bg-app-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60")}>
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

/** After signing in, a student without a name + hall ticket is asked for them once. */
export function ProfileGate() {
  const { firebaseUser } = useDataStore();
  const { profile, loading } = useProfile();
  if (!firebaseUser || loading) return null;
  if (profile?.name && profile?.hallTicket) return null;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-app-border bg-app-surface p-6 shadow-2xl">
        <div className="space-y-2 text-center">
          <FlowerMark size={56} className="mx-auto" />
          <h2 className="font-display text-xl font-semibold text-app-ink">Welcome to Valeria&apos;s Creds</h2>
          <p className="text-sm text-app-ink-muted">Tell us who you are. Only you can see this.</p>
        </div>
        <ProfileForm initial={{ name: profile?.name || firebaseUser.displayName || "", hallTicket: profile?.hallTicket || "" }} submitLabel="Continue" />
        <p className="text-center text-[11px] text-app-ink-muted">Signed in as {firebaseUser.email}</p>
      </div>
    </div>,
    document.body
  );
}
