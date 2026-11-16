/**
 * A small PDF text reader for CV import. Runs in the browser (and in Node for the checks), with no
 * packages: it reads the objects, inflates streams with DecompressionStream, follows the text
 * operators and returns the lines of each page in reading order. It aims at CVs exported from Word,
 * Google Docs, Canva and browsers, not at every PDF. Nothing here leaves the device.
 */
import { headingKind } from './cv-text';

export interface TextLine {
  text: string;
  size: number;
  bold: boolean;
  page: number;
  /** Lines that came from one visual row split by a wide gap (date at the far end) share a row id. */
  row: number;
  /** The line continues the one before it: that line ran to the edge of its column and wrapped. */
  cont?: boolean;
}

type Name = { n: string };
type Ref = { r: number };
interface Dict {
  [key: string]: Val | undefined;
  // Keeps names ({n}) and references ({r}) apart from dictionaries in type checks.
  n?: undefined;
  r?: undefined;
}
type Val = number | string | boolean | null | Name | Ref | Val[] | Dict | Stream;
interface Stream {
  dict: Dict;
  raw: Uint8Array;
}
const isName = (v: unknown): v is Name => !!v && typeof v === 'object' && 'n' in (v as object);
const isRef = (v: unknown): v is Ref => !!v && typeof v === 'object' && 'r' in (v as object);
const isStream = (v: unknown): v is Stream =>
  !!v && typeof v === 'object' && 'raw' in (v as object) && 'dict' in (v as object);
const isDict = (v: unknown): v is Dict =>
  !!v && typeof v === 'object' && !Array.isArray(v) && !isName(v) && !isRef(v) && !isStream(v);

export class PdfError extends Error {}

const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set('()<>[]{}/%'.split('').map((c) => c.charCodeAt(0)));

/** Tokenizer over bytes. Strings are kept as latin1 so byte codes survive. */
class Lexer {
  i = 0;
  constructor(
    public b: Uint8Array,
    start = 0,
  ) {
    this.i = start;
  }
  skip() {
    const b = this.b;
    for (;;) {
      while (this.i < b.length && WS.has(b[this.i])) this.i++;
      if (b[this.i] === 37) {
        while (this.i < b.length && b[this.i] !== 10 && b[this.i] !== 13) this.i++;
        continue;
      }
      return;
    }
  }
  /** Returns a value, an operator ({op}) or undefined at the end. */
  next(): Val | { op: string } | undefined {
    this.skip();
    const b = this.b;
    if (this.i >= b.length) return undefined;
    const c = b[this.i];
    if (c === 47) {
      this.i++;
      let s = '';
      while (this.i < b.length && !WS.has(b[this.i]) && !DELIM.has(b[this.i])) {
        if (b[this.i] === 35 && this.i + 2 < b.length) {
          s += String.fromCharCode(parseInt(String.fromCharCode(b[this.i + 1], b[this.i + 2]), 16));
          this.i += 3;
        } else s += String.fromCharCode(b[this.i++]);
      }
      return { n: s };
    }
    if (c === 40) return this.literal();
    if (c === 60) {
      if (b[this.i + 1] === 60) {
        this.i += 2;
        const d: Dict = {};
        for (;;) {
          this.skip();
          if (b[this.i] === 62 && b[this.i + 1] === 62) {
            this.i += 2;
            return d;
          }
          if (this.i >= b.length) return d;
          const k = this.next();
          if (!isName(k)) continue;
          d[k.n] = this.value();
        }
      }
      this.i++;
      let hex = '';
      while (this.i < b.length && b[this.i] !== 62) {
        const ch = b[this.i++];
        if (!WS.has(ch)) hex += String.fromCharCode(ch);
      }
      this.i++;
      if (hex.length % 2) hex += '0';
      let s = '';
      for (let k = 0; k < hex.length; k += 2)
        s += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16) || 0);
      return s;
    }
    if (c === 91) {
      this.i++;
      const a: Val[] = [];
      for (;;) {
        this.skip();
        if (b[this.i] === 93) {
          this.i++;
          return a;
        }
        if (this.i >= b.length) return a;
        a.push(this.value());
      }
    }
    if (c === 93 || c === 62 || c === 41 || c === 123 || c === 125) {
      this.i++;
      return { op: String.fromCharCode(c) };
    }
    let s = '';
    while (this.i < b.length && !WS.has(b[this.i]) && !DELIM.has(b[this.i]))
      s += String.fromCharCode(b[this.i++]);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return parseFloat(s);
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    if (!s) {
      this.i++;
      return { op: '' };
    }
    return { op: s };
  }
  /** A value inside a dict or array: numbers followed by "g R" become references. */
  value(): Val {
    const v = this.next();
    if (typeof v === 'number' && Number.isInteger(v)) {
      const save = this.i;
      const g = this.next();
      if (typeof g === 'number') {
        const r = this.next();
        if (r && typeof r === 'object' && 'op' in r && r.op === 'R') return { r: v };
      }
      this.i = save;
    }
    if (v && typeof v === 'object' && 'op' in v) return null;
    return v === undefined ? null : (v as Val);
  }
  literal(): string {
    const b = this.b;
    this.i++;
    let depth = 1,
      s = '';
    while (this.i < b.length) {
      const c = b[this.i++];
      if (c === 92) {
        const e = b[this.i++];
        const map: Record<number, string> = {
          110: '\n',
          114: '\r',
          116: '\t',
          98: '\b',
          102: '\f',
        };
        if (map[e]) s += map[e];
        else if (e >= 48 && e <= 55) {
          let o = String.fromCharCode(e);
          for (let k = 0; k < 2 && b[this.i] >= 48 && b[this.i] <= 55; k++)
            o += String.fromCharCode(b[this.i++]);
          s += String.fromCharCode(parseInt(o, 8) & 255);
        } else if (e === 13) {
          if (b[this.i] === 10) this.i++;
        } else if (e !== 10) s += String.fromCharCode(e);
        continue;
      }
      if (c === 40) depth++;
      if (c === 41 && --depth === 0) break;
      s += String.fromCharCode(c);
    }
    return s;
  }
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      writer.write(data as unknown as BufferSource).catch(() => {});
      writer.close().catch(() => {});
      const reader = ds.readable.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          total += value.length;
        }
      } catch {
        // Trailing bytes after the compressed data are common; keep what was read.
      }
      if (total) break;
    } catch {
      /* try the next format */
    }
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

