import * as React from 'react';
import { motion } from 'motion/react';
import { BookOpen, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { PageTransition } from '@/components/shared/PageTransition';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { PomodoroCard } from '@/components/study/PomodoroCard';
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

export function StudyPage() {
  const subjects = useStudyStore((s) => s.subjects);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const addSubject = useStudyStore((s) => s.addSubject);
  const renameSubject = useStudyStore((s) => s.renameSubject);
  const deleteSubject = useStudyStore((s) => s.deleteSubject);
  const resetSubject = useStudyStore((s) => s.resetSubject);
  const resetAll = useStudyStore((s) => s.resetAll);
  const toggleSubject = useStudyStore((s) => s.toggleSubject);
  const nowEpoch = useStudyStore((s) => (s.activeTimer ? s.nowEpoch : 0));
  const getLiveSubjectSeconds = useStudyStore((s) => s.getLiveSubjectSeconds);

  void nowEpoch;

  const {
    data: history = [],
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useStudyHistoryQuery();

  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string | number | null>(null);
  const [newSubjectName, setNewSubjectName] = React.useState('');
  const [confirmResetAll, setConfirmResetAll] = React.useState(false);

  React.useEffect(() => {
    if (activeTimer?.subject_id) {
      setSelectedSubjectId(activeTimer.subject_id);
    } else if (!selectedSubjectId && subjects.length > 0) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [activeTimer?.subject_id, subjects, selectedSubjectId]);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await addSubject(newSubjectName);
    setNewSubjectName('');
  };

  const maxSubjSecs = Math.max(...subjects.map((s) => getLiveSubjectSeconds(s)), 1);

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Focus & Duration"
          title={
            <>
              Study <em className="italic">Studio.</em>
            </>
          }
          actions={
            <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-right shadow-[var(--shadow-xs)]">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                Logged Today
              </div>
              <div className="font-mono-tech text-lg font-semibold text-[var(--ember)]">
                <LiveStudyTotalText />
              </div>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Deep Forest Primary Focus Studio + Subject Ledger */}
          <div className="space-y-6">
            <StudyStudioCard selectedSubjectId={selectedSubjectId} />

            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-xl font-normal text-[var(--ink)]">Subjects</h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Select a subject or toggle its timer directly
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
                  {subjects.map((subj) => {
                    const running = Boolean(
                      activeTimer && String(activeTimer.subject_id) === String(subj.id),
                    );
                    const liveSecs = getLiveSubjectSeconds(subj);
                    const pct = Math.round((liveSecs / maxSubjSecs) * 100);
                    return (
                      <motion.div
                        key={subj.id}
                        layout="position"
                        onClick={() => setSelectedSubjectId(subj.id)}
                        className={cn(
                          'cursor-pointer px-4 py-3 transition-colors',
                          running
                            ? 'bg-[var(--sage-soft)]/70'
                            : String(selectedSubjectId) === String(subj.id)
                              ? 'bg-[var(--elevated-hover)]'
                              : 'bg-[var(--surface)] hover:bg-[var(--elevated-hover)]/60',
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: subj.color }}
                          />
                          <input
                            defaultValue={subj.name}
                            onClick={(e) => e.stopPropagation()}
                            onBlur={(e) => {
                              if (e.target.value.trim() && e.target.value.trim() !== subj.name) {
                                void renameSubject(subj.id, e.target.value);
                              }
                            }}
                            aria-label={`Subject name for ${subj.name}`}
                            className="min-w-0 flex-1 rounded-[6px] px-1.5 py-0.5 text-sm font-medium focus:bg-[var(--bg)] focus:outline-none"
                          />
                          <span
                            className={cn(
                              'font-mono-tech text-xs font-medium tabular-nums',
                              running ? 'text-[var(--ember)]' : 'text-[var(--ink-secondary)]',
                            )}
                          >
                            {formatTimerClock(liveSecs)}
                          </span>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <IconButton
                              type="button"
                              size="sm"
                              variant={running ? 'ember' : 'secondary'}
                              onClick={() => void toggleSubject(subj.id)}
                              aria-label={running ? `Stop ${subj.name}` : `Start ${subj.name}`}
                            >
                              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            </IconButton>
                            <IconButton
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void resetSubject(subj.id)}
                              aria-label={`Reset ${subj.name}`}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </IconButton>
                            <IconButton
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void deleteSubject(subj.id)}
                              aria-label={`Delete ${subj.name}`}
                              className="hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </IconButton>
                          </div>
                        </div>
                        <ProgressIndicator
                          value={pct}
                          customColor={subj.color}
                          height="thin"
                          className="mt-2"
                        />
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Pomodoro Focus & Recorded Session History */}
          <div className="space-y-6">
            <PomodoroCard />

            <Card className="p-5">
              <h2 className="font-editorial text-lg font-normal text-[var(--ink)]">Recorded History</h2>
              <p className="mb-3 text-xs text-[var(--ink-secondary)]">Daily totals from your account</p>
              {historyLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-8" />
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
                  {history.slice(0, 6).map((row) => {
                    const total =
                      row.total_secs ??
                      Object.values(row.subjects || {}).reduce((a, s) => a + (s.secs || 0), 0);
                    return (
                      <div key={row.date} className="flex items-center justify-between py-2.5 text-xs">
                        <span className="font-mono-tech text-[var(--ink-secondary)]">{row.date}</span>
                        <span className="font-mono-tech font-semibold text-[var(--moss)]">
                          {formatDuration(total)}
                        </span>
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
