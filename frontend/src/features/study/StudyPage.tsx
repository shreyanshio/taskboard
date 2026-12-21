import * as React from 'react';
import { motion } from 'motion/react';
import { BookOpen, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { PomodoroCard } from '@/components/study/PomodoroCard';
import { StudySessionHistoryCard } from '@/components/study/StudySessionHistoryCard';
import { StudyStudioCard } from '@/components/study/StudyStudioCard';
import { LiveStudyTotalText } from '@/components/study/StudyTimerWidget';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { Skeleton } from '@/components/ui/Skeleton';
import { Dialog } from '@/components/ui/Dialog';
import { useStudyHistoryQuery } from '@/hooks/useTaskBoardData';
import { useStudyStore } from '@/stores/study.store';
import { cn, formatDuration, formatTimerClock } from '@/lib/utils';
import type { StudySubject } from '@/types';

interface SubjectRowProps {
  subject: StudySubject;
  isSelected: boolean;
  onSelect: (id: string | number) => void;
}

/**
 * Isolated subject row subscribing to live elapsed seconds only when this
 * specific subject is actively running, preventing StudyPage re-renders.
 */
const SubjectTimerRow = React.memo(function SubjectTimerRow({
  subject,
  isSelected,
  onSelect,
}: SubjectRowProps) {
  const isRunning = useStudyStore((s) =>
    Boolean(s.activeTimer && String(s.activeTimer.subject_id) === String(subject.id)),
  );
  const liveSecs = useStudyStore((s) =>
    s.activeTimer && String(s.activeTimer.subject_id) === String(subject.id)
      ? s.baseSecsOnStart + Math.max(0, s.nowEpoch - s.liveAnchorEpoch)
      : subject.secs,
  );
  const maxSubjSecs = useStudyStore((s) => {
    const vals = s.subjects.map((sub) =>
      s.activeTimer && String(s.activeTimer.subject_id) === String(sub.id)
        ? s.baseSecsOnStart + Math.max(0, s.nowEpoch - s.liveAnchorEpoch)
        : sub.secs,
    );
    return Math.max(...vals, 1);
  });
  const toggleSubject = useStudyStore((s) => s.toggleSubject);
  const resetSubject = useStudyStore((s) => s.resetSubject);
  const deleteSubject = useStudyStore((s) => s.deleteSubject);
  const renameSubject = useStudyStore((s) => s.renameSubject);

  const pct = Math.round((liveSecs / maxSubjSecs) * 100);

  return (
    <motion.div
      layout="position"
      onClick={() => onSelect(subject.id)}
      className={cn(
        'cursor-pointer px-4 py-3.5 transition-colors',
        isRunning
          ? 'bg-[var(--accent-soft)]'
          : isSelected
            ? 'bg-[var(--elevated-hover)]'
            : 'bg-[var(--surface)] hover:bg-[var(--elevated-hover)]/60',
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-offset-1 ring-offset-[var(--surface)]"
          style={{
            backgroundColor: subject.color,
            boxShadow: isRunning ? `0 0 0 3px ${subject.color}33` : undefined,
          }}
        />
        <input
          defaultValue={subject.name}
          onClick={(e) => e.stopPropagation()}
          onBlur={(e) => {
            if (e.target.value.trim() && e.target.value.trim() !== subject.name) {
              void renameSubject(subject.id, e.target.value);
            }
          }}
          aria-label={`Subject name for ${subject.name}`}
          className="min-w-0 flex-1 rounded-[6px] bg-transparent px-1.5 py-0.5 text-sm font-medium text-[var(--ink)] focus:bg-[var(--bg)] focus:outline-none"
        />
        <span
          className={cn(
            'font-mono-tech text-xs font-semibold tabular-nums',
            isRunning ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]',
          )}
        >
          {formatTimerClock(liveSecs)}
        </span>
        <div className="flex items-center gap-1">
          <IconButton
            type="button"
            size="sm"
            variant={isRunning ? 'voltage' : 'secondary'}
            onClick={(e) => {
              e.stopPropagation();
              void toggleSubject(subject.id);
            }}
            aria-label={isRunning ? `Pause ${subject.name}` : `Start ${subject.name}`}
          >
            {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </IconButton>
          <IconButton
            type="button"
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              void resetSubject(subject.id);
            }}
            aria-label={`Reset ${subject.name}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton
            type="button"
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              void deleteSubject(subject.id);
            }}
            aria-label={`Delete ${subject.name}`}
            className="hover:text-[var(--danger)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>
      <ProgressIndicator value={pct} customColor={subject.color} height="thin" className="mt-2.5" />
    </motion.div>
  );
});

export function StudyPage() {
  const subjects = useStudyStore((s) => s.subjects);
  const activeSubjectId = useStudyStore((s) => s.activeTimer?.subject_id ?? null);
  const addSubject = useStudyStore((s) => s.addSubject);
  const resetAll = useStudyStore((s) => s.resetAll);

  const {
    data: history = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useStudyHistoryQuery();

  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string | number | null>(null);
  const [newSubjectName, setNewSubjectName] = React.useState('');
  const [confirmResetAll, setConfirmResetAll] = React.useState(false);

  const effectiveSelectedSubjectId = React.useMemo(() => {
    if (activeSubjectId !== null) return activeSubjectId;
    if (
      selectedSubjectId !== null &&
      subjects.some((s) => String(s.id) === String(selectedSubjectId))
    ) {
      return selectedSubjectId;
    }
    return subjects[0]?.id ?? null;
  }, [activeSubjectId, selectedSubjectId, subjects]);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await addSubject(newSubjectName);
    setNewSubjectName('');
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Focus & Duration"
          title={
            <>
              Focus <span className="text-[var(--ink-secondary)]">&amp; Study.</span>
            </>
          }
          subtitle="Measure time per subject, protect uninterrupted blocks, and track daily history."
          actions={
            <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-right shadow-[var(--shadow-xs)]">
              <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                Logged Today
              </div>
              <div className="font-mono-tech text-lg font-semibold text-[var(--ink)]">
                <LiveStudyTotalText />
              </div>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.42fr_1fr]">
          {/* Carbon Primary Focus Studio + Subject Ledger */}
          <div className="space-y-6 min-w-0">
            <StudyStudioCard selectedSubjectId={effectiveSelectedSubjectId} />

            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Subjects</h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Select a subject to focus, rename inline, or toggle its timer
                  </p>
                </div>
                {subjects.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmResetAll(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset day
                  </Button>
                )}
              </div>

              <form onSubmit={handleAddSubject} className="mb-4 flex gap-2">
                <Input
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  aria-label="New subject name"
                  placeholder="Add subject (e.g. Organic Chemistry, Calculus)…"
                  maxLength={40}
                />
                <Button type="submit" disabled={!newSubjectName.trim()}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </form>

              {subjects.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="h-5 w-5" />}
                  title="No subjects configured"
                  description="Add up to 10 subjects to organize and measure your study hours."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)]">
                  {subjects.map((subj) => (
                    <SubjectTimerRow
                      key={subj.id}
                      subject={subj}
                      isSelected={String(selectedSubjectId) === String(subj.id)}
                      onSelect={setSelectedSubjectId}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Pomodoro Focus & Recorded Session History */}
          <div className="space-y-6 min-w-0">
            <PomodoroCard />

            <StudySessionHistoryCard />

            <Card className="p-5">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Daily Totals</h2>
              <p className="mb-3 text-xs text-[var(--ink-secondary)]">
                Daily totals saved to your account
              </p>
              {historyLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : historyError ? (
                <ErrorState
                  title="Could not load history"
                  description="Your study history could not be loaded right now."
                  onRetry={() => void refetchHistory()}
                  className="py-6"
                />
              ) : history.length === 0 ? (
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                  No past study sessions recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {history.slice(0, 7).map((row) => {
                    const subjList = Object.values(row.subjects || {}).filter(
                      (s) => (s?.secs || 0) > 0,
                    );
                    const total = row.total_secs ?? subjList.reduce((a, s) => a + (s.secs || 0), 0);
                    return (
                      <div key={row.date} className="py-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono-tech font-medium text-[var(--ink)]">
                            {row.date}
                          </span>
                          <span className="font-mono-tech font-semibold text-[var(--ink)]">
                            {formatDuration(total)}
                          </span>
                        </div>
                        {subjList.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {subjList.slice(0, 4).map((s) => (
                              <span
                                key={s.name}
                                className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border)] bg-[var(--surface-secondary)]/55 px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--ink-secondary)]"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: s.color || 'var(--steel)' }}
                                />
                                {s.name} · {formatDuration(s.secs)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      <Dialog
        open={confirmResetAll}
        onClose={() => setConfirmResetAll(false)}
        title="Reset today's timers"
        description="This sets today's subject timers back to 00:00."
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmResetAll(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={async () => {
              await resetAll();
              setConfirmResetAll(false);
            }}
          >
            Reset all
          </Button>
        </div>
      </Dialog>
    </PageTransition>
  );
}
