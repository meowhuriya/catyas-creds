"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { PixelAvatar } from "@/components/avatar/pixel-avatar";
import { useGuideAvatar, markSeen, seenTips } from "@/lib/guide/store";
import { useDataStore } from "@/lib/repository";
import { tipsFor } from "./tips";
import { cn } from "@/lib/utils";

/**
 * The app guide, Valeria (drawn with the owner's avatar), pops up the first time you open a tab and explains it in a few short tips.
 * Afterwards a small face button stays in the corner to bring the tips back.
 */
export function Guide() {
  const path = usePathname() ?? "/";
  const { firebaseUser } = useDataStore();
  const avatar = useGuideAvatar();
  const found = tipsFor(path);
  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    setStep(0);
    if (!found || !firebaseUser) { setOpen(false); return; }
    setOpen(!seenTips()[found.key]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found?.key, !!firebaseUser]);

  if (!found || !firebaseUser) return null;
  const { key, tab } = found;
  const close = () => { markSeen(key); setOpen(false); };
  const last = step >= tab.tips.length - 1;

  // inside a lesson or test the page's own buttons sit in the corner, so the face button stays away there
  const deep = /^\/(learn|lessons|pps|missions)\/[^/]+\/.+/.test(path);
  if (!open) return deep ? null : (
    <button type="button" className="vc-guide-fab" onClick={() => { setStep(0); setOpen(true); }} title="Ask Valeria about this page" aria-label="Ask Valeria about this page">
      <PixelAvatar code={avatar} crop="face" className="vc-guide-fab-av" />
      <span aria-hidden>?</span>
    </button>
  );
  return (
    <div className="vc-guide" role="dialog" aria-label={`Valeria's tips: ${tab.title}`}>
      <PixelAvatar code={avatar} crop="face" className="vc-guide-av" title="Valeria" />
      <div className="vc-guide-bubble">
        <button type="button" className="vc-guide-x" onClick={close} aria-label="Close tips"><X className="h-4 w-4" /></button>
        <small className="vc-guide-name">Valeria</small>
        <b>{tab.title}</b>
        <p key={step}>{tab.tips[step]}</p>
        <div className="vc-guide-foot">
          <span className="vc-guide-dots" aria-hidden>{tab.tips.map((_, i) => <i key={i} className={cn(i === step && "is-on")} />)}</span>
          {step > 0 && <button type="button" className="vc-guide-btn ghost" onClick={() => setStep(step - 1)}>Back</button>}
          <button type="button" className="vc-guide-btn" onClick={() => (last ? close() : setStep(step + 1))}>{last ? "Got it" : "Next tip"}</button>
        </div>
      </div>
    </div>
  );
}
