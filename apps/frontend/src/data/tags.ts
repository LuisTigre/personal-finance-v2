export type Tag = {
  id: string;
  label: string;
  color: string; // Tailwind color class
  dotColor: string; // Tailwind bg color class
  hex?: string; // Optional hex code for custom colors
};

export const TAGS: Tag[] = [
  { id: 't1', label: 'Personal',      color: 'bg-[#ff3b30]/10 text-[#ff3b30] border-[#ff3b30]/20', dotColor: 'bg-[#ff3b30]' },
  { id: 't2', label: 'Work',          color: 'bg-[#007aff]/10 text-[#007aff] border-[#007aff]/20', dotColor: 'bg-[#007aff]' },
  { id: 't3', label: 'Reimbursable',  color: 'bg-[#34c759]/10 text-[#34c759] border-[#34c759]/20', dotColor: 'bg-[#34c759]' },
  { id: 't4', label: 'Tax Deductible',color: 'bg-[#ff9500]/10 text-[#ff9500] border-[#ff9500]/20', dotColor: 'bg-[#ff9500]' },
  { id: 't5', label: 'Vacation',      color: 'bg-[#5856d6]/10 text-[#5856d6] border-[#5856d6]/20', dotColor: 'bg-[#5856d6]' },
  { id: 't6', label: 'Gift',          color: 'bg-[#ff2d55]/10 text-[#ff2d55] border-[#ff2d55]/20', dotColor: 'bg-[#ff2d55]' },
];
