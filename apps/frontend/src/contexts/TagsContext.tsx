import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Tag } from '../data/tags';
import { createTag as createTagApi, deleteTag as deleteTagApi, listTags, updateTag as updateTagApi } from '../api/tagService';
import { useEnvironment } from './EnvironmentContext';
import { useAuth } from './AuthContext';

interface TagsContextType {
  tags: Tag[];
  loading: boolean;
  addTag: (label: string, customColor?: string, customDotColor?: string, hex?: string) => Promise<Tag | null>;
  deleteTag: (id: string) => Promise<void>;
  updateTag: (id: string, updates: Partial<Tag>) => Promise<void>;
  getTagById: (id: string) => Tag | undefined;
  reloadTags: () => Promise<void>;
}

const TagsContext = createContext<TagsContextType | undefined>(undefined);

export function TagsProvider({ children }: { children: React.ReactNode }) {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(false);
  const { currentEnvironmentId } = useEnvironment();
  const { isAuthenticated, loading: authLoading } = useAuth();

  const reloadTags = useCallback(async () => {
    if (!currentEnvironmentId || !isAuthenticated) {
      setTags([]);
      return;
    }

    setLoading(true);
    try {
      const data = await listTags(currentEnvironmentId);
      setTags(
        data.map((tag) => ({
          id: tag.id,
          label: tag.label,
          color: tag.color || 'bg-white/10 text-white border-white/20',
          dotColor: tag.dotColor || 'bg-white',
          hex: tag.hex || undefined,
        })),
      );
    } catch (error) {
      console.error('Failed to load tags:', error);
      setTags([]);
    } finally {
      setLoading(false);
    }
  }, [currentEnvironmentId, isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    void reloadTags();
  }, [authLoading, reloadTags]);

  const addTag = useCallback(async (label: string, customColor?: string, customDotColor?: string, hex?: string) => {
    if (!currentEnvironmentId) return null;

    const created = await createTagApi(currentEnvironmentId, {
      label,
      color: customColor,
      dotColor: customDotColor,
      hex,
    });

    const newTag: Tag = {
      id: created.id,
      label: created.label,
      color: created.color || customColor || 'bg-white/10 text-white border-white/20',
      dotColor: created.dotColor || customDotColor || 'bg-white',
      hex: created.hex || hex,
    };

    setTags((prev) => [...prev, newTag].sort((a, b) => a.label.localeCompare(b.label)));
    return newTag;
  }, [currentEnvironmentId]);

  const deleteTag = useCallback(async (id: string) => {
    if (!currentEnvironmentId) return;
    await deleteTagApi(currentEnvironmentId, id);
    setTags(prev => prev.filter(t => t.id !== id));
  }, [currentEnvironmentId]);

  const updateTag = useCallback(async (id: string, updates: Partial<Tag>) => {
    if (!currentEnvironmentId) return;

    const updated = await updateTagApi(currentEnvironmentId, id, {
      label: updates.label,
      color: updates.color,
      dotColor: updates.dotColor,
      hex: updates.hex,
    });

    setTags(prev => prev
      .map(t => t.id === id ? {
        ...t,
        label: updated.label,
        color: updated.color || t.color,
        dotColor: updated.dotColor || t.dotColor,
        hex: updated.hex || undefined,
      } : t)
      .sort((a, b) => a.label.localeCompare(b.label)));
  }, [currentEnvironmentId]);

  const getTagById = useCallback((id: string) => {
    return tags.find(t => t.id === id);
  }, [tags]);

  return (
    <TagsContext.Provider value={{ tags, loading, addTag, deleteTag, updateTag, getTagById, reloadTags }}>
      {children}
    </TagsContext.Provider>
  );
}

export function useTags() {
  const context = useContext(TagsContext);
  if (context === undefined) {
    throw new Error('useTags must be used within a TagsProvider');
  }
  return context;
}
