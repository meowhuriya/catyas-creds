import type { ParsedItem } from "./parse-questions";

/**
 * A reader that tells questions apart from everything else on a page (answers, explanations, code,
 * tables, boxes, page footers, instructions) without any AI. It works in three steps:
 *  1. clean: drop page footers / repeated running headers, split inline sub-parts
 *  2. find question starts in any numbering style ("1.", "(1)", "Q1)", "Question 3 B)", "Q.4", I., 1(a) ...)
 *     and decide if a numbered line is really a question (shape + number order + an "Answer:" right after)
 *  3. take only the question's own text; stop at the answer, the explanation, code or the next question
 */

export interface SmartOptions {
  chapterOf: (line: string) => string | null;
}

/* ---------- what lines look like ---------- */

const CMD =
  "define|explain|describe|derive|prove|find|solve|write|draw|discuss|differentiate|distinguish|compare|list|state|what|why|how|which|who|whom|whose|when|where|illustrate|evaluate|calculate|determine|show|verify|compute|name|give|identify|classify|briefly|justify|construct|design|develop|implement|trace|convert|simplify|sketch|mention|outline|elaborate|analy[sz]e|predict|fill|choose|match|true|is|are|does|do|did|can|could|should|will|would|expand|enumerate|demonstrate|interpret|summari[sz]e|tabulate|plot|prepare|create|apply|use|obtain|check|test|reduce|express|let|if|consider|given|suppose|assume|a program|an algorithm|differentiation|integrate|evaluate|examine|estimate|extract|formulate|generate|infer|locate|measure|recall|select|sort|solve|specify|support|take|think|translate|understand|view|when|while|with reference|using";
const CMD_START = new RegExp(`^(?:${CMD})\\b`, "i");
const BLANK = /_{3,}|\.{5,}|…{2,}|\(\s{2,}\)/;
const OPTIONS = /(?:^|\s)\(?a[.)]\s.*\s\(?b[.)]\s/i;
const MARKS_END = /(?:^|\s)[\[(]\s*(\d{1,2})\s*(?:marks?|m|mks|pts?)?\s*[\])]\s*[.:]?\s*$|[-–—:]\s*(\d{1,2})\s*(?:marks?|m)\s*[.:]?\s*$|\s(\d{1,2})\s*(?:marks|m)\s*$/i;

const ANSWER_WORD = /^\W{0,3}(a(?=\s*:\s)|answer|ans|solution|sol|explanation|expl|key|hint|working|proof|output|result|steps?|rough\s*work|marking\s*scheme|model\s*answer|write\s*this\s*in\s*exam|in\s*simple\s*words|remember(?:\s*trick)?|careful|plan|tip|note|trick|mnemonic|why\??|answer\s*key|quick\s*answer\s*key)\b\s*(?:[:.\-–—)]|$|\s)/i;
const DECOR = /^[✎☞★⚠✔✓✗✘➤➜➔→▶►💡📝📌🔑✅❌☛✍]/u;
const CODEISH =
  /^(?:#\s*(?:include|define|import)\b|using\s+namespace\b|int\s+\w+|float\s+\w+|double\s+\w+|char\s+\w+|void\s+\w+|long\s+\w+|return\b|printf\s*\(|scanf\s*\(|cout\s*<<|cin\s*>>|for\s*\(|while\s*\(|if\s*\(|else\b|switch\s*\(|case\s+[\w'"-]+\s*:|break\s*;|\{|\}|\/\/|\/\*|\*\/|public\s|private\s|class\s+\w|def\s+\w|import\s+\w|from\s+\w+\s+import|print\s*\(|System\.out|function\s+\w+\s*\(|[A-Za-z_]\w*\s*(?:\[[^\]]*\])?\s*(?:[+\-*\/%]?=)\s*[^=].*;\s*$|[A-Za-z_]\w*\s*\(.*\)\s*;\s*$)/;
const NOISE_LINE =
  /^(?:\W*(?:or)\W*|answer\s+(?:any|all|the)\b.*|attempt\s+(?:any|all)\b.*|note\s*[:\-–].*|instructions?\s*[:\-–].*|max(?:imum)?\.?\s*marks.*|time\s*[:\-–]\s*\d.*|duration.*|hall\s*ticket.*|roll\s*n(?:o|umber).*|name\s*of\s*the\s*(?:student|candidate).*|\(?\s*\d+\s*[x×*]\s*\d+\s*=\s*\d+\s*(?:marks?)?\s*\)?|page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|\d+\s*\|\s*page.*|-+\s*\d+\s*-+|code\s*no.*|set\s*[-:]?\s*[a-d]|r\s*\d{2}\b.*|www\..*|https?:\/\/\S+)$/i;
const ROMAN_TOP = /^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV|XV)$/;
const ROMAN_VAL: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15 };

