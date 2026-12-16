import { Link } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { formatDuration, formatTimerClock } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

/**
 * Isolated 1-second study timer widget so live timer ticks do not re-render
 * parent pages such as DashboardPage's task ledger or composer.
 */
export function StudyTimerWidget() {
  const subjects = useStudyStore((s) => s.subjects);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const nowEpoch = useStudyStore((s) => (s.activeTimer ? s.nowEpoch : 0));
  const toggleSubject = useStudyStore((s) => s.toggleSubject);
  const getLiveSubjectSeconds = useStudyStore((s) => s.getLiveSubjectSeconds);
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);

  void nowEpoch;
  const studySecondsToday = getTodayTotalSeconds();

  return (
    <Card variant="forest" className="p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <div>
          <div className="font-mono-tech text-[10px] tracking-[0.16em] text-[#A5B29F] uppercase">
            Study Timer
          </div>
          <div className="mt-0.5 font-mono-tech text-xl font-medium tabular-nums text-[#FCFAF5]">
            {formatDuration(studySecondsToday)}
          </div>
        </div>
        <Link
          to="/study"
          className="font-mono-tech text-[11px] font-medium text-[#E0A282] underline-offset-4 hover:underline"
        >
          Open studio →
        </Link>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-[10px] border border-[#A5B29F]/22 bg-[#213C30] p-4 text-xs leading-relaxed text-[#C2CCC0]">
          No study subjects configured yet.{' '}
          <Link to="/study" className="font-medium text-[#E0A282] hover:underline">
            Add your first subject
          </Link>{' '}
          to track focus hours.
        </div>
      ) : (
        <div className="divide-y divide-[#29493A] rounded-[10px] border border-[#29493A] bg-[#213C30]">
          {subjects.slice(0, 4).map((subj) => {
            const running = Boolean(
              activeTimer && String(activeTimer.subject_id) === String(subj.id),
            );
            const liveSecs = getLiveSubjectSeconds(subj);
            return (
              <div
                key={subj.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: subj.color }}
                  />
                  <span className="truncate text-xs font-medium text-[#FCFAF5]">
                    {subj.name}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono-tech text-xs tabular-nums ${
                      running ? 'text-[#E0A282]' : 'text-[#A5B29F]'
                    }`}
                  >
                    {formatTimerClock(liveSecs)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleSubject(subj.id)}
                    aria-label={running ? `Pause ${subj.name}` : `Start ${subj.name}`}
                    className={`flex h-7 w-7 items-center justify-center rounded-[7px] border transition-colors active:scale-95 ${
                      running
                        ? 'border-[#D58B68] bg-[#D58B68]/20 text-[#E0A282]'
                        : 'border-[#365645] bg-[#29493A] text-[#F5F2E9] hover:border-[#A5B29F]'
                    }`}
                  >
                    {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/**
 * Isolated live display of today's total study seconds for summary rows.
 */
export function LiveStudyTotalText({ className }: { className?: string }) {
  const nowEpoch = useStudyStore((s) => (s.activeTimer ? s.nowEpoch : 0));
  const subjects = useStudyStore((s) => s.subjects);
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);
  void nowEpoch;
  void subjects;
  return <span className={className}>{formatDuration(getTodayTotalSeconds())}</span>;
}
