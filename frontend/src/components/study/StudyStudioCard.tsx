import { motion } from 'motion/react';
import { Play, Square } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { MOTION_EASE } from '@/lib/motion';
import { cn, formatTimerClock } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

interface StudyStudioCardProps {
  selectedSubjectId: string | number | null;
}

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
    <Card variant="carbon" className="p-7 text-center">
      <div className="mb-3 flex items-center justify-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-0.5 font-mono-tech text-[10px] tracking-[0.12em] uppercase',
            isFocusedRunning
              ? 'border-[#D6F25A]/45 bg-[#D6F25A]/15 text-[#D6F25A]'
              : 'border-[#333D47] bg-[#1D2329] text-[#9CA7B1]',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              isFocusedRunning ? 'bg-[#D6F25A]' : 'bg-[#69757F]',
            )}
          />
          {isFocusedRunning ? 'Active Session' : focusedSubject ? 'Standby' : 'No Subject'}
        </span>
        {syncing && <span className="font-mono-tech text-[10px] text-[#9CA7B1]">Syncing…</span>}
      </div>

      <div className="relative my-4 flex items-center justify-center">
        <svg width="212" height="212" viewBox="0 0 212 212" aria-hidden="true">
          <circle
            cx="106"
            cy="106"
            r={studyRingR}
            fill="none"
            stroke="#252C33"
            strokeWidth="6.5"
          />
          <motion.circle
            cx="106"
            cy="106"
            r={studyRingR}
            fill="none"
            stroke="#D6F25A"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={studyRingC}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.35, ease: MOTION_EASE }}
            transform="rotate(-90 106 106)"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-5">
          <span className="font-mono-tech text-[38px] font-medium tracking-tight tabular-nums text-[#F1F3ED]">
            {formatTimerClock(focusedSecs)}
          </span>
          <span className="mt-1 max-w-[160px] truncate text-xs text-[#9CA7B1]">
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
              'inline-flex h-10.5 items-center gap-2 rounded-[var(--radius-control)] px-5 text-sm font-semibold transition-all active:scale-[0.98]',
              isFocusedRunning
                ? 'bg-[#D6F25A] text-[#111418] hover:brightness-95'
                : 'border border-[#3C4650] bg-[#252C33] text-[#F1F3ED] hover:border-[#D6F25A]/60',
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