/** Words that say what a line is for ("Short answer questions", "Part B - long") */
const SECTION_LINE = /^(?:part|section|group|unit|module|chapter|topic)\b/i;

/** "Short answer questions" -> 0 (unknown), "Essay type" -> 5, "Very short / objective" -> 1, "2 marks" -> 2. undefined = not a section line. */
function sectionMarksOf(t: string): number | undefined {
  const sm = t.match(/^(\d{1,2})\s*[- ]?marks?\b/i);
  if (sm && t.length < 60) return Number(sm[1]);
  if (/^(?:essay|long|descriptive|short|very short|objective|numerical|problems?)\b.{0,40}(?:questions?|answers?|type)\b/i.test(t) && t.length < 70) return /very short|objective/i.test(t) ? 1 : /short/i.test(t) ? 0 : 5;
  return undefined;
}

const taskLike = (t: string) => CMD_START.test(t) && t.trim().split(/\s+/).length > 3;
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

export function marksOf(s: string): number | undefined {
  const m = s.match(MARKS_END);
  if (!m) return undefined;
  const n = Number(m[1] ?? m[2] ?? m[3]);
  return n >= 1 && n <= 30 ? n : undefined;
}
function stripMarks(s: string): string {
  return norm(s.replace(MARKS_END, "")).replace(/[\s\-–—]+$/, "");
}

function endsSentence(s: string) {
  return /[.?!]["')\]]?\s*$/.test(s) || !!s.match(MARKS_END);
}

/** Does this text read like a question / task (rather than a heading, an answer line or a code line)? */
export function looksLikeQuestion(t: string): boolean {
  const s = t.trim();
  if (s.length < 6) return false;
  if (CODEISH.test(s)) return false;
  if (/\?\s*(?:\(?\d+\s*m(?:arks?)?\)?)?\s*$/.test(s)) return true;
  if (BLANK.test(s)) return true;
  if (OPTIONS.test(s)) return true;
  if (CMD_START.test(s) && s.split(/\s+/).length >= 3) return true;
  if (MARKS_END.test(s) && s.split(/\s+/).length >= 3) return true;
  return false;
}

/* ---------- step 1: cleaning ---------- */

/** Removes page footers, "Page 3" lines and running headers that repeat on every page. */
export function stripPageNoise(text: string): string {
  const lines = text.split(/\r?\n/);
  const key = (l: string) => l.trim().toLowerCase().replace(/\d+/g, "#");
  const count = new Map<string, number>();
  for (const l of lines) {
    const k = key(l);
    if (k.length > 8 && k.length < 110) count.set(k, (count.get(k) ?? 0) + 1);
  }
  const total = lines.length;
  return lines
    .filter((l) => {
      const t = l.trim();
      if (!t) return true;
      if (/\bpage\s*\d+(\s*(of|\/)\s*\d+)?\s*$/i.test(t) && t.length < 110) return false;
      const k = key(t);
      const c = count.get(k) ?? 0;
      // the same short line on 3+ pages that is not a question, answer or numbered item is a running header/footer
      if (c >= 3 && total > 40 && t.length < 110 && !/[?]/.test(t) && !/^\W{0,2}\d+[.)]/.test(t) && !ANSWER_WORD.test(t) && !CODEISH.test(t) && !/^(?:[ivx]+|[a-d])[.)]/i.test(t)) return false;
      return true;
    })
    .join("\n");
}

