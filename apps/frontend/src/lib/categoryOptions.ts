import type { Category } from '../api/categoryService';

export interface CategoryOption {
  id: string;
  label: string;
  emoji: string;
  cls: string;
  parentLabel?: string;
}

export function getCategoryDisplayLabel(option: CategoryOption): string {
  return option.parentLabel ? `${option.parentLabel} > ${option.label}` : option.label;
}

export function flattenCategoryOptions(categories: Category[], parentLabel?: string): CategoryOption[] {
  return categories.flatMap((category) => {
    const current: CategoryOption = {
      id: category.id,
      label: category.name,
      emoji: category.emoji || '🏷️',
      cls: category.colorClass || 'bg-white/[0.05] text-white/80',
      parentLabel,
    };

    return [
      current,
      ...flattenCategoryOptions(category.subcategories ?? [], category.name),
    ];
  });
}