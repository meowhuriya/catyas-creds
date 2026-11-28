"use client";

/** Reads text out of a PDF in the browser (pdf.js from a CDN). No AI, no size limit. */
const BASE = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";

let loading: Promise<any> | null = null;

function loadPdfJs(): Promise<any> {
  const w = window as any;
  if (w.pdfjsLib) return Promise.resolve(w.pdfjsLib);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = BASE + "pdf.min.js";
      s.onload = () => {
        w.pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + "pdf.worker.min.js";
        resolve(w.pdfjsLib);
      };
      s.onerror = () => {
        loading = null;
        reject(new Error("Couldn't load the PDF reader (check your internet)."));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

interface TextItem {
  str: string;
  transform?: number[];
  width?: number;
  height?: number;
}

/**
 * Puts a page's text pieces back in reading order by where they sit on the page (top to bottom,
 * left to right), because scanned / OCR'd PDFs store them in a scrambled order.
 */
export function itemsToText(items: TextItem[]): string {
  const pieces = items
    .filter((it) => it.str && it.str.trim() && it.transform)
    .map((it) => ({ s: it.str, x: it.transform![4], y: it.transform![5], w: it.width ?? it.str.length * 4, h: it.height || Math.abs(it.transform![3]) || 9 }))
    .sort((a, b) => b.y - a.y);
  const lines: { y: number; parts: typeof pieces }[] = [];
  for (const p of pieces) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(p.y - last.y) <= Math.max(2.5, p.h * 0.4)) last.parts.push(p);
    else lines.push({ y: p.y, parts: [p] });
  }
  // Superscripts (e.g. the "sin x" in e^(sin x)) are a smaller row sitting just above their line.
  // Fold them into that line as ^(...) instead of letting them become a line of their own.
  type P = (typeof pieces)[number] & { sup?: boolean };
  const hOf = (ps: P[]) => Math.max(...ps.map((p) => p.h));
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1] as { y: number; parts: P[] };
    const b = lines[i] as { y: number; parts: P[] };
    if (!a.parts.length || !b.parts.length) continue;
    const ha = hOf(a.parts);
    const gap = a.y - b.y;
    const touches = (p: P) => a.parts.some((q) => !(q as P).sup && (Math.abs(p.x - (q.x + q.w)) < Math.max(3, q.h * 0.5) || ((q.s.trim().length === 1 || /^[∫∑Σ∏∮]/.test(q.s.trim())) && p.x >= q.x - 2 && p.x <= q.x + q.w + 3)));
    if (hOf(b.parts) <= ha * 0.8 && gap > 0 && gap < ha * 0.7 && (b.parts.length <= 4 || b.parts.every((p) => /^[\d+\-−]{1,3}$/.test(p.s.trim()))) && b.parts.every((p) => { const v = p.s.trim(); return v.length <= 12 && !/^[A-Z][A-Z:.]{1,}$/.test(v) && !/^[A-Z][a-z]{3,}/.test(v); }) && b.parts.every(touches)) {
      for (const p of b.parts) (p as P & { sub?: boolean }).sub = true;
      a.parts.push(...b.parts);
      b.parts = [];
    }
  }
  for (let i = 0; i < lines.length - 1; i++) {
    const a = lines[i] as { y: number; parts: P[] };
    const b = lines[i + 1] as { y: number; parts: P[] };
    const hb = hOf(b.parts);
    const gap = a.y - b.y;
    // each raised piece must sit right after a piece of the line below (like the "sin x" after "e")
    const touches = (p: P) => b.parts.some((q) => !(q as P).sup && (Math.abs(p.x - (q.x + q.w)) < Math.max(3, q.h * 0.5) || ((q.s.trim().length === 1 || /^[∫∑Σ∏∮]/.test(q.s.trim())) && p.x >= q.x - 2 && p.x <= q.x + q.w + 3)));
    const mathy = (p: P) => { const v = p.s.trim(); return v.length <= 12 && !/^\d+[.)]$/.test(v) && !/^[A-Z][A-Z:.]{1,}$/.test(v) && !/^[A-Z][a-z]{3,}/.test(v); };
    const small = a.parts.every(mathy);
    if (hOf(a.parts) <= hb * 0.8 && gap > 0 && gap < hb * 0.95 && (a.parts.length <= 4 || a.parts.every((p) => /^[\d+\-−]{1,3}$/.test(p.s.trim()))) && small && a.parts.every(touches)) {
      for (const p of a.parts) (p as P).sup = true;
      b.parts.push(...a.parts);
      a.parts = [];
    }
  }
  const out: string[] = [];
  let prevY: number | null = null;
  for (const ln of lines) {
    if (!ln.parts.length) continue;
    ln.parts.sort((a, b) => a.x - b.x);
    let t = "";
    let endX = 0;
    (ln.parts as P[]).forEach((p, i) => {
      if (p.sup || (p as P & { sub?: boolean }).sub) {
        const v = p.s.trim();
        const mark = p.sup ? "^" : "_";
        t += v.length > 1 ? `${mark}(${v})` : `${mark}${v}`;
        endX = p.x + p.w;
        return;
      }
      if (i > 0 && p.x - endX > 1.2 && !t.endsWith(" ") && !p.s.startsWith(" ")) t += " ";
      t += p.s;
      endX = p.x + p.w;
    });
    if (prevY !== null && prevY - ln.y > 22) out.push(""); // a bigger gap = a paragraph break
    out.push(t.replace(/\s+/g, " ").trim());
    prevY = ln.y;
  }
  return out.join("\n");
}

export async function pdfToText(data: ArrayBuffer): Promise<string> {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    pages.push(itemsToText(content.items as TextItem[]));
  }
  return pages.join("\n");
}

/**
 * Turns the first pages of a PDF into JPEG photos (for scanned PDFs that have no text inside),
 * so the AI's vision model can read them. Small and light: about 1100 px wide, medium quality.
 */
export async function pdfToImages(data: ArrayBuffer, maxPages = 8): Promise<{ mimeType: string; data: string }[]> {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data }).promise;
  const out: { mimeType: string; data: string }[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, maxPages); p++) {
    const page = await doc.getPage(p);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 1100 / base.width);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const url = canvas.toDataURL("image/jpeg", 0.62);
    out.push({ mimeType: "image/jpeg", data: url.slice(url.indexOf(",") + 1) });
  }
  return out;
}