/* ---------- step 2/3: the reader ---------- */

type Start = { kind: "header" | "num" | "bullet" | "plain"; num?: number; sub?: string; rest: string };

const HDR_Q = /^\W{0,2}(?:question|ques|que|qn|q)\s*[.:-]?\s*(?:no\.?\s*)?(\d{1,3})(?![\d.]*\d)\s*[.):\-–—]?\s*(?:\(?([A-Za-z]|[ivx]{1,4})[.)]\s+)?(.*)$/i;
const NUM = /^\W{0,2}[(\[]?(\d{1,3})\s*[.)\]]\s*(?!\d)(\S.*)$/;
const NUM_COLON = /^(\d{1,3})\s*:\s+(\S.*)$/;
const NUM_SUB = /^(\d{1,3})\s*[.)]?\s*\(([a-z])\)\s*(\S.*)$/i; // 1(a) text
const NUM_SUB2 = /^(\d{1,3})\s*[.)]\s*([a-z])\s*[.)]\s+(\S.*)$/i; // 1.a) text
const LETTER = /^\(?([a-zA-Z])[.)]\s+(\S.*)$/;
const ROMAN_SUB = /^\(([ivx]{1,4})\)\s+(\S.*)$|^([ivx]{1,4})\)\s+(\S.*)$/i;
const BULLET = /^[•●▪■◆◦➢➤►▶✔✓*\-–—]\s+(\S.*)$/;

export function smartParse(text: string, opts: SmartOptions, forced?: "solved" | "plain"): ParsedItem[] {
  return smartParseInfo(text, opts, forced).items;
}

