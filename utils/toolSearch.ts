import { TOOLS, type Tool } from '../config/tools';
import { TOOL_SEARCH_TERMS } from '../config/toolSearchTerms';

export interface ToolSearchResult {
  tool: Tool;
  // Why the tool matched, when its name alone does not make that obvious.
  note?: string;
}

export interface ToolSearchResults {
  results: ToolSearchResult[];
  // False when no tool matches every word and these are only the closest ones.
  isExact: boolean;
}

const STOP_WORDS = new Set(
  'a an the to i my for of in from into with how do is and want need'.split(' ')
);

function toWords(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9#.+]+/).filter(Boolean);
}

export function getSearchWords(query: string): string[] {
  const words = toWords(query);
  const meaningful = words.filter((word) => !STOP_WORDS.has(word));
  return meaningful.length > 0 ? meaningful : words;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length]!;
}

const SEARCH_INDEX = TOOLS.map((tool) => ({
  tool,
  nameWords: toWords(tool.name),
  termWords: TOOL_SEARCH_TERMS[tool.id] ?? [],
  textWords: toWords(`${tool.description} ${tool.category}`),
}));

type IndexEntry = (typeof SEARCH_INDEX)[number];

// Best match for one word: name, then alternative terms, then description, then typos.
function scoreWord(entry: IndexEntry, word: string): { score: number; note?: string } {
  if (entry.nameWords.includes(word)) return { score: 10 };
  const term = entry.termWords.find((candidate) => candidate === word);
  if (term) return { score: 8, note: `Matches “${term}”` };
  if (entry.nameWords.some((candidate) => candidate.startsWith(word))) return { score: 7 };
  // Lets verbs find the tools named after them: generate → generator, minify → minifier.
  if (word.length > 5 && entry.nameWords.some((candidate) => candidate.startsWith(word.slice(0, -1)))) return { score: 6 };
  if (word.length > 2) {
    const partialTerm = entry.termWords.find((candidate) => candidate.startsWith(word));
    if (partialTerm) return { score: 6, note: `Matches “${partialTerm}”` };
  }
  if (word.length > 1 && entry.textWords.some((candidate) => candidate.startsWith(word))) return { score: 3 };
  if (word.length > 3) {
    const allowedEdits = word.length > 6 ? 2 : 1;
    const similar = [...entry.nameWords, ...entry.termWords].find(
      (candidate) =>
        candidate.length > 3 &&
        Math.abs(candidate.length - word.length) <= 1 &&
        editDistance(candidate, word) <= allowedEdits
    );
    if (similar) return { score: 3, note: `Close to “${similar}”` };
  }
  return { score: 0 };
}

export function searchTools(query: string): ToolSearchResults {
  const words = getSearchWords(query);
  if (words.length === 0) return { results: [], isExact: true };

  const scored = SEARCH_INDEX.map((entry) => {
    const matches = words.map((word) => scoreWord(entry, word));
    return {
      tool: entry.tool,
      note: matches.find((match) => match.note)?.note,
      matchedWords: matches.filter((match) => match.score > 0).length,
      // Shorter names win ties, and external apps rank below the site's own tools.
      score:
        matches.reduce((total, match) => total + match.score, 0) -
        entry.nameWords.length * 0.1 -
        (entry.tool.external ? 2 : 0),
    };
  });

  const mostMatched = Math.max(...scored.map((item) => item.matchedWords));
  if (mostMatched === 0) return { results: [], isExact: true };

  const candidates = scored.filter((item) => item.matchedWords === mostMatched);
  const bestScore = Math.max(...candidates.map((item) => item.score));

  return {
    isExact: mostMatched === words.length,
    results: candidates
      .filter((item) => !item.tool.external || item.score > bestScore / 2)
      .sort((a, b) => b.score - a.score)
      .map(({ tool, note }) => ({ tool, note })),
  };
}

export function describeResultCount({ results, isExact }: ToolSearchResults): string {
  if (!isExact) return 'No exact match. Closest tools';
  return results.length === 1 ? '1 tool' : `${results.length} tools`;
}
