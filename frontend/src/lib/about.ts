export type UpdateCategory = 'Features' | 'Improvements' | 'Fixes';

export interface AppUpdateEntry {
  id: string;
  title: string;
  description: string;
  date: string;
  category?: UpdateCategory;
}

export const DEVELOPER_NAME = 'Shreyansh Pathak';
export const DEVELOPER_ROLE = 'DEVELOPER · TASKBOARD';
export const DEVELOPER_DESCRIPTION =
  'Designed and developed with a focus on productivity, study workflows, and consistency.';
export const DEVELOPER_AVATAR_ALT = 'Shreyansh Pathak — TASKBOARD developer';
export const DEVELOPER_REPO_URL = 'https://github.com/shreyanshio/taskboard';

/**
 * Permanent HTTPS Google profile photo URL for Shreyansh Pathak
 * (e.g. https://lh3.googleusercontent.com/...).
 * Leave empty to render the developer initials fallback ("SP").
 * Never populate this from the currently signed-in visitor's profile.
 */
export const DEVELOPER_AVATAR_URL =
  'https://lh3.googleusercontent.com/a/ACg8ocL1Fyeg477dBq3UT2AlBjR8VFr1Mu4yWIx3alnQGNKN0YqkmUl2=s96-c';

/**
 * Verified application updates and release notes.
 * Leave empty when no curated update entries are published; never add fabricated records.
 */
export const APP_UPDATES: readonly AppUpdateEntry[] = [];

function parsePublicationTimestamp(dateStr: string): number {
  const ts = Date.parse(dateStr);
  return Number.isFinite(ts) ? ts : Number.NEGATIVE_INFINITY;
}

/**
 * Single normalization pipeline for updates:
 * - Drops incomplete entries lacking id or title
 * - Deduplicates by id (keeping the first occurrence)
 * - Sorts newest-first by actual publication date without NaN comparator bugs
 */
export function normalizeUpdates(entries: readonly AppUpdateEntry[]): AppUpdateEntry[] {
  const seenIds = new Set<string>();
  const unique: AppUpdateEntry[] = [];

  for (const entry of entries) {
    const id = entry.id.trim();
    const title = entry.title.trim();
    if (!id || !title || seenIds.has(id)) continue;
    seenIds.add(id);
    unique.push({
      ...entry,
      id,
      title,
      description: entry.description.trim(),
      date: entry.date.trim(),
    });
  }

  return unique.sort(
    (a, b) => parsePublicationTimestamp(b.date) - parsePublicationTimestamp(a.date),
  );
}