/** Also says how many questions carried an explicit number or "Question N" heading (a sign the file is really numbered). */
export function smartParseInfo(text: string, opts: SmartOptions, forced?: "solved" | "plain"): { items: ParsedItem[]; numbered: number } {
  const clean = stripPageNoise(text).replace(/\r/g, "");
  const raw = clean.split("\n").map((l) => l.replace(/ /g, " ").replace(/\t/g, " ").trim());

  // inline sub-parts "(a) ... (b) ..." on one question line are split later, here just index lines
  const L = raw;
  const n = L.length;
  const nextNonEmpty = (i: number, from = 1) => {
    let k = i + from;
    while (k < n && !L[k]) k++;
    return k < n ? k : -1;
  };

  const answerSoon = (i: number) => {
    // an "Answer:" style line within the next 3 non-empty lines (before another numbered line) means line i is a question
    let k = i;
    for (let c = 0; c < 3; c++) {
      k = nextNonEmpty(k);
      if (k < 0) return false;
      if (/^\W{0,3}(answer|ans|solution|sol)\b\s*[:.\-–)]/i.test(L[k])) return true;
      if (NUM.test(L[k]) || HDR_Q.test(L[k])) return false;
    }
    return false;
  };

  const solved = forced ? forced === "solved" : L.filter((l) => /^\W{0,3}(answer|ans|solution|sol)\s*[:.\-–)]/i.test(l) || /write this in exam/i.test(l)).length >= 2;

  const detect = (i: number, inZone: boolean, lastNum: number, romanLast: number): Start | null => {
    const l = L[i];
    if (!l || NOISE_LINE.test(l) || DECOR.test(l) || CODEISH.test(l)) return null;
    if (ANSWER_WORD.test(l) && !/^\W{0,2}(?:question|ques|q)\b/i.test(l)) return null;
    let m = l.match(HDR_Q);
    if (m) {
      const rest = (m[3] || "").trim();
      // "Q5, Q7 and Q9 were blank" is a sentence about questions, not a question
      if (rest.length >= 3 && !/^[,;]/.test(rest) && !/^(?:says?|is|are|was|were|has|have)\b/i.test(rest)) return { kind: "header", num: Number(m[1]), sub: m[2] || undefined, rest };
      if (!rest && m[2]) return null;
      if (!rest) return { kind: "header", num: Number(m[1]), rest: "" };
    }
    m = l.match(NUM_SUB) || l.match(NUM_SUB2);
    if (m) return { kind: "num", num: Number(m[1]), sub: m[2].toLowerCase(), rest: m[3] };
    m = l.match(NUM) || l.match(NUM_COLON);
    if (m) {
      const num = Number(m[1]);
      const rest = m[2].trim();
      if (rest.length < 5 || !/[A-Za-z]{2}/.test(rest)) return null;
      const q = looksLikeQuestion(rest) || answerSoon(i);
      const seq = num === lastNum + 1 || num === 1 || (num > lastNum && num <= lastNum + 4);
      if (inZone) {
        if (q && seq) return { kind: "num", num, rest };
        return null;
      }
      if (q || seq || !solved) return { kind: "num", num, rest };
      return null;
    }
    return null;
  };

  const out: ParsedItem[] = [];
  let chapter = "";
  let sectionMarks: number | undefined;
  let lastNum = 0;
  let romanLast = 0;
  let inZone = false;
  let anyNumbered = 0;

  type Cur = { text: string; marks?: number; subKey?: string; subs: { key: string; text: string }[]; stem: string; closed: boolean; open: boolean; num?: number };
  let cur: Cur | null = null;

  const push = (text: string, marks: number | undefined) => {
    const t = norm(text);
    if (t.length < 6 || !/[A-Za-z]{3}/.test(t)) return;
    out.push({ text: t.length > 700 ? t.slice(0, 697) + "…" : t, chapter: chapter || undefined, marks: marks ?? sectionMarks });
  };

  const flush = () => {
    if (!cur) return;
    const c = cur;
    cur = null;
    const base = c.text;
    const split = splitInlineParts(base);
    if (c.subs.length || split) {
      const stem = split ? split.stem : c.stem || base;
      const parts = split ? split.parts : c.subs;
      const stemOk = norm(stem).length >= 18 && !/^(answer|attempt|solve|do|write)\b.{0,25}(following|all|any)\b/i.test(stem);
      const tag = c.num ? `Q${c.num} ` : "";
      for (const p of parts) {
        const pm = marksOf(p.text);
        const body = stripMarks(p.text).replace(/\s+OR\s*$/i, "");
        const task = CMD_START.test(body) && body.split(/\s+/).length > 3;
        const head = stemOk ? stripMarks(stem).replace(/[:\s]+$/, "") : "";
        push(head ? (task ? `${head} — (${p.key}) ${body}` : `${head}: ${body}`) : `${tag}(${p.key}) ${body}`, pm ?? c.marks);
      }
      if (!parts.length) push(stripMarks(base), c.marks ?? marksOf(base));
      return;
    }
    push(stripMarks(base), c.marks ?? marksOf(base));
  };

  const startCur = (s: Start) => {
    flush();
    const mk = marksOf(s.rest);
    let rest = s.rest;
    if (s.sub) rest = `Q${s.num} (${s.sub}) ${s.rest}`;
    cur = { text: rest, marks: mk, subs: [], stem: "", closed: false, open: true, num: s.num, subKey: s.sub && s.sub.length === 1 ? s.sub : undefined };
    cur.closed = endsSentence(rest) && !/:\s*$/.test(rest);
  };

  const isContinuation = (prev: string, line: string, gapped: boolean) => {
    if (!line || NOISE_LINE.test(line) || DECOR.test(line) || CODEISH.test(line)) return false;
    if (ANSWER_WORD.test(line)) return false;
    if (SECTION_LINE.test(line) && line.length < 100 && !/[a-z]\s*$/.test(line.slice(-1))) return false;
    if (/^\W{0,2}(?:question|ques|q)\s*\.?\s*\d/i.test(line)) return false;
    const lowerStart = /^[a-z(&*,;]/.test(line);
    const joiner = /(?:[,–—-]|\b(?:and|or|of|its|the|in|on|for|to|with|by|from|using|via|a|an|between|is|are|that|which|as|at|be))\s*$/i.test(prev);
    const colon = /:\s*$/.test(prev);
    if (gapped) return (lowerStart || joiner) && !endsSentence(prev);
    if (endsSentence(prev)) return false;
    return lowerStart || joiner || colon || line.length > 0;
  };

  let i = 0;
  while (i < n) {
    const line = L[i];
    if (!line) {
      i++;
      continue;
    }

    // headings: Part A / Unit 2 / # Title / SHORT ANSWER QUESTIONS
    const ch = opts.chapterOf(line);
    const part = line.length < 130 ? line.match(/^(part|section|group)\s*[-–:]?\s*([A-Da-d]|I{1,3}|\d)\b\s*[-–—:.]*\s*(.*)$/i) : null;
    if (ch && !HDR_Q.test(line) && !NUM.test(line)) {
      flush();
      chapter = ch;
      inZone = false;
      lastNum = 0;
      i++;
      continue;
    }
    if (part && !NUM.test(line)) {
      flush();
      let title = part[3].replace(/\(\s*[^)]*(?:marks?|=)[^)]*\)?/gi, "").replace(/\(\s*[^)]*$/, "").replace(/[\s\-–—:.]+$/, "").trim();
      const nxt = L[i + 1];
      // a wrapped heading tail such as "Marks)" on the next line
      if (nxt && /^[\w\s×x=)]{1,16}\)$/.test(nxt) && /marks?/i.test(nxt)) i++;
      const times = line.match(/(\d{1,2})\s*[×x*]\s*(\d{1,2})\s*=\s*\d{1,3}/);
      sectionMarks = times ? Number(times[2]) : undefined;
      chapter = `Part ${part[2].toUpperCase()}${title ? ": " + title.slice(0, 70) : ""}`;
      inZone = false;
      lastNum = 0;
      i++;
      continue;
    }
    if (/^#{1,3}\s+File:/i.test(line)) {
      i++;
      continue; // the file's name, added when files are read, not a chapter
    }
    const md = line.match(/^#{1,3}\s+([A-Za-z]{3}.*)$/);
    if (md && !NUM.test(line)) {
      flush();
      chapter = md[1].slice(0, 80);
      i++;
      continue;
    }
    const secM = sectionMarksOf(line);
    if (secM !== undefined && !looksLikeQuestion(line.replace(/^\d+\s*marks?\W*/i, ""))) {
      flush();
      sectionMarks = secM || undefined;
      inZone = false;
      i++;
      continue;
    }

    const rt = line.match(/^([IVX]{1,5})[.)]\s+(\S.*)$/);
    if (rt && ROMAN_TOP.test(rt[1]) && !/\?\s*$/.test(rt[2]) && ROMAN_VAL[rt[1]] === romanLast + 1) {
      flush();
      romanLast = ROMAN_VAL[rt[1]];
      lastNum = 0;
      inZone = false;
      const mk = sectionMarksOf(rt[2]);
      if (mk !== undefined) sectionMarks = mk || undefined;
      i++;
      continue;
    }

    const st = detect(i, inZone, lastNum, romanLast);
    if (st) {
      startCur(st);
      anyNumbered++;
      inZone = false;
      if (st.num) {
        if (st.kind === "header") lastNum = st.num;
        else if (!st.sub) lastNum = st.num;
      }
      // follow-on lines of this question
      let k = i + 1;
      let gapped = false;
      let taken = 0;
      while (k < n) {
        const nl = L[k];
        if (!nl) {
          gapped = true;
          k++;
          continue;
        }
        if (detect(k, inZone, lastNum, romanLast) || opts.chapterOf(nl) || /^(part|section|group)\s*[-–:]?\s*[A-Da-d]\b/i.test(nl)) break;
        // answer / explanation / box / code: the question is over, everything until the next question is ignored
        if (ANSWER_WORD.test(nl) || DECOR.test(nl)) {
          inZone = true;
          break;
        }
        const cu = cur as unknown as Cur;
        // "Q2 (a) ..." then "(b) ..." on the next line: the next part of the same question
        if (cu.subKey) {
          const lm2 = nl.match(LETTER);
          if (lm2 && lm2[1].toLowerCase() === String.fromCharCode(cu.subKey.toLowerCase().charCodeAt(0) + 1)) {
            const keepCase = /[A-Z]/.test(cu.subKey) ? lm2[1].toUpperCase() : lm2[1].toLowerCase();
            startCur({ kind: "header", num: cu.num, sub: keepCase, rest: lm2[2] });
            gapped = false;
            k++;
            continue;
          }
        }
        // multiple-choice options, one per line
        const lt = nl.match(LETTER);
        if (lt && /^[aA]$/.test(lt[1]) && !cu.subs.length) {
          const run: { key: string; text: string }[] = [];
          let j = k;
          let want = "a";
          while (j < n) {
            const t = L[j];
            if (!t) {
              j++;
              continue;
            }
            const mm = t.match(LETTER);
            if (!mm || mm[1].toLowerCase() !== want) break;
            run.push({ key: mm[1].toLowerCase(), text: mm[2] });
            want = String.fromCharCode(want.charCodeAt(0) + 1);
            j++;
            // wrapped option line
            while (j < n && L[j] && !LETTER.test(L[j]) && /^[a-z(]/.test(L[j]) && !detect(j, inZone, lastNum, romanLast) && !CODEISH.test(L[j])) {
              run[run.length - 1].text += " " + L[j];
              j++;
            }
          }
          const short = run.every((r) => r.text.length <= 70 && !taskLike(r.text) && !/[.?]$/.test(r.text.replace(/\.\)?$/, "")) );
          const notesStem = (/\b(short notes?|notes? on)\b/i.test(cu.text) || /following\s*:?\s*$/i.test(cu.text)) && !/\?\s*$/.test(cu.text) && !BLANK.test(cu.text);
          if (!notesStem && run.length >= 2 && run.length <= 6 && (short || run.every((r) => r.text.length <= 40))) {
            cu.text += " " + run.map((r) => `${r.key}) ${r.text}`).join(" ");
            k = j;
            gapped = false;
            taken++;
            continue;
          }
          if (run.length >= 2) {
            cu.stem = cu.text;
            cu.subs.push(...run);
            cu.closed = true;
            k = j;
            continue;
          }
        }
        const rm = nl.match(ROMAN_SUB);
        if (rm && cu.subs.length === 0 && /^i$/i.test(rm[1] ?? rm[3])) {
          const run: { key: string; text: string }[] = [];
          let j = k;
          while (j < n) {
            const t = L[j];
            if (!t) {
              j++;
              continue;
            }
            const mm = t.match(ROMAN_SUB);
            if (!mm) break;
            run.push({ key: (mm[1] ?? mm[3]).toLowerCase(), text: mm[2] ?? mm[4] });
            j++;
          }
          if (run.length >= 2) {
            cu.stem = cu.text;
            cu.subs.push(...run);
            cu.closed = true;
            k = j;
            continue;
          }
        }
        if (cu.subs.length) break;
        if (!isContinuation(cu.text, nl, gapped)) {
          if (gapped || endsSentence(cu.text)) break;
          break;
        }
        if (taken >= 8 || cu.text.length > 900) break;
        cu.text += " " + nl;
        cu.closed = endsSentence(cu.text) && !/:\s*$/.test(cu.text);
        taken++;
        gapped = false;
        k++;
      }
      i = Math.max(k, i + 1);
      continue;
    }

    // not a question start: if it opens an answer box, everything until the next question is skipped
    if (ANSWER_WORD.test(line) || DECOR.test(line)) {
      flush();
      inZone = true;
    }
    i++;
  }
  flush();

  // un-numbered papers: every line that reads like a question is one
  if (out.length < 3 && forced !== "solved") {
    const plain = plainParse(L, opts);
    if (plain.length > out.length) return { items: plain, numbered: 0 };
  }
  return { items: out, numbered: anyNumbered };
}