class Doc {
  objects = new Map<number, Val>();
  offsets = new Map<number, number>();
  decoded = new Map<Stream, Uint8Array>();
  constructor(public b: Uint8Array) {}
  get(v: Val | undefined, depth = 0): Val {
    if (isRef(v) && depth < 20) return this.get(this.load(v.r), depth + 1);
    return v === undefined ? null : v;
  }
  load(n: number): Val {
    if (this.objects.has(n)) return this.objects.get(n)!;
    const at = this.offsets.get(n);
    if (at === undefined) return null;
    this.objects.set(n, null);
    const v = this.parseAt(at);
    this.objects.set(n, v);
    return v;
  }
  parseAt(at: number): Val {
    const lx = new Lexer(this.b, at);
    lx.next();
    lx.next();
    lx.next(); // n g obj
    const v = lx.value();
    if (isDict(v)) {
      lx.skip();
      const word = String.fromCharCode(...this.b.subarray(lx.i, lx.i + 6));
      if (word === 'stream') {
        let s = lx.i + 6;
        if (this.b[s] === 13) s++;
        if (this.b[s] === 10) s++;
        let len = v.Length;
        if (isRef(len)) {
          const saved = this.objects.get(len.r);
          len = saved !== undefined ? saved : this.parseAt(this.offsets.get(len.r) ?? -1);
        }
        let end = typeof len === 'number' ? s + len : -1;
        const tail = end > 0 ? String.fromCharCode(...this.b.subarray(end, end + 12)) : '';
        if (end < 0 || end > this.b.length || !/^\s*endstream/.test(tail)) {
          end = indexOf(this.b, 'endstream', s);
          if (end < 0) end = this.b.length;
        }
        return { dict: v, raw: this.b.subarray(s, end) };
      }
    }
    return v;
  }
  async data(s: Stream): Promise<Uint8Array> {
    const cached = this.decoded.get(s);
    if (cached) return cached;
    let filters = this.get(s.dict.Filter);
    if (!Array.isArray(filters)) filters = filters ? [filters] : [];
    let out = s.raw;
    for (const f of filters as Val[]) {
      const name = isName(this.get(f)) ? (this.get(f) as Name).n : '';
      if (name === 'FlateDecode' || name === 'Fl') out = await inflate(out);
      else throw new PdfError('filter:' + name);
    }
    this.decoded.set(s, out);
    return out;
  }
}

function indexOf(b: Uint8Array, word: string, from: number) {
  const first = word.charCodeAt(0);
  outer: for (let i = from; i <= b.length - word.length; i++) {
    if (b[i] !== first) continue;
    for (let k = 1; k < word.length; k++) if (b[i + k] !== word.charCodeAt(k)) continue outer;
    return i;
  }
  return -1;
}

async function openDoc(bytes: Uint8Array): Promise<Doc> {
  const doc = new Doc(bytes);
  const text = latin1(bytes);
  if (!text.startsWith('%PDF') && text.indexOf('%PDF') > 1024) throw new PdfError('notpdf');
  const re = /(\d+)\s+(\d+)\s+obj\b/g;
  for (let m; (m = re.exec(text));) {
    const before = m.index ? text.charCodeAt(m.index - 1) : 32;
    if (before >= 48 && before <= 57) continue;
    // A later definition (incremental update) replaces an earlier one.
    doc.offsets.set(Number(m[1]), m.index);
  }
  if (/\/Encrypt\s/.test(text)) {
    // Owner-password-only PDFs still need decryption of every string; not supported.
    throw new PdfError('encrypted');
  }
  // Objects packed into object streams.
  for (const n of [...doc.offsets.keys()]) {
    const v = doc.load(n);
    if (!isStream(v) || !isName(v.dict.Type) || v.dict.Type.n !== 'ObjStm') continue;
    let data: Uint8Array;
    try {
      data = await doc.data(v);
    } catch {
      continue;
    }
    const count = Number(doc.get(v.dict.N)) || 0;
    const first = Number(doc.get(v.dict.First)) || 0;
    const lx = new Lexer(data);
    const pairs: [number, number][] = [];
    for (let k = 0; k < count; k++) pairs.push([Number(lx.next()), Number(lx.next())]);
    for (const [num, off] of pairs) {
      if (doc.offsets.has(num) || doc.objects.has(num)) continue;
      const l2 = new Lexer(data, first + off);
      doc.objects.set(num, l2.value());
    }
  }
  return doc;
}

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return s;
};

