/**
 * Rough token count for pasted text, without shipping a tokenizer.
 *
 * Modern BPE tokenizers average about 4 characters per token for English,
 * keep common short words as one token, split numbers into groups of about
 * three digits, and give most punctuation its own token. Scripts without
 * spaces between words (Chinese, Japanese, Korean, Myanmar, Thai) use far
 * more tokens per character. The result is an estimate: real counts differ
 * by provider, typically within about 20%.
 */

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/;
// Scripts that BPE vocabularies cover thinly: each character costs ~1 token or more.
const DENSE_SCRIPT = /[฀-๿က-႟ꩠ-ꩿঀ-৿ऀ-ॿ஀-௿]/;

export type TokenEstimate = {
  tokens: number;
  characters: number;
  words: number;
};

export function estimateTokens(text: string): TokenEstimate {
  const characters = [...text].length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  if (!characters) return { tokens: 0, characters: 0, words: 0 };

  let tokens = 0;
  // Words (letters incl. accents), digit runs, runs of other symbols
  const pieces = text.match(/\p{L}[\p{L}\p{M}']*|\p{N}+|[^\s\p{L}\p{N}]+/gu) ?? [];

  for (const piece of pieces) {
    const first = piece[0];
    if (/\p{N}/u.test(first)) {
      tokens += Math.ceil(piece.length / 3);
    } else if (CJK.test(first)) {
      // CJK runs: roughly one token per character
      tokens += [...piece].length;
    } else if (DENSE_SCRIPT.test(first)) {
      // Myanmar, Thai, Indic scripts: often more than one token per character
      tokens += Math.ceil([...piece].length * 1.2);
    } else if (/\p{L}/u.test(first)) {
      const len = [...piece].length;
      // Common words up to ~7 letters are usually a single token
      tokens += len <= 7 ? 1 : Math.ceil(len / 6);
    } else {
      // Punctuation: common pairs like ");" or "=>" often merge into one token
      tokens += Math.ceil([...piece].length / 2);
    }
  }

  // Line breaks usually cost a token each
  tokens += (text.match(/\n/g) ?? []).length;

  return { tokens: Math.max(1, Math.round(tokens)), characters, words };
}
