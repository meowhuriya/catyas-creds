"use client";

import * as React from "react";
import { PixelAvatar } from "@/components/avatar/pixel-avatar";
import { DrinkId, Presence, drinkById } from "@/lib/cafe/store";
import { cn } from "@/lib/utils";

/** A pixel drink that empties as the session runs (fill 1 = full, 0 = empty). */
export function Cup({ drink, fill, size = 28 }: { drink: DrinkId; fill: number; size?: number }) {
  const f = Math.max(0, Math.min(1, fill));
  const svg = (kids: React.ReactNode) => <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>{kids}</svg>;
  // small cups on a saucer: espresso and green tea
  if (drink === "espresso" || drink === "greentea") {
    const h = Math.round(4 * f), liq = drink === "espresso" ? "#6B3E26" : "#B9D77E", top = drink === "espresso" ? "#C98E5A" : "#DCEBB0";
    return svg(<>
      <rect x="2" y="13" width="12" height="1" fill="#C9B8A8" /><rect x="3" y="7" width="8" height="6" fill="#5A3F33" />
      <rect x="4" y="7" width="6" height="5" fill="#FFFFFF" /><rect x="11" y="8" width="2" height="1" fill="#5A3F33" /><rect x="12" y="9" width="1" height="2" fill="#5A3F33" /><rect x="11" y="11" width="2" height="1" fill="#5A3F33" />
      {h > 0 && <rect x="4" y={12 - h} width="6" height={h} fill={liq} />}{h > 0 && <rect x="4" y={12 - h} width="6" height="1" fill={top} />}
      {drink === "greentea" ? <><rect x="9" y="3" width="1" height="5" fill="#C9B8A8" /><rect x="9" y="2" width="3" height="2" fill="#7FB069" /></> : <><rect x="6" y="3" width="1" height="2" fill="#E4D8CC" /><rect x="8" y="2" width="1" height="3" fill="#E4D8CC" /></>}
    </>);
  }
  // cutting chai: a short glass
  if (drink === "chai") {
    const h = Math.round(6 * f);
    return svg(<>
      <rect x="4" y="7" width="8" height="8" fill="#6B5A52" /><rect x="5" y="7" width="6" height="7" fill="#F4F1EC" />
      {h > 0 && <rect x="5" y={14 - h} width="6" height={h} fill="#C27A3F" />}{h > 0 && <rect x="5" y={14 - h} width="6" height="1" fill="#E3B27A" />}
      <rect x="5" y="8" width="1" height="4" fill="#FFFFFF" opacity=".55" /><rect x="6" y="3" width="1" height="2" fill="#E4D8CC" /><rect x="9" y="2" width="1" height="3" fill="#E4D8CC" />
    </>);
  }
  // boba: a lidded cup with pearls and a wide straw
  if (drink === "boba") {
    const h = Math.round(9 * f);
    return svg(<>
      <rect x="8" y="0" width="2" height="5" fill="#F29AB9" />
      <rect x="3" y="4" width="10" height="1" fill="#E4E6F2" /><rect x="4" y="5" width="8" height="10" fill="#5A4A52" /><rect x="5" y="5" width="6" height="9" fill="#F4ECE4" />
      {h > 0 && <rect x="5" y={14 - h} width="6" height={h} fill="#D8B48E" />}{h > 2 && <><rect x="5" y={14 - h} width="1" height={Math.max(1, h - 3)} fill="#8C5A3C" /><rect x="10" y={15 - h} width="1" height={Math.max(1, h - 4)} fill="#8C5A3C" /></>}
      <rect x="5" y="12" width="2" height="2" fill="#2B2024" /><rect x="8" y="12" width="2" height="2" fill="#2B2024" /><rect x="7" y="11" width="1" height="1" fill="#2B2024" /><rect x="10" y="13" width="1" height="1" fill="#2B2024" />
    </>);
  }
  // tall glasses: latte, iced matcha, strawberry milk, cold coffee
  const look: Record<string, [string, string]> = { latte: ["#C9986A", "#F4E6D4"], matcha: ["#8DBE6A", "#B8DA94"], strawberry: ["#F4A3BE", "#FFD3E0"], coldcoffee: ["#8C5A3C", "#C9986A"] };
  const [liquid, top] = look[drink] ?? look.latte;
  const h = Math.round(9 * f), iced = drink === "matcha" || drink === "coldcoffee";
  return svg(<>
    {(iced || drink === "strawberry") && <><rect x="9" y="0" width="1" height="5" fill={drink === "coldcoffee" ? "#2B2630" : "#F29AB9"} /><rect x="10" y="0" width="2" height="1" fill={drink === "coldcoffee" ? "#2B2630" : "#F29AB9"} /></>}
    <rect x="4" y="4" width="8" height="11" fill="#5A4A52" /><rect x="5" y="4" width="6" height="10" fill="#EEF4F8" />
    {h > 0 && <rect x="5" y={14 - h} width="6" height={h} fill={liquid} />}{h > 0 && <rect x="5" y={14 - h} width="6" height="1" fill={top} />}
    {iced && h > 2 && <><rect x="6" y={15 - h} width="2" height="2" fill="#FFFFFF" opacity=".85" /><rect x="8" y={Math.min(13, 17 - h)} width="2" height="2" fill="#FFFFFF" opacity=".7" /></>}
    {drink === "strawberry" && <><rect x="10" y="2" width="3" height="3" fill="#E8507A" /><rect x="11" y="1" width="1" height="1" fill="#5BA35B" /></>}
    <rect x="5" y="5" width="1" height="6" fill="#FFFFFF" opacity=".6" />
  </>);
}

