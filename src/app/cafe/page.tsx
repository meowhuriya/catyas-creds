"use client";

import * as React from "react";
import Link from "next/link";
import { Coffee, EyeOff, LogOut, SkipForward } from "lucide-react";
import { useDataStore } from "@/lib/repository";
import { useDisplayName } from "@/lib/profile/store";
import { useMyAvatar } from "@/lib/avatar/store";
import { encodeAvatar } from "@/lib/avatar/config";
import { PixelAvatar } from "@/components/avatar/pixel-avatar";
import { logFocus } from "@/lib/focus/store";
import {
  BREAK_MIN, CafeMe, DRINKS, DrinkId, MAIN_ROOM, Presence, SEATS, addStamp, cleanNick, clearPresence, drinkById, nickProblem, patchCafeMe,
  readCafeMe, useCafeMe, useCafeRoom, writePresence,
} from "@/lib/cafe/store";
import { cn } from "@/lib/utils";
import { Cup, SeatedTable } from "@/components/cafe/cafe-art";

const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export default function CafePage() {
  const { firebaseUser } = useDataStore();
  const uid = firebaseUser?.uid ?? "";
  const me = useCafeMe();
  const { config: avatar } = useMyAvatar();
  const avatarCode = avatar ? encodeAvatar(avatar) : undefined;
  const name = useDisplayName("");
  const { people, ready, error } = useCafeRoom(MAIN_ROOM, !!uid);
  const [now, setNow] = React.useState(() => Date.now());
  const [ordering, setOrdering] = React.useState<number | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const s = me.session;

  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);

  // timer: focus -> stamp + break -> seat freed
  React.useEffect(() => {
    if (!s || now < s.endsAt) return;
    if (s.state === "focus") {
      const d = drinkById(s.drink);
      const full = addStamp(d.minutes);
      logFocus(d.minutes, { pomo: true });
      patchCafeMe({ session: { ...s, state: "break", startedAt: s.endsAt, endsAt: s.endsAt + BREAK_MIN * 60_000 } });
      setToast(full ? `${d.name} finished. That's a full loyalty card! 🎉` : `${d.name} finished. Stamp added, ${BREAK_MIN}-minute break.`);
    } else {
      patchCafeMe({ session: null });
      setToast("Break's over. Order another drink when you're ready.");
    }
  }, [now, s]);

  // keep my seat visible to everyone (every 30 s), or take it away when I leave / go invisible
  const visible = !!uid && !!s && !me.invisible && !!me.nick;
  const sKey = s ? `${s.seat}|${s.state}|${s.endsAt}|${s.drink}|${s.line}` : "";
  React.useEffect(() => {
    if (!uid) return;
    if (!visible || !s) { void clearPresence(uid).catch(() => {}); return; }
    const send = () => writePresence(uid, { nick: me.nick, avatar: avatarCode, room: s.room, seat: s.seat, drink: s.drink, state: s.state, startedAt: s.startedAt, endsAt: s.endsAt, line: s.line }).catch(() => {});
    void send();
    const t = window.setInterval(send, 30_000);
    const gone = () => { void clearPresence(uid).catch(() => {}); };
    window.addEventListener("pagehide", gone);
    return () => { window.clearInterval(t); window.removeEventListener("pagehide", gone); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, visible, sKey, me.nick, avatarCode]);

  const start = (seat: number, drink: DrinkId, line: string) => {
    const d = drinkById(drink), t = Date.now();
    patchCafeMe({ session: { drink, seat, room: MAIN_ROOM, state: "focus", startedAt: t, endsAt: t + d.minutes * 60_000, line: line.trim().slice(0, 40) } });
    setOrdering(null); setToast(null);
  };
  const leave = () => {
    const cur = readCafeMe().session;
    if (cur?.state === "focus") {
      const done = Math.floor((Date.now() - cur.startedAt) / 60000);
      if (done >= 5) { logFocus(done); setToast(`${done} minutes added to your Focus time. No stamp for an unfinished drink.`); }
    }
    patchCafeMe({ session: null });
  };

  if (!uid) return <Shell><div className="cf-card cf-center"><h2>Sign in to come in</h2><p>The Study Cafe shows who is studying right now, so it needs you signed in.</p></div></Shell>;
  if (!me.nick) return <Shell><NickSetup suggestion={name.split(" ")[0] ?? ""} /></Shell>;

  // who sits where (my own seat comes from this device, so it shows instantly)
  const bySeat = new Map<number, Presence>();
  const standing: Presence[] = [];
  const others = people.filter((p) => p.uid !== uid).sort((a, b) => a.startedAt - b.startedAt);
  if (visible && s) bySeat.set(s.seat, { uid, nick: me.nick, avatar: avatarCode, room: s.room, seat: s.seat, drink: s.drink, state: s.state, startedAt: s.startedAt, endsAt: s.endsAt, line: s.line, updatedAt: now });
  for (const p of others) { if (p.seat >= 0 && p.seat < SEATS && !bySeat.has(p.seat)) bySeat.set(p.seat, p); else standing.push(p); }
  const studying = others.filter((p) => p.state === "focus").length + (s?.state === "focus" ? 1 : 0);
  const firstFree = Array.from({ length: SEATS }, (_, i) => i).find((i) => !bySeat.has(i)) ?? 0;

  return (
    <Shell>
      <section className="cf-scene">
        <div className="cf-lamps" aria-hidden><i /><i /><i /></div>
        <div className="cf-sign"><Coffee className="h-5 w-5" /> Study Cafe</div>
        <div className="cf-menu" role="list" aria-label="Menu">
          {DRINKS.map((d) => (
            <button key={d.id} type="button" role="listitem" className="cf-menu-i" disabled={!!s} onClick={() => setOrdering(firstFree)} title={s ? "Finish your drink first" : `Order a ${d.name}`}>
              <Cup drink={d.id} fill={1} size={34} /><span><b>{d.name}</b><small>{d.minutes} min</small></span>
            </button>
          ))}
        </div>
        <p className="cf-count"><b>{studying}</b> studying now{others.length ? ` · ${others.length + (visible ? 1 : 0)} in the cafe` : ""}</p>
      </section>

      {s ? <MySession me={me} now={now} onLeave={leave} /> : (
        <div className="cf-card cf-prompt">
          <div><h2>Pick a free seat to start</h2><p>Tap an empty chair, order a drink, and it becomes your timer. Your seat shows to everyone while you study.</p></div>
          <button type="button" className="cf-btn" onClick={() => setOrdering(firstFree)}>Take a seat</button>
        </div>
      )}
      {toast ? <p className="cf-toast" role="status">{toast}<button type="button" onClick={() => setToast(null)} aria-label="Dismiss">×</button></p> : null}

      <div className="cf-layout">
        <section className="cf-room" aria-label="Tables">
          {error ? <p className="cf-warn">Couldn&apos;t reach the cafe right now. Your timer still works on this device.</p> : null}
          {!ready ? <p className="cf-warn">Opening the doors…</p> : null}
          <div className="cf-tables">
            {Array.from({ length: SEATS / 2 }, (_, t) => (
              <SeatedTable key={t} seats={[[t * 2, bySeat.get(t * 2)], [t * 2 + 1, bySeat.get(t * 2 + 1)]]} now={now} myUid={uid} locked={!!s} onSit={(seat) => setOrdering(seat)} />
            ))}
          </div>
          {standing.length ? <p className="cf-standing">Also here: {standing.map((p) => p.nick).join(", ")}</p> : null}
        </section>

        <aside className="cf-side">
          <LoyaltyCard me={me} />
          <div className="cf-card cf-me">
            <div className="cf-me-top">
              <PixelAvatar config={avatar} crop="face" size={44} className="rounded-full" />
              <span><b>{me.nick}</b><small>{Math.round(me.minutes / 6) / 10} h in the cafe · {me.drinks} drinks</small></span>
            </div>
            <label className="cf-row">
              <span><b><EyeOff className="inline h-3.5 w-3.5 -mt-0.5" /> Sit invisibly</b><small>Study here without showing your seat</small></span>
              <button type="button" role="switch" aria-checked={me.invisible} className={cn("av-switch", me.invisible && "is-on")} onClick={() => patchCafeMe({ invisible: !me.invisible })}><i /></button>
            </label>
            <div className="cf-links">
              <button type="button" onClick={() => patchCafeMe({ nick: "" })}>Change nickname</button>
              <Link href="/avatar">{avatar ? "Edit avatar" : "Make an avatar"}</Link>
            </div>
          </div>
          <p className="cf-fine">Others only see your nickname, avatar, drink, timer and your one line. No chat, no camera.</p>
        </aside>
      </div>

      {ordering !== null && <OrderSheet seat={ordering} onClose={() => setOrdering(null)} onStart={start} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="cf-page mx-auto max-w-6xl">
      <header className="cf-head"><p>Study together, quietly</p><h1>Study Cafe</h1></header>
      {children}
    </div>
  );
}

function MySession({ me, now, onLeave }: { me: CafeMe; now: number; onLeave: () => void }) {
  const s = me.session!;
  const d = drinkById(s.drink);
  const left = s.endsAt - now;
  const total = s.state === "focus" ? d.minutes * 60_000 : BREAK_MIN * 60_000;
  return (
    <div className={cn("cf-card cf-session", s.state === "break" && "is-break")}>
      <Cup drink={s.drink} fill={s.state === "focus" ? left / total : 0} size={72} />
      <div className="cf-session-t">
        <small>{s.state === "focus" ? `${d.name} · seat ${s.seat + 1}` : "Break time"}</small>
        <b>{mmss(left)}</b>
        <span>{s.state === "focus" ? s.line || "Studying" : "Stretch, drink water, look away from the screen."}</span>
        <i className="cf-bar"><em style={{ width: `${Math.max(0, Math.min(100, 100 - (left / total) * 100))}%` }} /></i>
      </div>
      <div className="cf-session-b">
        {s.state === "break"
          ? <button type="button" className="cf-btn ghost" onClick={() => patchCafeMe({ session: null })}><SkipForward className="h-4 w-4" /> End break</button>
          : <button type="button" className="cf-btn ghost" onClick={onLeave}><LogOut className="h-4 w-4" /> Leave seat</button>}
      </div>
    </div>
  );
}

function LoyaltyCard({ me }: { me: CafeMe }) {
  return (
    <div className="cf-card cf-loyal">
      <div className="cf-loyal-h"><b>Loyalty card</b><small>{me.cards ? `${me.cards} full card${me.cards === 1 ? "" : "s"}` : "10 drinks fill a card"}</small></div>
      <div className="cf-stamps">
        {Array.from({ length: 10 }, (_, i) => <span key={i} className={cn("cf-stamp", i < me.stamps && "is-on")}>{i < me.stamps ? <Cup drink={i % 3 === 0 ? "matcha" : i % 3 === 1 ? "latte" : "espresso"} fill={1} size={22} /> : i + 1}</span>)}
      </div>
    </div>
  );
}

function OrderSheet({ seat, onClose, onStart }: { seat: number; onClose: () => void; onStart: (seat: number, drink: DrinkId, line: string) => void }) {
  const [drink, setDrink] = React.useState<DrinkId>("espresso");
  const [line, setLine] = React.useState("");
  React.useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="cf-sheet-bg" onClick={onClose}>
      <form className="cf-sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onStart(seat, drink, line); }}>
        <h2>What are you having?</h2>
        <p>Seat {seat + 1}. Your drink is your timer.</p>
        <div className="cf-drinks">
          {DRINKS.map((d) => (
            <button key={d.id} type="button" className={cn("cf-drink", drink === d.id && "is-on")} onClick={() => setDrink(d.id)} aria-pressed={drink === d.id}>
              <Cup drink={d.id} fill={1} size={48} /><b>{d.name}</b><small>{d.note}</small>
            </button>
          ))}
        </div>
        <label className="cf-field"><span>What are you studying? <small>(optional, everyone sees this)</small></span>
          <input id="cafe-line" value={line} maxLength={40} onChange={(e) => setLine(e.target.value)} placeholder="e.g. DS heaps, Maths Laplace" />
        </label>
        <div className="cf-sheet-b">
          <button type="button" className="cf-btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="cf-btn">Start my {drinkById(drink).name.toLowerCase()}</button>
        </div>
      </form>
    </div>
  );
}

function NickSetup({ suggestion }: { suggestion: string }) {
  const [nick, setNick] = React.useState(cleanNick(suggestion));
  const problem = nickProblem(nick);
  const [tried, setTried] = React.useState(false);
  return (
    <form className="cf-card cf-nick" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!problem) patchCafeMe({ nick: cleanNick(nick).trim() }); }}>
      <Cup drink="latte" fill={1} size={56} />
      <h2>Pick a cafe nickname</h2>
      <p>This is the only name other people see here. Your Google name and email stay hidden.</p>
      <input id="cafe-nick" value={nick} maxLength={16} onChange={(e) => setNick(cleanNick(e.target.value))} placeholder="e.g. matcha girl" autoFocus />
      {tried && problem ? <small className="cf-err">{problem}</small> : <small>2 to 16 letters, numbers or spaces. You can change it later.</small>}
      <button type="submit" className="cf-btn">Walk in</button>
    </form>
  );
}
