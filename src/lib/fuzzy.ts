// Spelling-tolerant matching for every search box. Two layers:
//  1. `squash` folds spellings people mix up in Indian place and builder names
//     (Kharadi/Karadi, Hinjewadi/Hinjawadi, Wakad/Vakad, Lodhaa/Lodha, Baaner/Baner);
//  2. a small edit distance absorbs the remaining typos (one slip in a short
//     word, two in a long one), also against the start of a word while typing.

/** Lower-case, accents and punctuation gone, look-alike spellings folded together. */
export function squash(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/([bcdgjkpst])h/g, '$1') // kh→k, bh→b, dh→d, th→t, sh→s, ph→p, ch→c
    .replace(/f/g, 'p')
    .replace(/w/g, 'v')
    .replace(/[cq]/g, 'k')
    .replace(/z/g, 'j')
    .replace(/y/g, 'i')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/([a-z])\1+/g, '$1') // double letters
    .trim();
}

/** Edits allowed for a typed word of this length. */
const allowance = (len: number) => (len <= 3 ? 0 : len <= 5 ? 1 : 2);

/** Optimal-string-alignment distance (swapped neighbours count as one), giving up past `max`. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2]! + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length]!;
}

/** How well one typed word fits one word of the text: 0 = starts it, higher = looser; null = no. */
function wordScore(token: string, word: string): number | null {
  if (word.startsWith(token)) return 0;
  if (token.length >= 3 && word.includes(token)) return 0.5;
  const max = allowance(token.length);
  if (!max) return null;
  const whole = editDistance(token, word, max);
  // While typing, the word is often unfinished: compare with the word's start too.
  const start = word.length > token.length ? editDistance(token, word.slice(0, token.length), max) : max + 1;
  const d = Math.min(whole, start);
  return d <= max ? 1 + d : null;
}

/**
 * How well `query` fits `text` — lower is better, null means it doesn't. Every
 * typed word must fit some word of the text (or the text run together, for
 * "lodhaopulus" vs "Lodha Opulus").
 */
export function fuzzyScore(query: string, text: string, ignore?: ReadonlySet<string>): number | null {
  const q = squash(query);
  if (!q) return 0;
  const t = squash(text);
  if (!t) return null;
  if (t.includes(q)) return t.startsWith(q) ? -2 : -1;
  const tokens = q.split(' ').filter((w) => w && !ignore?.has(w));
  if (!tokens.length) return 0;
  const words = t.split(' ');
  const joined = t.replace(/ /g, '');
  let total = 0;
  for (const token of tokens) {
    let best: number | null = null;
    for (const w of words) {
      const s = wordScore(token, w);
      if (s !== null && (best === null || s < best)) best = s;
      if (best === 0) break;
    }
    if (best === null && token.length >= 6) best = wordScore(token, joined);
    if (best === null) return null;
    total += best;
  }
  return total / tokens.length;
}

export const fuzzyMatch = (query: string, text: string, ignore?: ReadonlySet<string>) => fuzzyScore(query, text, ignore) !== null;
