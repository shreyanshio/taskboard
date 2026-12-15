import { BookOpen, Briefcase, HeartPulse, Home, Tag } from 'lucide-react';

export const CATEGORY_META: Record<
  string,
  { label: string; Icon: typeof BookOpen }
> = {
  study: { label: 'Study', Icon: BookOpen },
  work: { label: 'Work', Icon: Briefcase },
  personal: { label: 'Personal', Icon: Home },
  health: { label: 'Health', Icon: HeartPulse },
  other: { label: 'Other', Icon: Tag },
};

export function CategoryBadgeContent({ category }: { category: string }) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.other;
  const Icon = meta.Icon;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="h-3 w-3" strokeWidth={1.85} />
      <span>{meta.label}</span>
    </span>
  );
}
