import * as React from 'react';
import { useStudyStore } from '@/stores/study.store';
import type { StudySubject } from '@/types';

export interface LiveStudySubject extends StudySubject {
  liveSecs: number;
}

/**
 * Returns study subjects with live elapsed seconds computed from the server-anchored
 * `liveAnchorEpoch` (avoiding post-reload double counting and avoiding 1s full-page ticks).
 */
export function useLiveSubjects(): LiveStudySubject[] {
  const subjects = useStudyStore((s) => s.subjects);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const baseSecsOnStart = useStudyStore((s) => s.baseSecsOnStart);
  const liveAnchorEpoch = useStudyStore((s) => s.liveAnchorEpoch);

  const [snapshotEpoch, setSnapshotEpoch] = React.useState(() => Math.floor(Date.now() / 1000));

  React.useEffect(() => {
    if (!activeTimer) return;
    const timer = window.setTimeout(() => {
      setSnapshotEpoch(Math.floor(Date.now() / 1000));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTimer, baseSecsOnStart, liveAnchorEpoch]);

  return React.useMemo(
    () =>
      subjects.map((s) => ({
        ...s,
        liveSecs:
          activeTimer && String(activeTimer.subject_id) === String(s.id)
            ? baseSecsOnStart + Math.max(0, snapshotEpoch - liveAnchorEpoch)
            : s.secs,
      })),
    [subjects, activeTimer, baseSecsOnStart, liveAnchorEpoch, snapshotEpoch],
  );
}
