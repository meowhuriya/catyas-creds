"use client";

import * as React from "react";
import { Lock, Redo2, RotateCcw, Shuffle, Undo2 } from "lucide-react";
import { PixelAvatar } from "@/components/avatar/pixel-avatar";
import {
  AvatarConfig, BG_COLOURS, BG_PATTERNS, Choice, DEFAULT_AVATAR, EARRINGS, EYE_COLOURS, FRINGES, HAIR_ACCS, HAIR_COLOURS, HAIR_STYLES,
  HATS, HIJAB_COLOURS, HIJAB_PINS, LIP_COLOURS, LOCKS, SKINS, Swatch, TOPS, TOP_COLOURS, encodeAvatar, lockOf, shuffleAvatar, EYE_STYLES, MOUTHS, canTuck,
} from "@/lib/avatar/config";
import { useEarned, useMyAvatar } from "@/lib/avatar/store";
import { TOP_BASE } from "@/lib/avatar/render";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/lib/repository";
import { useBoardConfig } from "@/lib/class-board/store";
import { setGuideAvatar } from "@/lib/guide/store";

type Tab = "face" | "eyes" | "hair" | "hijab" | "hats" | "extras" | "clothes" | "bg";
const TABS: { id: Tab; label: string }[] = [
  { id: "face", label: "Face" }, { id: "eyes", label: "Eyes & lips" }, { id: "hair", label: "Hair" }, { id: "hijab", label: "Hijab" },
  { id: "hats", label: "Hats" }, { id: "extras", label: "Accessories" }, { id: "clothes", label: "Clothes" }, { id: "bg", label: "Background" },
];

