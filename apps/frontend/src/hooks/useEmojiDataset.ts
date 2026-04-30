import { useEffect, useMemo, useState } from 'react';
import { loadEmojiDataset, searchEmojis, type EmojiDatasetItem } from '../lib/emojiDataset';

export function useEmojiDataset(query: string, limit = 240) {
  const [rows, setRows] = useState<EmojiDatasetItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    loadEmojiDataset()
      .then((data) => {
        if (!mounted) return;
        setRows(data);
      })
      .catch(() => {
        if (!mounted) return;
        setRows([]);
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => searchEmojis(rows, query, limit), [rows, query, limit]);
  return { rows: filtered, loading };
}