/* ---------- fonts ---------- */

const WIN_ANSI: Record<number, string> = {
  128: '€',
  130: '‚',
  131: 'ƒ',
  132: '„',
  133: '…',
  134: '†',
  135: '‡',
  136: 'ˆ',
  137: '‰',
  138: 'Š',
  139: '‹',
  140: 'Œ',
  142: 'Ž',
  145: '‘',
  146: '’',
  147: '“',
  148: '”',
  149: '•',
  150: '–',
  151: '—',
  152: '˜',
  153: '™',
  154: 'š',
  155: '›',
  156: 'œ',
  158: 'ž',
  159: 'Ÿ',
};
const GLYPHS: Record<string, string> = {
  space: ' ',
  bullet: '•',
  endash: '–',
  emdash: '—',
  hyphen: '-',
  period: '.',
  comma: ',',
  colon: ':',
  semicolon: ';',
  slash: '/',
  at: '@',
  parenleft: '(',
  parenright: ')',
  plus: '+',
  quoteright: '’',
  quoteleft: '‘',
  quotedblleft: '“',
  quotedblright: '”',
  bar: '|',
  ampersand: '&',
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  underscore: '_',
  numbersign: '#',
  percent: '%',
  quotesingle: "'",
  quotedbl: '"',
  question: '?',
  exclam: '!',
  fi: 'fi',
  fl: 'fl',
  periodcentered: '·',
  middot: '·',
};
function glyphName(name: string): string {
  if (GLYPHS[name]) return GLYPHS[name];
  if (/^[A-Za-z]$/.test(name)) return name;
  const u = name.match(/^uni([0-9A-F]{4})/i) || name.match(/^u([0-9A-F]{4,6})$/i);
  if (u) return String.fromCodePoint(parseInt(u[1], 16));
  return '';
}

interface Font {
  two: boolean;
  map: Map<number, string>;
  widths: Map<number, number>;
  dw: number;
  bold: boolean;
  /** Type3 fonts use their own matrix. */
  scale: number;
}

async function cmapOf(doc: Doc, v: Val, into: Map<number, string>) {
  const s = doc.get(v);
  if (!isStream(s)) return;
  const text = latin1(await doc.data(s));
  const hex = (h: string) => {
    let out = '';
    for (let i = 0; i + 4 <= h.length; i += 4)
      out += String.fromCharCode(parseInt(h.slice(i, i + 4), 16));
    if (h.length === 2) out = String.fromCharCode(parseInt(h, 16));
    return out;
  };
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g))
      into.set(parseInt(m[1], 16), hex(m[2]));
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of block[1].matchAll(
      /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]*)>|\[([^\]]*)\])/g,
    )) {
      const lo = parseInt(m[1], 16),
        hi = Math.min(parseInt(m[2], 16), lo + 0xffff);
      if (m[4] !== undefined) {
        const base = hex(m[4]);
        const last = base.charCodeAt(base.length - 1);
        for (let c = lo; c <= hi; c++)
          into.set(c, base.slice(0, -1) + String.fromCharCode(last + c - lo));
      } else {
        const items = [...(m[5] || '').matchAll(/<([0-9a-fA-F]*)>/g)];
        items.forEach((it, k) => into.set(lo + k, hex(it[1])));
      }
    }
  }
}

async function loadFont(doc: Doc, v: Val): Promise<Font> {
  const f = doc.get(v);
  const font: Font = {
    two: false,
    map: new Map(),
    widths: new Map(),
    dw: 1000,
    bold: false,
    scale: 0.001,
  };
  if (!isDict(f)) return font;
  const sub = isName(f.Subtype) ? f.Subtype.n : '';
  const base = isName(doc.get(f.BaseFont)) ? (doc.get(f.BaseFont) as Name).n : '';
  font.bold = /bold|black|heavy|semibold|demi/i.test(base);
  if (sub === 'Type0') {
    font.two = true;
    const desc = doc.get((doc.get(f.DescendantFonts) as Val[] | null)?.[0]);
    if (isDict(desc)) {
      font.dw = Number(doc.get(desc.DW)) || 1000;
      const w = doc.get(desc.W);
      if (Array.isArray(w)) {
        for (let i = 0; i < w.length;) {
          const a = Number(doc.get(w[i]));
          const next = doc.get(w[i + 1]);
          if (Array.isArray(next)) {
            next.forEach((x, k) => font.widths.set(a + k, Number(doc.get(x))));
            i += 2;
          } else {
            const z = Number(next),
              width = Number(doc.get(w[i + 2]));
            for (let c = a; c <= z && c - a < 0xffff; c++) font.widths.set(c, width);
            i += 3;
          }
        }
      }
      const fd = doc.get(desc.FontDescriptor);
      if (isDict(fd) && /bold|black|heavy|semibold/i.test(isName(fd.FontName) ? fd.FontName.n : ''))
        font.bold = true;
    }
  } else {
    const first = Number(doc.get(f.FirstChar)) || 0;
    const w = doc.get(f.Widths);
    if (Array.isArray(w)) w.forEach((x, k) => font.widths.set(first + k, Number(doc.get(x))));
    const fd = doc.get(f.FontDescriptor);
    font.dw = isDict(fd) ? Number(doc.get(fd.MissingWidth)) || 500 : 500;
    if (isDict(fd) && Number(doc.get(fd.FontWeight)) >= 600) font.bold = true;
    for (let c = 32; c < 256; c++)
      font.map.set(c, WIN_ANSI[c] ?? (c < 128 || c >= 160 ? String.fromCharCode(c) : ''));
    const enc = doc.get(f.Encoding);
    if (isDict(enc) && Array.isArray(doc.get(enc.Differences))) {
      let code = 0;
      for (const d of doc.get(enc.Differences) as Val[]) {
        const x = doc.get(d);
        if (typeof x === 'number') code = x;
        else if (isName(x)) font.map.set(code++, glyphName(x.n));
      }
    }
    if (sub === 'Type3') {
      const m = doc.get(f.FontMatrix);
      if (Array.isArray(m)) font.scale = Math.abs(Number(m[0])) || 0.001;
    }
  }
  if (f.ToUnicode) {
    const own = new Map<number, string>();
    await cmapOf(doc, f.ToUnicode, own);
    for (const [k, x] of own) font.map.set(k, x);
  }
  return font;
}