export default function AvatarPage() {
  const { config: saved, save } = useMyAvatar();
  const earned = useEarned();
  const [draft, setDraft] = React.useState<AvatarConfig>(saved ?? DEFAULT_AVATAR);
  const [past, setPast] = React.useState<AvatarConfig[]>([]);
  const [future, setFuture] = React.useState<AvatarConfig[]>([]);
  const [tab, setTab] = React.useState<Tab>("face");
  const [note, setNote] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<"idle" | "saving" | "saved">("idle");
  const loaded = React.useRef(false);
  const { firebaseUser } = useDataStore();
  const board = useBoardConfig();
  const isOwner = !!firebaseUser && !!board && board.ownerUid === firebaseUser.uid;
  const [guideState, setGuideState] = React.useState<"idle" | "busy" | "done" | "error">("idle");
  const makeGuide = async () => {
    setGuideState("busy");
    try { await save(draft); await setGuideAvatar(encodeAvatar(draft)); setGuideState("done"); } catch { setGuideState("error"); }
  };

  // the saved avatar arrives after the first render (device storage), so adopt it once
  React.useEffect(() => {
    if (saved && !loaded.current) { loaded.current = true; setDraft(saved); }
  }, [saved]);

  const dirty = encodeAvatar(draft) !== encodeAvatar(saved ?? DEFAULT_AVATAR) || !saved;
  const change = (next: AvatarConfig) => {
    setPast((p) => [...p.slice(-40), draft]); setFuture([]); setDraft(next); setStatus("idle"); setNote(null);
  };
  const set = <K extends keyof AvatarConfig>(k: K, v: AvatarConfig[K]) => change({ ...draft, [k]: v });
  const undo = () => { if (!past.length) return; setFuture((f) => [draft, ...f]); setDraft(past[past.length - 1]); setPast((p) => p.slice(0, -1)); };
  const redo = () => { if (!future.length) return; setPast((p) => [...p, draft]); setDraft(future[0]); setFuture((f) => f.slice(1)); };
  const onSave = async () => { setStatus("saving"); await save(draft); setStatus("saved"); };

  /** Picks a part, or explains how to unlock it. */
  const choose = (field: keyof AvatarConfig, id: string) => {
    const how = lockOf(field, id, earned);
    if (how) { setNote(how); return; }
    if (field === "top") change({ ...draft, top: id, topColor: null });
    else set(field, id as never);
  };

  const tiles = (field: keyof AvatarConfig, list: Choice[], preview: (id: string) => AvatarConfig, crop: "face" | "full" | "body" = "face") => (
    <div className="av-tiles">
      {list.map((c) => {
        const locked = lockOf(field, c.id, earned);
        const on = draft[field] === c.id;
        return (
          <button key={c.id} type="button" className={cn("av-tile", on && "is-on", locked && "is-locked")} onClick={() => choose(field, c.id)} aria-pressed={on} title={locked ?? c.label}>
            <PixelAvatar config={preview(c.id)} crop={crop} className="av-tile-img" />
            <span className="av-tile-l">{c.label}</span>
            {locked ? <span className="av-lock"><Lock className="h-3 w-3" /></span> : null}
          </button>
        );
      })}
    </div>
  );
  const swatches = (list: Swatch[], value: string | null, onPick: (c: string) => void, byId = false) => (
    <div className="av-sw">
      {list.map((s) => {
        const v = byId ? s.id : s.color;
        return <button key={s.id} type="button" className={cn("av-dot", value === v && "is-on")} style={{ background: s.color }} onClick={() => onPick(v)} title={s.label} aria-label={s.label} aria-pressed={value === v} />;
      })}
    </div>
  );
  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, hint?: string) => (
    <label className="av-row">
      <span><b>{label}</b>{hint ? <small>{hint}</small> : null}</span>
      <button type="button" role="switch" aria-checked={value} className={cn("av-switch", value && "is-on")} onClick={() => onChange(!value)}><i /></button>
    </label>
  );
  const group = (title: string, body: React.ReactNode) => (<section className="av-group"><h3>{title}</h3>{body}</section>);

  const hijabOn = !!draft.hijab;
  const panel = (() => {
    switch (tab) {
      case "face":
        return <>
          {group("Skin tone", swatches(SKINS, draft.skin, (v) => set("skin", v), true))}
          {group("Details", <>{toggle("Freckles", draft.freckles, (v) => set("freckles", v))}{toggle("Beauty mark", draft.mole, (v) => set("mole", v))}{toggle("Rosy nose", draft.rosy, (v) => set("rosy", v))}</>)}
          {group("Cute extras", <>{toggle("Heart stickers", draft.stickers, (v) => set("stickers", v), "Little hearts on your cheeks")}{toggle("Band-aid", draft.bandaid, (v) => set("bandaid", v))}</>)}
        </>;
      case "eyes":
        return <>
          {group("Eye shape", tiles("eyeStyle", EYE_STYLES, (id) => ({ ...draft, eyeStyle: id })))}
          {group("Eye colour", swatches(EYE_COLOURS, draft.eyes, (v) => set("eyes", v), true))}
          {group("Mouth", tiles("mouth", MOUTHS, (id) => ({ ...draft, mouth: id })))}
          {group("Lips", swatches(LIP_COLOURS, draft.lips, (v) => set("lips", v), true))}
          {group("Details", <>{toggle("Glasses", draft.glasses, (v) => set("glasses", v))}{toggle("Little tooth", draft.tooth, (v) => set("tooth", v), "A tiny smile")}</>)}
        </>;
      case "hair":
        return hijabOn ? <p className="av-empty">Your hair is under your hijab. Turn the hijab off in the Hijab tab to style it.</p> : <>
          {group("Style", tiles("style", HAIR_STYLES, (id) => ({ ...draft, style: id, hat: "none" }), "full"))}
          {group("Fringe", tiles("bangs", FRINGES, (id) => ({ ...draft, bangs: id, hat: "none" })))}
          {group("Colour", swatches(HAIR_COLOURS, draft.hair, (v) => set("hair", v)))}
          {canTuck(draft.style) && group("Where it falls", toggle("Behind the shoulders", draft.tucked, (v) => set("tucked", v), "Shows your neck and top"))}
        </>;
      case "hijab":
        return <>
          {group("Hijab", toggle("Wear a hijab", hijabOn, (v) => change({ ...draft, hijab: v ? HIJAB_COLOURS[0].color : null, hat: v ? "none" : draft.hat })))}
          {hijabOn && <>
            {group("Colour", swatches(HIJAB_COLOURS, draft.hijab, (v) => set("hijab", v)))}
            {group("Pin", tiles("hijabPin", HIJAB_PINS, (id) => ({ ...draft, hijabPin: id })))}
            {group("Underscarf", toggle("Show an underscarf", draft.underscarf, (v) => set("underscarf", v)))}
          </>}
        </>;
      case "hats":
        return hijabOn ? <p className="av-empty">Hats sit over hair, so they're off while you wear a hijab.</p> : group("Hats", tiles("hat", HATS, (id) => ({ ...draft, hat: id })));
      case "extras":
        return <>
          {!hijabOn && group("In your hair", tiles("hairAcc", HAIR_ACCS, (id) => ({ ...draft, hairAcc: id }))) }
          {group("Earrings", tiles("ears", EARRINGS, (id) => ({ ...draft, ears: id })))}
          {group("Neck", <>{toggle("Choker", draft.choker, (v) => set("choker", v))}{toggle("Heart necklace", draft.necklace, (v) => set("necklace", v))}</>)}
          {group("Study things", <>{toggle("Pencil behind the ear", draft.pencil, (v) => set("pencil", v))}{toggle("Bag strap", draft.bag, (v) => set("bag", v), "A little satchel across your shoulder")}</>)}
        </>;
      case "clothes": {
        const colours = TOP_COLOURS[draft.top];
        return <>
          {group("Top", tiles("top", TOPS, (id) => ({ ...draft, top: id, topColor: null, tucked: true }), "body"))}
          {group("Colour", swatches(colours.map((c, i) => ({ id: c, label: i === 0 ? "Original" : `Colour ${i + 1}`, color: c })), draft.topColor ?? TOP_BASE[draft.top], (v) => set("topColor", v === TOP_BASE[draft.top] ? null : v)))}
        </>;
      }
      case "bg":
        return <>
          {group("Colour", swatches(BG_COLOURS, draft.bg, (v) => set("bg", v)))}
          {group("Pattern", tiles("bgfx", BG_PATTERNS, (id) => ({ ...draft, bgfx: id }), "full"))}
        </>;
    }
  })();

  const unlocks = Object.entries(LOCKS).filter(([k]) => k !== "hijabPin:ladybug");
  const unlockCard = (where: string) => (
    <div className={cn("av-unlocks", where)}>
      <h3>Unlock more</h3>
      {unlocks.map(([k, l]) => {
        const has = l.has(earned);
        const name = k === "hat:grad" ? "Graduation cap" : k === "hairAcc:starclip" ? "Gold star clips" : "Ladybug clip and pin";
        const prog = k === "hat:grad" ? null : `${Math.min(earned.goldDays, k === "hairAcc:starclip" ? 1 : 5)}/${k === "hairAcc:starclip" ? 1 : 5}`;
        return (
          <div key={k} className={cn("av-unlock", has && "is-has")}>
            <span className="av-unlock-i">{has ? "✓" : <Lock className="h-3 w-3" />}</span>
            <span><b>{name}</b><small>{has ? "Unlocked" : l.how}</small></span>
            {prog && !has ? <em>{prog}</em> : null}
          </div>
        );
      })}
    </div>
  );
  return (
    <div className="av-page mx-auto max-w-6xl">
      <header className="av-head">
        <div>
          <p className="av-kicker">Shows on the Leaderboard, the Class board and in the Study Cafe</p>
          <h1>My avatar</h1>
        </div>
      </header>

      <div className="av-grid">
        <aside className="av-stage">
          <div className="av-frame"><PixelAvatar config={draft} className="av-big" title="Your avatar" /></div>
          <div className="av-tools">
            <button type="button" className="av-tool" onClick={undo} disabled={!past.length} title="Undo"><Undo2 className="h-4 w-4" /></button>
            <button type="button" className="av-tool" onClick={redo} disabled={!future.length} title="Redo"><Redo2 className="h-4 w-4" /></button>
            <button type="button" className="av-tool wide" onClick={() => change(shuffleAvatar(earned, hijabOn ? true : null))}><Shuffle className="h-4 w-4" /> Shuffle</button>
            <button type="button" className="av-tool" onClick={() => change(saved ?? DEFAULT_AVATAR)} title="Back to my saved avatar"><RotateCcw className="h-4 w-4" /></button>
          </div>
          <button type="button" className="av-save" onClick={onSave} disabled={status === "saving" || (!dirty && status !== "idle")}>
            {status === "saving" ? "Saving…" : status === "saved" && !dirty ? "Saved" : saved ? (dirty ? "Save changes" : "Saved") : "Save my avatar"}
          </button>
          {isOwner && (
            <button type="button" className="av-guide-btn" onClick={makeGuide} disabled={guideState === "busy"}>
              {guideState === "busy" ? "Publishing…" : guideState === "done" ? "Valeria looks like you now ✓" : guideState === "error" ? "Couldn't publish, try again" : "Make this Valeria, the app guide"}
            </button>
          )}
          {unlockCard("for-desk")}
        </aside>

        <section className="av-editor">
          <nav className="av-tabs" aria-label="Avatar parts">
            {TABS.map((t) => <button key={t.id} type="button" className={cn("av-tab", tab === t.id && "is-on")} onClick={() => { setTab(t.id); setNote(null); }}>{t.label}</button>)}
          </nav>
          {note ? <p className="av-note"><Lock className="h-3.5 w-3.5" /> {note}</p> : null}
          <div className="av-panel">{panel}</div>
        </section>
        {unlockCard("for-phone")}
      </div>
    </div>
  );
}
