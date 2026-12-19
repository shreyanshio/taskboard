import { Link } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { formatDuration, formatTimerClock } from '@/lib/utils';
import { useStudyStore } from '@/stores/study.store';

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
    <Card variant="carbon" className="p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <div>
          <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#8E9AA4] uppercase">
            Focus Timer
          </div>
          <div className="mt-0.5 font-mono-tech text-xl font-medium tabular-nums text-[#F1F3ED]">
            {formatDuration(studySecondsToday)}
          </div>
        </div>
        <Link
          to="/study"
          className="font-mono-tech text-[11px] font-medium text-[#D6F25A] underline-offset-4 hover:underline"
        >
          Open studio →
        </Link>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-[8px] border border-[#2C353E] bg-[#171C21] p-4 text-xs leading-relaxed text-[#9CA7B1]">
          No study subjects configured yet.{' '}
          <Link to="/study" className="font-semibold text-[#D6F25A] hover:underline">
            Add your first subject
          </Link>{' '}
          to track focus hours.
        </div>
      ) : (
        <div className="divide-y divide-[#252C33] rounded-[8px] border border-[#252C33] bg-[#171C21]">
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
                  <span className="truncate text-xs font-medium text-[#F1F3ED]">
                    {subj.name}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono-tech text-xs tabular-nums ${
                      running ? 'text-[#D6F25A]' : 'text-[#9CA7B1]'
                    }`}
                  >
                    {formatTimerClock(liveSecs)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleSubject(subj.id)}
                    aria-label={running ? `Pause ${subj.name}` : `Start ${subj.name}`}
                    className={`flex h-7 w-7 items-center justify-center rounded-[6px] border transition-colors active:scale-95 ${
                      running
                        ? 'border-[#D6F25A] bg-[#D6F25A] text-[#111418]'
                        : 'border-[#333D47] bg-[#252C33] text-[#F1F3ED] hover:border-[#D6F25A]/60'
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

export function LiveStudyTotalText({ className }: { className?: string }) {
  const nowEpoch = useStudyStore((s) => (s.activeTimer ? s.nowEpoch : 0));
  const subjects = useStudyStore((s) => s.subjects);
  const getTodayTotalSeconds = useStudyStore((s) => s.getTodayTotalSeconds);
  void nowEpoch;
  void subjects;
  return <span className={className}>{formatDuration(getTodayTotalSeconds())}</span>;
}
