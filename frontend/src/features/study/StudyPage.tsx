import * as React from 'react';
import { motion } from 'motion/react';
import { BookOpen, Pause, Play, Plus, RotateCcw, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Dialog } from '@/components/ui/Dialog';
import { useStudyHistoryQuery } from '@/hooks/useTaskBoardData';
import { useStudyStore } from '@/stores/study.store';
import { formatDuration, formatTimerClock } from '@/lib/utils';

const POMODORO_PRESETS = [
  { label: '25m Focus', mins: 25 },
  { label: '45m Deep', mins: 45 },
  { label: '90m Block', mins: 90 },
  { label: '5m Break', mins: 5 },
  { label: '15m Break', mins: 15 },
];

export function StudyPage() {
  const {
    subjects,
    activeTimer,
    syncing,
    addSubject,
    renameSubject,
    deleteSubject,
    resetSubject,
    resetAll,
    toggleSubject,
    getLiveSubjectSeconds,
    getTodayTotalSeconds,
  } = useStudyStore();

  const { data: history = [] } = useStudyHistoryQuery();
  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string | number | null>(null);
  const [newSubjectName, setNewSubjectName] = React.useState('');
  const [confirmResetAll, setConfirmResetAll] = React.useState(false);

  // Pomodoro state
  const [pomPresetMins, setPomPresetMins] = React.useState(25);
  const [pomLeft, setPomLeft] = React.useState(25 * 60);
  const [pomStatus, setPomStatus] = React.useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [pomSessions, setPomSessions] = React.useState(0);
  const [pomFocusSecs, setPomFocusSecs] = React.useState(0);

  React.useEffect(() => {
    if (activeTimer?.subject_id) {
      setSelectedSubjectId(activeTimer.subject_id);
    } else if (!selectedSubjectId && subjects.length > 0) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [activeTimer?.subject_id, subjects, selectedSubjectId]);

  React.useEffect(() => {
    if (pomStatus !== 'running') return;
    const id = window.setInterval(() => {
      setPomFocusSecs((s) => s + 1);
      setPomLeft((prev) => {
        if (prev <= 1) {
          setPomStatus('done');
          setPomSessions((c) => c + 1);
          toast.success('Pomodoro session complete!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomStatus]);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await addSubject(newSubjectName);
    setNewSubjectName('');
  };

  const todayTotal = getTodayTotalSeconds();
  const maxSubjSecs = Math.max(...subjects.map((s) => getLiveSubjectSeconds(s)), 1);

  const focusedSubject =
    subjects.find((s) => String(s.id) === String(activeTimer?.subject_id ?? selectedSubjectId)) ??
    subjects[0] ??
    null;
  const focusedSecs = focusedSubject ? getLiveSubjectSeconds(focusedSubject) : 0;
  const isFocusedRunning = Boolean(
    focusedSubject && activeTimer && String(activeTimer.subject_id) === String(focusedSubject.id),
  );

  // 2-hour visual goal ring for active subject
  const studyGoalSecs = 7200;
  const studyRingPct = Math.min((focusedSecs / studyGoalSecs) * 100, 100);
  const studyRingR = 82;
  const studyRingC = 2 * Math.PI * studyRingR;

  const pomTotalSecs = pomPresetMins * 60;
  const pomPct = pomTotalSecs > 0 ? (pomLeft / pomTotalSecs) * 100 : 0;
  const pomRingR = 62;
  const pomRingC = 2 * Math.PI * pomRingR;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold">Study Workspace</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Calm, distraction-free subject tracking with cross-device cloud sync.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-right">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Today&apos;s Study Total
              </div>
              <div className="font-display text-lg font-extrabold text-[var(--mint)] tabular-nums">
                {formatDuration(todayTotal)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
          {/* Primary Minimalist Study Timer + Subjects */}
          <div className="space-y-6">
            <Card className="flex flex-col items-center p-7 text-center">
              <div className="mb-2 flex items-center gap-2">
                <Badge variant={isFocusedRunning ? 'mint' : 'default'}>
                  {isFocusedRunning ? 'Active Session' : focusedSubject ? 'Ready' : 'No Subject'}
                </Badge>
                {syncing && <span className="text-[11px] text-[var(--text-muted)]">Syncing…</span>}
              </div>

              <div className="relative my-4 flex items-center justify-center">
                <svg width="204" height="204" viewBox="0 0 200 200">
                  <circle
                    cx="100"
                    cy="100"
                    r={studyRingR}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r={studyRingR}
                    fill="none"
                    stroke={isFocusedRunning ? 'var(--mint)' : 'var(--indigo)'}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(studyRingPct / 100) * studyRingC} ${studyRingC}`}
                    transform="rotate(-90 100 100)"
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
                  <span className="font-display text-4xl font-extrabold tracking-tight tabular-nums">
                    {formatTimerClock(focusedSecs)}
                  </span>
                  <span className="mt-1 max-w-[140px] truncate text-xs font-semibold text-[var(--text-secondary)]">
                    {focusedSubject ? focusedSubject.name : 'Add a subject below'}
                  </span>
                </div>
              </div>

              {focusedSubject && (
                <div className="mt-2 flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant={isFocusedRunning ? 'secondary' : 'primary'}
                    onClick={() => void toggleSubject(focusedSubject.id)}
                  >
                    {isFocusedRunning ? (
                      <>
                        <Square className="h-3.5 w-3.5" /> Stop Session
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" /> Start {focusedSubject.name}
                      </>
                    )}
                  </Button>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold">Subjects</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Select a subject to focus or switch active timers
                  </p>
                </div>
                {subjects.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmResetAll(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Today
                  </Button>
                )}
              </div>

              <form onSubmit={handleAddSubject} className="mb-4 flex gap-2">
                <Input
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="Add subject (e.g. Physics, Algorithms)…"
                  maxLength={40}
                />
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </form>

              {subjects.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="h-6 w-6" />}
                  title="No subjects yet"
                  description="Add up to 10 subjects to track your daily study hours."
                />
              ) : (
                <div className="space-y-2.5">
                  {subjects.map((subj) => {
                    const running = Boolean(
                      activeTimer && String(activeTimer.subject_id) === String(subj.id),
                    );
                    const liveSecs = getLiveSubjectSeconds(subj);
                    const pct = Math.round((liveSecs / maxSubjSecs) * 100);
                    return (
                      <motion.div
                        key={subj.id}
                        layout
                        onClick={() => setSelectedSubjectId(subj.id)}
                        className={`cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                          running
                            ? 'border-[var(--mint)] bg-[var(--mint-soft)]/30'
                            : String(selectedSubjectId) === String(subj.id)
                              ? 'border-[var(--indigo)]/60 bg-[var(--elevated)]/70'
                              : 'border-[var(--border)] bg-[var(--elevated)]/40'
                        }`}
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
                            aria-label="Subject name"
                            className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 text-sm font-semibold focus:bg-[var(--bg)] focus:outline-none"
                          />
                          <span
                            className={`font-display text-sm font-extrabold tabular-nums ${
                              running ? 'text-[var(--mint)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {formatTimerClock(liveSecs)}
                          </span>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button
                              type="button"
                              size="icon"
                              variant={running ? 'mint' : 'secondary'}
                              onClick={() => void toggleSubject(subj.id)}
                              aria-label={running ? `Stop ${subj.name}` : `Start ${subj.name}`}
                            >
                              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => void resetSubject(subj.id)}
                              aria-label={`Reset ${subj.name}`}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => void deleteSubject(subj.id)}
                              aria-label={`Delete ${subj.name}`}
                              className="hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: subj.color }}
                          />
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Pomodoro Focus */}
          <div className="space-y-6">
            <Card className="flex flex-col items-center justify-between p-6 text-center">
              <div>
                <h3 className="font-display text-base font-bold">Pomodoro Focus</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Structured deep-work and break intervals
                </p>
              </div>

              <div className="relative my-6 flex items-center justify-center">
                <svg width="152" height="152" viewBox="0 0 144 144">
                  <circle
                    cx="72"
                    cy="72"
                    r={pomRingR}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r={pomRingR}
                    fill="none"
                    stroke="var(--indigo)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${(pomPct / 100) * pomRingC} ${pomRingC}`}
                    transform="rotate(-90 72 72)"
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-3xl font-extrabold tabular-nums">
                    {formatTimerClock(pomLeft)}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">
                    {pomStatus === 'running' ? 'Focusing' : pomStatus}
                  </span>
                </div>
              </div>

              <div className="mb-5 flex flex-wrap justify-center gap-1.5">
                {POMODORO_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    disabled={pomStatus === 'running'}
                    onClick={() => {
                      setPomPresetMins(p.mins);
                      setPomLeft(p.mins * 60);
                      setPomStatus('idle');
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      pomPresetMins === p.mins
                        ? 'border-[var(--indigo)] bg-[var(--indigo-soft)] text-[var(--indigo)]'
                        : 'border-[var(--border)] bg-[var(--elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex w-full items-center justify-center gap-2">
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => {
                    if (pomStatus === 'idle' || pomStatus === 'done') {
                      setPomLeft(pomPresetMins * 60);
                      setPomStatus('running');
                    } else if (pomStatus === 'running') {
                      setPomStatus('paused');
                    } else {
                      setPomStatus('running');
                    }
                  }}
                >
                  {pomStatus === 'running' ? (
                    <>
                      <Pause className="h-4 w-4" /> Pause
                    </>
                  ) : pomStatus === 'paused' ? (
                    <>
                      <Play className="h-4 w-4" /> Resume
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" /> Start
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label="Reset Pomodoro"
                  onClick={() => {
                    setPomStatus('idle');
                    setPomLeft(pomPresetMins * 60);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>

              <div className="mt-4 flex gap-3 text-xs text-[var(--text-secondary)]">
                <span>
                  Sessions: <strong className="text-[var(--text-primary)]">{pomSessions}</strong>
                </span>
                <span>·</span>
                <span>
                  Focus: <strong className="text-[var(--text-primary)]">{formatDuration(pomFocusSecs)}</strong>
                </span>
              </div>
            </Card>

            {/* Historical Study Sessions */}
            <Card className="p-5">
              <h3 className="font-display text-base font-bold">Recent Sessions</h3>
              <p className="mb-3 text-xs text-[var(--text-secondary)]">
                Recorded daily study totals
              </p>
              {history.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No past study sessions recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {history.slice(0, 5).map((row) => {
                    const total =
                      row.total_secs ??
                      Object.values(row.subjects || {}).reduce((a, s) => a + (s.secs || 0), 0);
                    return (
                      <div
                        key={row.date}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--elevated)]/45 px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-[var(--text-secondary)]">{row.date}</span>
                        <span className="font-display font-bold text-[var(--mint)] tabular-nums">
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
        title="Reset All Study Timers"
        description="This resets today's subject timers back to 00:00."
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
            Reset All
          </Button>
        </div>
      </Dialog>
    </PageTransition>
  );
}