/** What's on the table in front of someone, picked from what they wrote they're studying. */
export function Prop({ line }: { line: string }) {
  const l = line.toLowerCase();
  const kind = /code|coding|\bds\b|data struct|python|java|\bc\b|program|leetcode|pps|web|app/.test(l) ? "laptop" : /math|laplace|integral|calculus|ode|matrix|physics|numeric/.test(l) ? "notebook" : "books";
  if (kind === "laptop") return (
    <svg width="34" height="26" viewBox="0 0 17 13" shapeRendering="crispEdges" aria-hidden>
      <rect x="1" y="0" width="15" height="11" fill="#9AA0AE" /><rect x="2" y="1" width="13" height="9" fill="#C3C8D2" /><rect x="7" y="4" width="3" height="3" fill="#E0413C" /><rect x="8" y="4" width="1" height="1" fill="#1C1416" />
      <rect x="0" y="11" width="17" height="2" fill="#7D8391" />
    </svg>
  );
  if (kind === "notebook") return (
    <svg width="34" height="20" viewBox="0 0 17 10" shapeRendering="crispEdges" aria-hidden>
      <rect x="0" y="2" width="17" height="8" fill="#E8DCCB" /><rect x="1" y="2" width="7" height="7" fill="#FFFFFF" /><rect x="9" y="2" width="7" height="7" fill="#FFFFFF" />
      <rect x="2" y="4" width="5" height="1" fill="#A9C7E8" /><rect x="2" y="6" width="4" height="1" fill="#A9C7E8" /><rect x="10" y="4" width="5" height="1" fill="#A9C7E8" />
      <rect x="11" y="0" width="6" height="1" fill="#F2C94C" /><rect x="16" y="0" width="1" height="1" fill="#F29AB9" />
    </svg>
  );
  return (
    <svg width="30" height="22" viewBox="0 0 15 11" shapeRendering="crispEdges" aria-hidden>
      <rect x="1" y="6" width="13" height="5" fill="#5A9BD8" /><rect x="1" y="7" width="13" height="1" fill="#D3E7FB" />
      <rect x="2" y="1" width="11" height="5" fill="#F0709E" /><rect x="2" y="2" width="11" height="1" fill="#FFD3E0" />
    </svg>
  );
}

const minsLeft = (ms: number) => Math.max(1, Math.ceil(ms / 60000));

/** One table, drawn: two chairs, the people sitting behind it, their drinks and things on the table. */
export function SeatedTable({ seats, now, myUid, locked, onSit }: {
  seats: [number, Presence | undefined][]; now: number; myUid: string; locked: boolean; onSit: (seat: number) => void;
}) {
  return (
    <div className="cf-t">
      <div className="cf-t-people">
        {seats.map(([seat, p]) => (
          <div key={seat} className={cn("cf-t-spot", p && p.uid === myUid && "is-mine", p?.state === "break" && "is-break")}>
            <span className="cf-t-chair" aria-hidden />
            {p ? (
              <>
                <PixelAvatar code={p.avatar} transparent className="cf-t-av" title={p.line || p.nick} />
                {p.state === "break" ? <span className="cf-t-bubble">On a break</span> : null}
              </>
            ) : (
              <button type="button" className="cf-t-sit" disabled={locked} onClick={() => onSit(seat)} aria-label={`Sit in seat ${seat + 1}`}>{locked ? "Free" : "Sit here"}</button>
            )}
          </div>
        ))}
      </div>
      <div className="cf-t-top" aria-hidden>
        {seats.map(([seat, p]) => (
          <div key={seat} className="cf-t-things">
            {p ? <><Prop line={p.line} /><Cup drink={p.drink} fill={p.state === "focus" ? (p.endsAt - now) / (drinkById(p.drink).minutes * 60_000) : 0} size={34} /></> : null}
          </div>
        ))}
      </div>
      <div className="cf-t-tags">
        {seats.map(([seat, p]) => (
          <div key={seat} className="cf-t-tag">
            {p ? (
              <>
                <b>{p.nick}{p.uid === myUid ? " (you)" : ""}</b>
                <small>{p.state === "focus" ? `${drinkById(p.drink).name} · ${minsLeft(p.endsAt - now)} min left` : p.state === "break" ? "Back soon" : "Sitting"}</small>
                {p.line ? <em>{p.line}</em> : null}
              </>
            ) : <small className="cf-t-empty">Seat {seat + 1}</small>}
          </div>
        ))}
      </div>
    </div>
  );
}