/* ---------- content streams ---------- */

interface Glyph {
  x: number;
  y: number;
  w: number;
  size: number;
  ch: string;
  bold: boolean;
}
type M = [number, number, number, number, number, number];
const mul = (a: M, b: M): M => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];
const ID: M = [1, 0, 0, 1, 0, 0];

async function runContent(
  doc: Doc,
  data: Uint8Array,
  resources: Dict,
  ctm0: M,
  out: Glyph[],
  fonts: Map<Val, Font>,
  depth: number,
) {
  const lx = new Lexer(data);
  const stack: Val[] = [];
  interface G {
    ctm: M;
    font: Font | null;
    fs: number;
    tc: number;
    tw: number;
    th: number;
    tl: number;
    rise: number;
  }
  let g: G = { ctm: ctm0, font: null, fs: 1, tc: 0, tw: 0, th: 1, tl: 0, rise: 0 };
  const saved: G[] = [];
  let tm: M = ID,
    tlm: M = ID;
  const fontDict = doc.get(resources.Font);
  const xobjects = doc.get(resources.XObject);
  const show = (s: string) => {
    const font = g.font;
    if (!font) return;
    const step = font.two ? 2 : 1;
    for (let i = 0; i < s.length; i += step) {
      const code = font.two ? (s.charCodeAt(i) << 8) | (s.charCodeAt(i + 1) || 0) : s.charCodeAt(i);
      const w0 = (font.widths.get(code) ?? font.dw) * font.scale;
      const trm = mul([g.fs * g.th, 0, 0, g.fs, 0, g.rise], mul(tm, g.ctm));
      const ch = font.map.get(code) ?? (font.two ? '' : String.fromCharCode(code));
      const adv = w0 * g.fs + g.tc + (!font.two && code === 32 ? g.tw : 0);
      const size = Math.hypot(trm[2], trm[3]);
      const scaleX = Math.hypot(trm[0], trm[1]) / (g.fs * g.th || 1);
      if (ch) out.push({ x: trm[4], y: trm[5], w: adv * g.th * scaleX, size, ch, bold: font.bold });
      tm = mul([1, 0, 0, 1, adv * g.th, 0], tm);
    }
  };
  for (;;) {
    const t = lx.next();
    if (t === undefined) break;
    if (!t || typeof t !== 'object' || !('op' in t)) {
      stack.push(t as Val);
      if (stack.length > 64) stack.shift();
      continue;
    }
    const op = t.op;
    const a = stack;
    const num = (k: number) => Number(a[a.length - k]) || 0;
    switch (op) {
      case 'q':
        saved.push({ ...g });
        break;
      case 'Q':
        if (saved.length) g = saved.pop()!;
        break;
      case 'cm':
        g.ctm = mul([num(6), num(5), num(4), num(3), num(2), num(1)], g.ctm);
        break;
      case 'BT':
        tm = ID;
        tlm = ID;
        break;
      case 'Tf': {
        const key = a[a.length - 2];
        const ref = isName(key) && isDict(fontDict) ? fontDict[key.n] : null;
        const id = isRef(ref) ? ref.r : ref;
        if (ref) {
          let f = fonts.get(id as Val);
          if (!f) {
            f = await loadFont(doc, ref);
            fonts.set(id as Val, f);
          }
          g.font = f;
        }
        g.fs = num(1);
        break;
      }
      case 'Tc':
        g.tc = num(1);
        break;
      case 'Tw':
        g.tw = num(1);
        break;
      case 'Tz':
        g.th = num(1) / 100;
        break;
      case 'TL':
        g.tl = num(1);
        break;
      case 'Ts':
        g.rise = num(1);
        break;
      case 'Td':
        tlm = mul([1, 0, 0, 1, num(2), num(1)], tlm);
        tm = tlm;
        break;
      case 'TD':
        g.tl = -num(1);
        tlm = mul([1, 0, 0, 1, num(2), num(1)], tlm);
        tm = tlm;
        break;
      case 'Tm':
        tlm = [num(6), num(5), num(4), num(3), num(2), num(1)];
        tm = tlm;
        break;
      case 'T*':
        tlm = mul([1, 0, 0, 1, 0, -g.tl], tlm);
        tm = tlm;
        break;
      case 'Tj':
        if (typeof a[a.length - 1] === 'string') show(a[a.length - 1] as string);
        break;
      case "'":
        tlm = mul([1, 0, 0, 1, 0, -g.tl], tlm);
        tm = tlm;
        if (typeof a[a.length - 1] === 'string') show(a[a.length - 1] as string);
        break;
      case '"':
        g.tw = num(3);
        g.tc = num(2);
        tlm = mul([1, 0, 0, 1, 0, -g.tl], tlm);
        tm = tlm;
        if (typeof a[a.length - 1] === 'string') show(a[a.length - 1] as string);
        break;
      case 'TJ': {
        const arr = a[a.length - 1];
        if (Array.isArray(arr))
          for (const x of arr) {
            if (typeof x === 'string') show(x);
            else if (typeof x === 'number')
              tm = mul([1, 0, 0, 1, (-x / 1000) * g.fs * g.th, 0], tm);
          }
        break;
      }
      case 'Do': {
        const key = a[a.length - 1];
        if (depth > 4 || !isName(key) || !isDict(xobjects)) break;
        const xo = doc.get(xobjects[key.n]);
        if (!isStream(xo) || !isName(xo.dict.Subtype) || xo.dict.Subtype.n !== 'Form') break;
        const m = doc.get(xo.dict.Matrix);
        const fm: M =
          Array.isArray(m) && m.length === 6 ? (m.map((x) => Number(doc.get(x))) as M) : ID;
        const res = doc.get(xo.dict.Resources);
        try {
          await runContent(
            doc,
            await doc.data(xo),
            isDict(res) ? res : resources,
            mul(fm, g.ctm),
            out,
            fonts,
            depth + 1,
          );
        } catch {
          /* skip a form that cannot be read */
        }
        break;
      }
      case 'ID': {
        // Inline image data: skip to EI.
        let i = lx.i + 1;
        while (
          i < data.length - 2 &&
          !(
            WS.has(data[i - 1]) &&
            data[i] === 69 &&
            data[i + 1] === 73 &&
            (WS.has(data[i + 2]) || i + 2 >= data.length)
          )
        )
          i++;
        lx.i = i + 2;
        break;
      }
    }
    stack.length = 0;
  }
}