/** "(a) ... (b) ... (c) ..." inside one line becomes separate parts (needs a, b in order). */
function splitInlineParts(text: string): { stem: string; parts: { key: string; text: string }[] } | null {
  const grab = (re: RegExp, first: string, second: string) => {
    const hits: { key: string; at: number; end: number }[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) hits.push({ key: m[1].toLowerCase(), at: m.index, end: m.index + m[0].length });
    if (hits.length < 2 || hits[0].key !== first || hits[1].key !== second) return null;
    return { stem: text.slice(0, hits[0].at).trim(), parts: hits.map((h, k) => ({ key: h.key, text: text.slice(h.end, hits[k + 1]?.at ?? text.length).trim() })) };
  };
  const r = grab(/(?:^|\s)\(?([a-z])[.)]\s+/gi, "a", "b") ?? grab(/(?:^|\s)\(([ivx]{1,4})\)\s+/gi, "i", "ii");
  if (!r) return null;
  const listing = /\b(short notes?|notes? on)\b/i.test(r.stem) || /(?:following|:)\s*$/i.test(r.stem);
  // options of a multiple-choice question are short: keep those together
  if (!listing && r.parts.length <= 5 && r.parts.every((p) => p.text.length <= 45 && !taskLike(p.text))) return null;
  return r;
}

