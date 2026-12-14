import { foldText } from './financeEmojis';

export interface EmojiDatasetItem {
  emoji: string;
  name: string;
  group: string;
  subgroup: string;
  keywords: string[];
}

const SKIN_TONE = /[\u{1F3FB}-\u{1F3FF}]/u;

let datasetPromise: Promise<EmojiDatasetItem[]> | null = null;

export async function loadEmojiDataset(): Promise<EmojiDatasetItem[]> {
  if (!datasetPromise) {
    datasetPromise = fetch('/data/emojis.json')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load emoji dataset: ${response.status}`);
        }
        return response.json();
      })
      // Skin-tone copies of the same emoji fill most of the list; keep the plain one.
      .then((rows: EmojiDatasetItem[]) => rows.filter((row) => row.emoji && row.name && !SKIN_TONE.test(row.emoji)));
  }
  return datasetPromise;
}

export function searchEmojis(rows: EmojiDatasetItem[], query: string, limit = 240): EmojiDatasetItem[] {
  const q = foldText(query.trim());
  if (!q) {
    // Browsing: country flags only come up when searched for.
    return rows.filter((row) => row.group !== 'Flags').slice(0, limit);
  }

  const queryTokens = q.split(/\s+/).filter(Boolean);
  const filtered = rows.filter((row) => {
    const haystack = foldText(`${row.name} ${row.group} ${row.subgroup} ${row.keywords.join(' ')}`);
    return queryTokens.every((token) => haystack.includes(token));
  });

  return filtered.slice(0, limit);
}
