import { motion } from 'motion/react';
import { Play, Square } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { MOTION_EASE } from '@/lib/motion';
import { cn, formatTimerClock } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

interface StudyStudioCardProps {
  selectedSubjectId: string | number | null;
}

/**
 * Isolated Deep Forest Study Timer studio ring so 1-second timer updates
 * re-render only this studio card rather than the entire StudyPage.
 */
export function StudyStudioCard({ selectedSubjectId }: StudyStudioCardProps) {
  const subjects = useStudyStore((s) => s.subjects);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const syncing = useStudyStore((s) => s.syncing);
  const nowEpoch = useStudyStore((s) => (s.activeTimer ? s.nowEpoch : 0));
  const toggleSubject = useStudyStore((s) => s.toggleSubject);
  const getLiveSubjectSeconds = useStudyStore((s) => s.getLiveSubjectSeconds);

  void nowEpoch;

  const focusedSubject =
    subjects.find((s) => String(s.id) === String(activeTimer?.subject_id ?? selectedSubjectId)) ??
    subjects[0] ??
    null;
  const focusedSecs = focusedSubject ? getLiveSubjectSeconds(focusedSubject) : 0;
  const isFocusedRunning = Boolean(
    focusedSubject && activeTimer && String(activeTimer.subject_id) === String(focusedSubject.id),
  );

  const studyGoalSecs = 7200;
  const studyRingPct = Math.min((focusedSecs / studyGoalSecs) * 100, 100);
  const studyRingR = 86;
  const studyRingC = 2 * Math.PI * studyRingR;
  const dashOffset = studyRingC * (1 - studyRingPct / 100);

  return (
    <Card variant="forest" className="p-7 text-center">
      <div className="mb-3 flex items-center justify-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-0.5 font-mono-tech text-[10px] tracking-[0.14em] uppercase',
            isFocusedRunning
              ? 'border-[#D58B68]/45 bg-[#D58B68]/15 text-[#E0A282]'
              : 'border-[#365645] bg-[#213C30] text-[#A5B29F]',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              isFocusedRunning ? 'bg-[#D58B68]' : 'bg-[#A5B29F]',
            )}
          />
          {isFocusedRunning ? 'Active Session' : focusedSubject ? 'Standby' : 'No Subject'}
        </span>
        {syncing && <span className="font-mono-tech text-[10px] text-[#A5B29F]">Syncing…</span>}
      </div>

      <div className="relative my-4 flex items-center justify-center">
        <svg width="212" height="212" viewBox="0 0 212 212" aria-hidden="true">
          <circle
            cx="106"
            cy="106"
            r={studyRingR}
            fill="none"
            stroke="#29493A"
            strokeWidth="6"
          />
          <motion.circle
            cx="106"
            cy="106"
            r={studyRingR}
            fill="none"
            stroke="#A5B29F"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={studyRingC}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.35, ease: MOTION_EASE }}
            transform="rotate(-90 106 106)"
          />
          <circle cx="106" cy="20" r="3.5" fill="#B87554" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-5">
          <span className="font-mono-tech text-[38px] font-medium tracking-tight tabular-nums text-[#FCFAF5]">
            {formatTimerClock(focusedSecs)}
          </span>
          <span className="mt-1 max-w-[160px] truncate text-xs text-[#A5B29F]">
            {focusedSubject ? focusedSubject.name : 'Add a subject below'}
          </span>
        </div>
      </div>

      {focusedSubject && (
        <div className="mt-2 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleSubject(focusedSubject.id)}
            className={cn(
              'inline-flex h-10.5 items-center gap-2 rounded-[var(--radius-control)] px-5 text-sm font-medium transition-all active:scale-[0.98] hover:-translate-y-[0.5px]',
              isFocusedRunning
                ? 'border border-[#D58B68]/50 bg-[#D58B68] text-[#101914]'
                : 'bg-[#FCFAF5] text-[#192F25] hover:bg-[#EFEAE0]',
            )}
          >
            {isFocusedRunning ? (
              <>
                <Square className="h-3.5 w-3.5" /> Stop session
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Start {focusedSubject.name}
              </>
            )}
          </button>
        </div>
      )}
    </Card>
  );
}
