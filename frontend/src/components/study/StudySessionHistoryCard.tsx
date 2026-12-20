import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Clock, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  queryKeys,
  useStudySessionsQuery,
  useUpdateStudySessionDuration,
} from '@/hooks/useTaskBoardData';
import {
  formatSessionClockRange,
  formatShortStudyDate,
  formatStudyDuration,
  splitSecondsToHoursMinutes,
  validateDurationParts,
} from '@/lib/studyDuration';
import { useStudyStore } from '@/stores/study.store';
import type { StudySession } from '@/types';

export function StudySessionHistoryCard() {
  const qc = useQueryClient();
  const activeSessionId = useStudyStore((s) => s.activeTimer?.session_id ?? null);
  const prevActiveIdRef = React.useRef<string | null>(activeSessionId);

  const {
    data: sessions = [],
    isLoading,
    isError,
    refetch,
  } = useStudySessionsQuery(50);
  const updateDuration = useUpdateStudySessionDuration();

  const [editingSession, setEditingSession] = React.useState<StudySession | null>(null);
  const [hoursInput, setHoursInput] = React.useState('0');
  const [minutesInput, setMinutesInput] = React.useState('0');
  const [formError, setFormError] = React.useState<string | null>(null);
  const minutesInputRef = React.useRef<HTMLInputElement>(null);
  const savingRef = React.useRef(false);

  // Immediately refresh recorded sessions when an active timer stops/pauses
  React.useEffect(() => {
    const prevId = prevActiveIdRef.current;
    prevActiveIdRef.current = activeSessionId;
    if (prevId && !activeSessionId) {
      void qc.invalidateQueries({ queryKey: queryKeys.studySessions });
      void qc.invalidateQueries({ queryKey: queryKeys.studyHistory });
      void qc.invalidateQueries({ queryKey: ['leaderboard'] });
    }
  }, [activeSessionId, qc]);

  const openEditor = React.useCallback((session: StudySession) => {
    const parts = splitSecondsToHoursMinutes(session.actual_seconds);
    setEditingSession(session);
    setHoursInput(String(parts.hours));
    setMinutesInput(String(parts.minutes));
    setFormError(null);
  }, []);

  const closeEditor = React.useCallback(() => {
    if (savingRef.current || updateDuration.isPending) return;
    setEditingSession(null);
    setFormError(null);
  }, [updateDuration.isPending]);

  const previewValidation = React.useMemo(
    () => validateDurationParts(hoursInput, minutesInput),
    [hoursInput, minutesInput],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession || savingRef.current || updateDuration.isPending) return;

    const validated = validateDurationParts(hoursInput, minutesInput);
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }

    setFormError(null);
    savingRef.current = true;
    try {
      await updateDuration.mutateAsync({
        sessionId: editingSession.id,
        durationSeconds: validated.totalSeconds,
      });
      toast.success(`Study duration updated to ${formatStudyDuration(validated.totalSeconds)}`);
      setEditingSession(null);
      setFormError(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not update study duration. Please try again.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      savingRef.current = false;
    }
  };

  return (
    <>
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Study History</h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Individual recorded sessions — edit any completed duration
            </p>
          </div>
          {sessions.length > 0 && (
            <span className="font-mono-tech text-[10px] tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              {sessions.length} saved
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Could not load study sessions"
            description="Your recorded study sessions could not be loaded right now."
            onRetry={() => void refetch()}
            className="py-6"
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5" />}
            title="No recorded sessions yet"
            description="Start and stop the Study Timer to record your first session here."
            className="py-6"
          />
        ) : (
          <div className="max-h-[340px] divide-y divide-[var(--border-subtle)] overflow-y-auto pr-0.5">
            {sessions.map((session) => {
              const dateLabel = formatShortStudyDate(session.study_date);
              const clockRange = formatSessionClockRange(session.started_at, session.ended_at);
              const isEditable =
                session.status === 'completed' || session.status === 'interrupted';
              return (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: session.subject_color || 'var(--steel)' }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[var(--ink)]">
                        {session.subject_name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tech text-[10.5px] text-[var(--ink-muted)]">
                        <span>{dateLabel}</span>
                        {clockRange && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{clockRange}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-tech text-xs font-semibold tabular-nums text-[var(--ink)]">
                      {formatStudyDuration(session.actual_seconds)}
                    </span>
                    {isEditable ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditor(session)}
                        aria-label={`Edit time for ${session.subject_name} on ${dateLabel}`}
                        className="h-7 gap-1 px-2 text-[11px]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Edit</span>
                      </Button>
                    ) : (
                      <Badge variant="voltage">Active</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Dialog
        open={Boolean(editingSession)}
        onClose={closeEditor}
        title="Edit study duration"
        description={
          editingSession
            ? `${editingSession.subject_name} · ${formatShortStudyDate(editingSession.study_date)}`
            : undefined
        }
        initialFocusRef={minutesInputRef}
      >
        {editingSession && (
          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/55 px-3.5 py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">Current recorded duration</span>
                <span className="font-mono-tech font-semibold tabular-nums text-[var(--ink)]">
                  {formatStudyDuration(editingSession.actual_seconds)}
                </span>
              </div>
              {typeof editingSession.original_seconds === 'number' &&
                editingSession.original_seconds !== editingSession.actual_seconds && (
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                    <span>Original timer duration</span>
                    <span className="font-mono-tech tabular-nums">
                      {formatStudyDuration(editingSession.original_seconds)}
                    </span>
                  </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Hours" htmlFor="edit-session-hours">
                <Input
                  id="edit-session-hours"
                  name="edit-session-hours"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={hoursInput}
                  onChange={(e) => {
                    setHoursInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  disabled={updateDuration.isPending}
                  className="font-mono-tech tabular-nums"
                />
              </FormField>
              <FormField label="Minutes" htmlFor="edit-session-minutes">
                <Input
                  ref={minutesInputRef}
                  id="edit-session-minutes"
                  name="edit-session-minutes"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={minutesInput}
                  onChange={(e) => {
                    setMinutesInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  disabled={updateDuration.isPending}
                  className="font-mono-tech tabular-nums"
                />
              </FormField>
            </div>

            <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs">
              <span className="text-[var(--ink-secondary)]">Updated total</span>
              <span className="font-mono-tech font-semibold tabular-nums text-[var(--ink)]">
                {previewValidation.ok
                  ? formatStudyDuration(previewValidation.totalSeconds)
                  : '—'}
              </span>
            </div>

            {(formError || !previewValidation.ok) && (
              <p className="text-xs text-[var(--danger)]" role="alert">
                {formError || (!previewValidation.ok ? previewValidation.error : '')}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={closeEditor}
                disabled={updateDuration.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={updateDuration.isPending}
                disabled={updateDuration.isPending || !previewValidation.ok}
              >
                Save duration
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