async function pageList(doc: Doc): Promise<{ page: Dict; res: Dict; box: number[] }[]> {
  let root: Val = null;
  for (const n of doc.offsets.keys()) {
    const v = doc.load(n);
    if (isDict(v) && isName(v.Type) && v.Type.n === 'Catalog') root = v;
  }
  if (!root)
    for (const [, v] of doc.objects)
      if (isDict(v) && isName(v.Type) && v.Type.n === 'Catalog') root = v;
  const pages: { page: Dict; res: Dict; box: number[] }[] = [];
  const seen = new Set<Val>();
  const walk = (node: Val, res: Dict, box: number[]) => {
    const n = doc.get(node);
    if (!isDict(n) || seen.has(n) || pages.length > 30) return;
    seen.add(n);
    const r = doc.get(n.Resources);
    const mb = doc.get(n.MediaBox);
    const own = isDict(r) ? r : res;
    const b = Array.isArray(mb) ? mb.map((x) => Number(doc.get(x))) : box;
    const kids = doc.get(n.Kids);
    if (Array.isArray(kids)) for (const k of kids) walk(k, own, b);
    else pages.push({ page: n, res: own, box: b });
  };
  if (isDict(root)) walk(root.Pages ?? null, {}, [0, 0, 612, 792]);
  if (!pages.length)
    for (const [, v] of doc.objects)
      if (isDict(v) && isName(v.Type) && v.Type.n === 'Page') walk(v, {}, [0, 0, 612, 792]);
  return pages;
}

/* ---------- layout ---------- */

const HEB = /[֐-׿]/;
const LTR_CHAR = /[A-Za-z0-9À-ɏ]/;

