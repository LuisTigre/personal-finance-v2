export interface EmojiDatasetItem {
  emoji: string;
  name: string;
  group: string;
  subgroup: string;
  keywords: string[];
}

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
      .then((rows: EmojiDatasetItem[]) => rows.filter((row) => row.emoji && row.name));
  }
  return datasetPromise;
}

export function searchEmojis(rows: EmojiDatasetItem[], query: string, limit = 240): EmojiDatasetItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return rows.slice(0, limit);
  }

  const queryTokens = q.split(/\s+/).filter(Boolean);
  const filtered = rows.filter((row) => {
    const haystack = `${row.name} ${row.group} ${row.subgroup} ${row.keywords.join(' ')}`.toLowerCase();
    return queryTokens.every((token) => haystack.includes(token));
  });

  return filtered.slice(0, limit);
}