/** No numbering at all: lines ending with "?", or starting with a command word, one question each. */
function plainParse(L: string[], opts: SmartOptions): ParsedItem[] {
  const out: ParsedItem[] = [];
  let chapter = "";
  let marks: number | undefined;
  let buf = "";
  const put = () => {
    const t = stripMarks(buf);
    if (t.length > 12 && looksLikeQuestion(buf)) out.push({ text: norm(t), chapter: chapter || undefined, marks: marksOf(buf) ?? marks });
    buf = "";
  };
  const ITEM = /^(?:\(?[a-z]\)|\(?[ivx]{1,4}\)|[a-z]\.|\d{1,2}[.)]|[•●▪■◆◦➢➤►▶*\-–—])\s+(\S.*)$/i;
  for (let idx = 0; idx < L.length; idx++) {
    const l = L[idx];
    if (!l) {
      put();
      continue;
    }
    if (NOISE_LINE.test(l) || DECOR.test(l) || CODEISH.test(l) || ANSWER_WORD.test(l)) {
      put();
      continue;
    }
    const ch = opts.chapterOf(l);
    if (ch) {
      put();
      chapter = ch;
      continue;
    }
    const secM = sectionMarksOf(l);
    if (secM !== undefined) {
      put();
      marks = secM || undefined;
      continue;
    }
    // "Write short notes on:" followed by short items -> one question per item
    if (/:\s*$/.test(l) && /^[A-Z]/.test(l)) {
      const items: string[] = [];
      let j = idx + 1;
      const styleOf = (t: string) => (/^[•●▪■◆◦➢➤►▶*\-–—]/.test(t) ? "b" : /^\(?[ivx]{1,4}\)/i.test(t) ? "r" : /^\(?[a-z]\)|^[a-z]\./i.test(t) ? "l" : "n");
      let style = "";
      while (j < L.length) {
        if (!L[j]) {
          j++;
          continue;
        }
        const it = L[j].match(ITEM);
        if (!it || it[1].length > 90) break;
        if (!style) style = styleOf(L[j]);
        else if (styleOf(L[j]) !== style) break;
        items.push(it[1].replace(/[.;,]\s*$/, ""));
        j++;
      }
      if (items.length >= 2) {
        put();
        for (const it of items) out.push({ text: `${stripMarks(l).replace(/:\s*$/, "")}: ${it}`, chapter: chapter || undefined, marks });
        idx = j - 1;
        continue;
      }
    }
    const b = l.match(BULLET);
    const text = b ? b[1] : l;
    const startsNew = !!b || /^[A-Z0-9("“]/.test(text);
    if (buf && !startsNew && !endsSentence(buf)) buf += " " + text;
    else if (buf && /^[a-z(&*,;]/.test(text)) buf += " " + text;
    else {
      put();
      buf = text;
    }
    if (/\?\s*$/.test(buf) || MARKS_END.test(buf)) put();
  }
  put();
  const seen = new Set<string>();
  return out.filter((q) => {
    const k = q.text.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** True when the text is a paper with the answers printed inside it. */
export function looksSolved(text: string): boolean {
  const lines = text.split(/\r?\n/);
  const hits = lines.filter((l) => /^\W{0,3}(answer|ans|solution|sol)\s*[:.\-–)]/i.test(l.trim()) || /write this in exam/i.test(l)).length;
  return hits >= 2;
}