/** Glyphs are placed on the page in visual order. Hebrew lines are turned back into logical order. */
export function visualToLogical(s: string): string {
  const rev = [...s].reverse();
  const out: string[] = [];
  const mirror: Record<string, string> = {
    '(': ')',
    ')': '(',
    '[': ']',
    ']': '[',
    '{': '}',
    '}': '{',
    '<': '>',
    '>': '<',
  };
  for (let i = 0; i < rev.length;) {
    if (LTR_CHAR.test(rev[i])) {
      let j = i;
      // An LTR run: letters/digits joined by in-word punctuation and single spaces between LTR words.
      while (
        j < rev.length &&
        (LTR_CHAR.test(rev[j]) ||
          (/[.,:/@\-_+&'’%#–]/.test(rev[j]) && j + 1 < rev.length && LTR_CHAR.test(rev[j + 1])) ||
          (rev[j] === ' ' &&
            j + 1 < rev.length &&
            LTR_CHAR.test(rev[j + 1]) &&
            !HEB.test(rev[j + 1])))
      )
        j++;
      out.push(...rev.slice(i, j).reverse());
      i = j;
    } else {
      out.push(mirror[rev[i]] ?? rev[i]);
      i++;
    }
  }
  return out.join('');
}

interface Seg {
  glyphs: Glyph[];
  bullet: boolean;
  x0: number;
  x1: number;
  y: number;
  size: number;
  row: number;
  /** Set when several pieces were joined (a heading wrapped over two lines). */
  text?: string;
}

function rowsOf(glyphs: Glyph[]): Glyph[][] {
  const sorted = [...glyphs].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: { y: number; size: number; g: Glyph[] }[] = [];
  for (const gl of sorted) {
    const row = rows.find(
      (r) => Math.abs(r.y - gl.y) <= Math.max(1.5, Math.min(r.size, gl.size) * 0.35),
    );
    if (row) {
      row.g.push(gl);
      row.size = Math.max(row.size, gl.size);
    } else rows.push({ y: gl.y, size: gl.size, g: [gl] });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => r.g.sort((a, b) => a.x - b.x));
}

function segmentsOf(row: Glyph[], rowId: number): Seg[] {
  const segs: Seg[] = [];
  let cur: Glyph[] = [];
  let bullet = false;
  const flush = () => {
    const g = cur.filter((x) => x.ch.trim());
    if (g.length) {
      const size = Math.max(...g.map((x) => x.size));
      segs.push({
        glyphs: cur,
        bullet,
        x0: g[0].x,
        x1: Math.max(...g.map((x) => x.x + x.w)),
        y: g[0].y,
        size,
        row: rowId,
      });
    }
    cur = [];
    bullet = false;
  };
  let lastEnd = -Infinity;
  for (const gl of row) {
    // Icon fonts (private use area): a bullet or a rating star. Kept out of the geometry.
    if (/[\uE000-\uF8FF]/.test(gl.ch)) {
      if (!cur.some((x) => x.ch.trim())) bullet = true;
      continue;
    }
    if (cur.some((x) => x.ch.trim()) && gl.ch.trim()) {
      const gap = gl.x - lastEnd;
      if (gap > Math.max(gl.size, 4) * 1.6) flush();
    }
    // Fake bold draws the same glyph twice at nearly the same place.
    const prev = cur[cur.length - 1];
    if (prev && prev.ch === gl.ch && Math.abs(prev.x - gl.x) < gl.size * 0.15) continue;
    cur.push(gl);
    if (gl.ch.trim()) lastEnd = Math.max(gl.x + gl.w, gl.x);
  }
  flush();
  return segs;
}

function segText(seg: Seg): string {
  if (seg.text !== undefined) return seg.text;
  let s = seg.bullet ? '• ' : '';
  let lastEnd: number | null = null;
  let lastSpace = false;
  for (const gl of seg.glyphs) {
    if (!gl.ch.trim()) {
      if (s && !lastSpace) {
        s += ' ';
        lastSpace = true;
      }
      if (lastEnd !== null) lastEnd = Math.max(lastEnd, gl.x + gl.w);
      continue;
    }
    if (lastEnd !== null && !lastSpace && !s.endsWith(' ') && gl.x - lastEnd > gl.size * 0.18)
      s += ' ';
    s += gl.ch;
    lastSpace = false;
    lastEnd = gl.x + gl.w;
  }
  return s.replace(/\s+/g, ' ').trim();
}

const DATEISH = /\b(19|20)\d{2}\b|^\s*(present|current|today|היום|כיום|הווה)\s*$/i;

/** Finds a vertical gap that splits the page into two independent columns (sidebar layouts). */
function findGutter(segs: Seg[], width: number): number | null {
  if (segs.length < 12) return null;
  let best: { x: number; score: number } | null = null;
  for (let x = width * 0.18; x <= width * 0.82; x += 2) {
    const left = segs.filter((s) => s.x1 <= x);
    const right = segs.filter((s) => s.x0 >= x);
    if (left.length < 5 || right.length < 5) continue;
    const top = Math.min(Math.max(...left.map((s) => s.y)), Math.max(...right.map((s) => s.y)));
    const bottom = Math.max(Math.min(...left.map((s) => s.y)), Math.min(...right.map((s) => s.y)));
    if (top - bottom < 120) continue;
    const crossing = segs.filter(
      (s) => s.x0 < x && s.x1 > x && s.y <= top + 2 && s.y >= bottom - 2,
    );
    if (crossing.length) continue;
    // A column of dates beside the entries is a table, not a sidebar.
    const dateShare = (side: Seg[]) =>
      side.filter((s) => DATEISH.test(segText(s))).length / side.length;
    if (dateShare(left) > 0.45 || dateShare(right) > 0.45) continue;
    const score = Math.min(left.length, right.length);
    if (!best || score > best.score) best = { x, score };
  }
  return best ? best.x : null;
}

/**
 * Layouts with the section headings in a narrow column beside the content ("Experience" on the
 * left, or on the right in Hebrew). The headings are moved in front of the content they label,
 * and a heading that wraps over two lines is joined.
 */
function sideHeadings(
  segs: Seg[],
  rtl: boolean,
  text: (s: Seg) => string,
  fixed: number | null,
): { segs: Seg[]; x: number } | null {
  if (!segs.length) return null;
  const xs = segs.flatMap((s) => [s.x0, s.x1]);
  const lo = Math.min(...xs),
    hi = Math.max(...xs),
    w = hi - lo;
  const known = segs.filter((s) => headingKind(text(s)));
  if (fixed === null && (segs.length < 8 || known.length < 2)) return null;
  // The name and contact lines above the first heading may span the page.
  const top = known.length ? Math.max(...known.map((s) => s.y)) + 1 : Infinity;
  const cuts: number[] = [];
  if (fixed !== null) cuts.push(fixed);
  else for (let k = 0.04; k <= 0.3; k += 0.01) cuts.push(rtl ? hi - w * k : lo + w * k);
  for (const x of cuts) {
    const out: Seg[] = [];
    const side: Seg[] = [];
    let ok = true;
    for (const s of segs) {
      const inside = rtl ? s.x0 >= x : s.x1 <= x;
      const outside = rtl ? s.x1 <= x : s.x0 >= x;
      if (outside) {
        out.push(s);
        continue;
      }
      if (inside) {
        (s.y > top ? out : side).push(s);
        continue;
      }
      // Split a piece that crosses the line where its glyphs leave a real gap (not inside a word).
      const g = s.glyphs;
      const at = g.findIndex(
        (gl, i) =>
          i > 0 &&
          gl.x - (g[i - 1].x + g[i - 1].w) >= gl.size * 0.25 &&
          g[i - 1].x + g[i - 1].w <= x + 0.5 &&
          gl.x >= x - 0.5,
      );
      const a = at > 0 ? { ...s, glyphs: g.slice(0, at), x1: g[at - 1].x + g[at - 1].w } : null;
      const b = at > 0 ? { ...s, glyphs: g.slice(at), x0: g[at].x, bullet: false } : null;
      const sidePart = rtl ? b : a;
      const rest = rtl ? a : b;
      // Above the first heading only a heading may be split off (the name line stays whole).
      if (!sidePart || !rest || (s.y > top && !headingKind(text(sidePart)))) {
        if (s.y > top) {
          out.push(s);
          continue;
        }
        ok = false;
        break;
      }
      side.push(sidePart);
      out.push(rest);
    }
    if (!ok) continue;
    if (fixed === null) {
      if (side.length < 3 || out.length < side.length * 2) continue;
      const words = side.every((s) => text(s).split(/\s+/).length <= 3);
      const titled = side.filter((s) => headingKind(text(s))).length;
      if (!words || titled < 2 || titled < side.length * 0.45) continue;
    } else if (side.some((s) => text(s).split(/\s+/).length > 3)) return null;
    // Join a heading with the piece right under it ("Military" / "Service").
    side.sort((p, q) => q.y - p.y);
    const merged: Seg[] = [];
    for (const s of side) {
      const prev = merged[merged.length - 1];
      if (prev && prev.y - s.y < s.size * 1.8 && !headingKind(text(s)))
        merged[merged.length - 1] = { ...prev, text: text(prev) + ' ' + text(s) };
      else merged.push({ ...s, text: text(s) });
    }
    return { segs: [...out, ...merged], x };
  }
  return null;
}

export async function pdfLines(bytes: Uint8Array): Promise<TextLine[]> {
  const doc = await openDoc(bytes);
  const pages = await pageList(doc);
  if (!pages.length) throw new PdfError('nopages');
  const fonts = new Map<Val, Font>();
  const perPage: { segs: Seg[]; width: number }[] = [];
  let rowId = 0;
  let heb = 0,
    lat = 0;
  for (const { page, res, box } of pages.slice(0, 10)) {
    const glyphs: Glyph[] = [];
    let contents = doc.get(page.Contents);
    if (!Array.isArray(contents)) contents = contents ? [contents] : [];
    const parts: Uint8Array[] = [];
    for (const c of contents as Val[]) {
      const s = doc.get(c);
      if (isStream(s)) {
        try {
          parts.push(await doc.data(s));
        } catch {
          /* unreadable part */
        }
      }
    }
    const total = parts.reduce((n, p) => n + p.length + 1, 0);
    const data = new Uint8Array(total);
    let o = 0;
    for (const p of parts) {
      data.set(p, o);
      data[o + p.length] = 10;
      o += p.length + 1;
    }
    await runContent(doc, data, res, ID, glyphs, fonts, 0);
    for (const gl of glyphs) {
      if (HEB.test(gl.ch)) heb++;
      else if (/[A-Za-z]/.test(gl.ch)) lat++;
    }
    const segs: Seg[] = [];
    for (const row of rowsOf(glyphs.filter((gl) => gl.size > 2)))
      segs.push(...segmentsOf(row, rowId++));
    perPage.push({ segs, width: (box[2] || 612) - (box[0] || 0) });
  }
  const rtlDoc = heb > lat;
  const lines: TextLine[] = [];
  const logical = (s: Seg) => {
    if (s.text !== undefined) return s.text;
    const text = segText(s);
    const h = (text.match(/[\u0590-\u05FF]/g) || []).length;
    const l = (text.match(/[A-Za-z]/g) || []).length;
    return h && (rtlDoc || h >= l) ? visualToLogical(text) : text;
  };
  let headingCut: number | null = null;
  perPage.forEach(({ segs: pageSegs, width }, pageIndex) => {
    const x0 = Math.min(...pageSegs.map((s) => s.x0), 0);
    const sh = sideHeadings(pageSegs, rtlDoc, logical, headingCut);
    if (sh) headingCut = sh.x;
    const segs = sh ? sh.segs : pageSegs;
    // With headings beside the content there is one column of text.
    const gutter = sh
      ? null
      : findGutter(
          segs.map((s) => ({ ...s, x0: s.x0 - x0, x1: s.x1 - x0 })),
          width,
        );
    let ordered: Seg[];
    let columns: Seg[][] = [segs];
    // Rows run top to bottom; within a row, in reading direction.
    const byY = (a: Seg, b: Seg) => a.row - b.row || (rtlDoc ? b.x0 - a.x0 : a.x0 - b.x0);
    if (gutter === null) ordered = [...segs].sort(byY);
    else {
      const gx = gutter + x0;
      const left = segs.filter((s) => s.x1 <= gx + 1);
      const right = segs.filter((s) => s.x0 >= gx - 1 && !left.includes(s));
      const full = segs.filter((s) => !left.includes(s) && !right.includes(s));
      const isHeading = (s: Seg) => !!headingKind(logical(s));
      // Everything above the first section heading (name, contact) is the page header.
      const headings = segs.filter(isHeading);
      const colTop = headings.length
        ? Math.max(...headings.map((s) => s.y)) - 1
        : Math.max(...[...left, ...right].map((s) => s.y));
      const head = segs.filter((s) => s.y > colTop + 1);
      const inCols = (side: Seg[]) => side.filter((s) => !head.includes(s)).sort(byY);
      const wide = (side: Seg[]) => side.reduce((n, s) => n + (s.x1 - s.x0) * s.glyphs.length, 0);
      const [main, side] = wide(left) >= wide(right) ? [left, right] : [right, left];
      // A column that starts with the name and contact details before its first heading.
      const pre = (col: Seg[]) => {
        const c = inCols(col);
        const first = c.findIndex(isHeading);
        return first > 0 ? c.slice(0, first) : [];
      };
      const sidePre = pre(side),
        mainPre = pre(main);
      // Text above the first heading in either column (name, contact, an untitled summary) comes
      // first; then the side column, then the main one, which may continue on the next page.
      ordered = [
        ...head.sort(byY),
        ...sidePre,
        ...mainPre,
        ...inCols(side).filter((s) => !sidePre.includes(s)),
        ...inCols(main).filter((s) => !mainPre.includes(s)),
        ...inCols(full),
      ];
      columns = [head, side, main, full];
    }
    // Wrapped lines: the line before ran to the edge of its column.
    const cont = new Set<Seg>();
    for (const col of columns) {
      if (!col.length) continue;
      const cmin = Math.min(...col.map((s) => s.x0)),
        cmax = Math.max(...col.map((s) => s.x1)),
        cw = cmax - cmin || 1;
      const sorted = [...col].sort(byY);
      for (let i = 1; i < sorted.length; i++) {
        const a = sorted[i - 1],
          b = sorted[i];
        if (a.row === b.row || b.bullet || a.text !== undefined || b.text !== undefined) continue;
        const gap = a.y - b.y;
        if (gap <= 0 || gap > 1.75 * Math.max(a.size, b.size)) continue;
        if (Math.abs(a.size - b.size) > 0.6) continue;
        // Same weight where the line breaks: the end of this line and the start of the next.
        const ink = (s: Seg) => s.glyphs.filter((g) => g.ch.trim());
        const endA = rtlDoc ? ink(a)[0] : ink(a)[ink(a).length - 1];
        const startB = rtlDoc ? ink(b)[ink(b).length - 1] : ink(b)[0];
        if (!endA || !startB || endA.bold !== startB.bold) continue;
        const sameRowOthers = sorted.filter((s) => s.row === a.row && s !== a);
        if (sameRowOthers.length) continue;
        // The first word of the next line would not have fitted at the end of this one.
        const bg = b.glyphs.filter((g) => g.ch !== '');
        const word = (rtlDoc ? [...bg].reverse() : bg).findIndex((g) => !g.ch.trim());
        const wordW = (
          word < 0 ? bg : rtlDoc ? [...bg].reverse().slice(0, word) : bg.slice(0, word)
        ).reduce((n, g) => n + g.w, 0);
        const room = rtlDoc ? a.x0 - cmin : cmax - a.x1;
        const filled = room <= cw * 0.12 || room < wordW + b.size * 0.3;
        const aligned = rtlDoc
          ? Math.abs(a.x1 - b.x1) <= 3 * b.size && b.x1 <= a.x1 + b.size
          : Math.abs(a.x0 - b.x0) <= 3 * b.size && b.x0 >= a.x0 - b.size;
        const ta = logical(a);
        if (filled && aligned && !/[.!?]$/.test(ta) && !headingKind(ta) && !headingKind(logical(b)))
          cont.add(b);
      }
    }
    for (const s of ordered) {
      const text = logical(s);
      if (!text) continue;
      const glyphs = s.glyphs.filter((g) => g.ch.trim());
      lines.push({
        text,
        size: Math.round(s.size * 10) / 10,
        bold: glyphs.filter((g) => g.bold).length > glyphs.length / 2,
        page: pageIndex,
        row: s.row,
        ...(cont.has(s) ? { cont: true } : {}),
      });
    }
  });
  return lines;
}
