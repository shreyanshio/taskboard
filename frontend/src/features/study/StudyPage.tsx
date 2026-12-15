import * as React from 'react';
import { motion } from 'motion/react';
import { BookOpen, Pause, Play, Plus, RotateCcw, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageTransition } from '@/components/shared/PageTransition';
import { EmptyState } from '@/components/shared/EmptyState';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { useStudyHistoryQuery } from '@/hooks/useTaskBoardData';
import { useStudyStore } from '@/stores/study.store';
import { formatDuration, formatTimerClock } from '@/lib/utils';

const POMODORO_PRESETS = [
  { label: '25m', mins: 25 },
  { label: '45m', mins: 45 },
  { label: '90m', mins: 90 },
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
          toast.success('Pomodoro session complete');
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

  // 2-hour visual ring baseline
  const studyGoalSecs = 7200;
  const studyRingPct = Math.min((focusedSecs / studyGoalSecs) * 100, 100);
  const studyRingR = 86;
  const studyRingC = 2 * Math.PI * studyRingR;

  const pomTotalSecs = pomPresetMins * 60;
  const pomPct = pomTotalSecs > 0 ? (pomLeft / pomTotalSecs) * 100 : 0;
  const pomRingR = 60;
  const pomRingC = 2 * Math.PI * pomRingR;

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <p className="font-mono-tech text-[11px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
              Focus &amp; Duration
            </p>
            <h1 className="mt-1 font-editorial text-3xl font-normal text-[var(--ink)]">
              Study <em className="italic">Studio.</em>
            </h1>
          </div>
          <div className="text-right">
            <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
              Logged Today
            </div>
            <div className="font-mono-tech text-xl font-semibold text-[var(--ember)]">
              {formatDuration(todayTotal)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Deep Forest Primary Focus Studio */}
          <div className="space-y-6">
            <div className="rounded-[16px] border border-[#263A30] bg-[#15251F] p-7 text-center text-[#F2EBDD] shadow-[var(--shadow-card)]">
              <div className="mb-3 flex items-center justify-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-0.5 font-mono-tech text-[10px] tracking-[0.14em] uppercase ${
                    isFocusedRunning
                      ? 'border-[#D98B69]/45 bg-[#D98B69]/15 text-[#D98B69]'
                      : 'border-[#304038] bg-[#1D3027] text-[#A8B69F]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isFocusedRunning ? 'bg-[#D98B69]' : 'bg-[#A8B69F]'
                    }`}
                  />
                  {isFocusedRunning ? 'Active Session' : focusedSubject ? 'Standby' : 'No Subject'}
                </span>
                {syncing && (
                  <span className="font-mono-tech text-[10px] text-[#829080]">Syncing…</span>
                )}
              </div>

              <div className="relative my-4 flex items-center justify-center">
                <svg width="212" height="212" viewBox="0 0 212 212">
                  <circle
                    cx="106"
                    cy="106"
                    r={studyRingR}
                    fill="none"
                    stroke="#263A30"
                    strokeWidth="6"
                  />
                  <circle
                    cx="106"
                    cy="106"
                    r={studyRingR}
                    fill="none"
                    stroke="#A8B69F"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${(studyRingPct / 100) * studyRingC} ${studyRingC}`}
                    transform="rotate(-90 106 106)"
                    className="transition-all duration-500"
                  />
                  {/* Subtle burnt-ember top marker */}
                  <circle cx="106" cy="20" r="3.5" fill="#C8795B" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center px-5">
                  <span className="font-mono-tech text-[38px] font-medium tracking-tight text-[#FBF9F3]">
                    {formatTimerClock(focusedSecs)}
                  </span>
                  <span className="mt-1 max-w-[150px] truncate text-xs text-[#A8B69F]">
                    {focusedSubject ? focusedSubject.name : 'Add a subject below'}
                  </span>
                </div>
              </div>

              {focusedSubject && (
                <div className="mt-2 flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void toggleSubject(focusedSubject.id)}
                    className={`inline-flex h-10 items-center gap-2 rounded-[9px] px-5 text-sm font-medium transition-all active:scale-[0.985] ${
                      isFocusedRunning
                        ? 'border border-[#D98B69]/50 bg-[#D98B69] text-[#101914]'
                        : 'bg-[#FBF9F3] text-[#15251F] hover:bg-[#EFEAE0]'
                    }`}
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
            </div>

            {/* Compact Subject List */}
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-lg font-medium">Subjects</h3>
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
                  placeholder="Add subject (e.g. Organic Chemistry, Calculus)…"
                  maxLength={40}
                />
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </form>

              {subjects.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="h-5 w-5" />}
                  title="No subjects configured"
                  description="Add up to 10 subjects to organize your study hours."
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[10px] border border-[var(--border)]">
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
                        className={`cursor-pointer px-4 py-3 transition-colors ${
                          running
                            ? 'bg-[var(--sage-soft)]/70'
                            : String(selectedSubjectId) === String(subj.id)
                              ? 'bg-[var(--elevated-hover)]'
                              : 'bg-[var(--surface)] hover:bg-[var(--elevated-hover)]/60'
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
                            className="min-w-0 flex-1 rounded px-1.5 py-0.5 text-sm font-medium focus:bg-[var(--bg)] focus:outline-none"
                          />
                          <span
                            className={`font-mono-tech text-xs font-medium ${
                              running ? 'text-[var(--ember)]' : 'text-[var(--ink-secondary)]'
                            }`}
                          >
                            {formatTimerClock(liveSecs)}
                          </span>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button
                              type="button"
                              size="icon"
                              variant={running ? 'ember' : 'secondary'}
                              onClick={() => void toggleSubject(subj.id)}
                              aria-label={running ? `Stop ${subj.name}` : `Start ${subj.name}`}
                              className="h-8 w-8"
                            >
                              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => void resetSubject(subj.id)}
                              aria-label={`Reset ${subj.name}`}
                              className="h-8 w-8"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => void deleteSubject(subj.id)}
                              aria-label={`Delete ${subj.name}`}
                              className="h-8 w-8 hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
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

          {/* Pomodoro Focus & Session History */}
          <div className="space-y-6">
            <Card className="flex flex-col items-center p-6 text-center">
              <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                Interval Timer
              </span>
              <h3 className="mt-1 font-editorial text-xl font-medium">Pomodoro Focus</h3>

              <div className="relative my-6 flex items-center justify-center">
                <svg width="148" height="148" viewBox="0 0 140 140">
                  <circle
                    cx="70"
                    cy="70"
                    r={pomRingR}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={pomRingR}
                    fill="none"
                    stroke="var(--ember)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${(pomPct / 100) * pomRingC} ${pomRingC}`}
                    transform="rotate(-90 70 70)"
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-tech text-2xl font-medium text-[var(--ink)]">
                    {formatTimerClock(pomLeft)}
                  </span>
                  <span className="mt-0.5 font-mono-tech text-[10px] text-[var(--ink-muted)] uppercase">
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
                    className={`rounded-[7px] border px-2.5 py-1 font-mono-tech text-[11px] font-medium transition-colors disabled:opacity-50 ${
                      pomPresetMins === p.mins
                        ? 'border-[var(--forest)] bg-[var(--forest)] text-[#FBF9F3]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]'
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

              <div className="mt-4 flex gap-3 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                <span>Sessions: {pomSessions}</span>
                <span>·</span>
                <span>Focus: {formatDuration(pomFocusSecs)}</span>
              </div>
            </Card>

            {/* Recent Sessions */}
            <Card className="p-5">
              <h3 className="font-editorial text-lg font-medium">Recorded History</h3>
              <p className="mb-3 text-xs text-[var(--ink-secondary)]">Daily totals from your account</p>
              {history.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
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
