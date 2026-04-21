import React, { createContext, useContext, useState, useCallback } from 'react';
import { TAGS as INITIAL_TAGS } from '../data/tags';
import type { Tag } from '../data/tags';

interface TagsContextType {
  tags: Tag[];
  addTag: (label: string, customColor?: string, customDotColor?: string, hex?: string) => Tag;
  deleteTag: (id: string) => void;
  updateTag: (id: string, updates: Partial<Tag>) => void;
  getTagById: (id: string) => Tag | undefined;
}

const TagsContext = createContext<TagsContextType | undefined>(undefined);

export function TagsProvider({ children }: { children: React.ReactNode }) {
  const [tags, setTags] = useState<Tag[]>(INITIAL_TAGS);

  const addTag = useCallback((label: string, customColor?: string, customDotColor?: string, hex?: string) => {
    const newTag: Tag = {
      id: `t-${Date.now()}`,
      label,
      color: customColor || 'bg-white/10 text-white border-white/20',
      dotColor: customDotColor || 'bg-white',
      hex
    };
    setTags(prev => [...prev, newTag]);
    return newTag;
  }, []);

  const deleteTag = useCallback((id: string) => {
    setTags(prev => prev.filter(t => t.id !== id));
  }, []);

  const updateTag = useCallback((id: string, updates: Partial<Tag>) => {
    setTags(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  }, []);

  const getTagById = useCallback((id: string) => {
    return tags.find(t => t.id === id);
  }, [tags]);

  return (
    <TagsContext.Provider value={{ tags, addTag, deleteTag, updateTag, getTagById }}>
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
