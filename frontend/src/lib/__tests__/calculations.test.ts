import { describe, expect, it } from 'vitest';
import { subDays } from 'date-fns';
import { computeFocusScore, computeLevel, computeStreak } from '@/hooks/useTaskBoardData';
import { toDateKey } from '@/lib/date';
import { formatDuration, formatTimerClock, getInitials } from '@/lib/utils';
import type { Task } from '@/types';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: '1',
    title: 'Sample',
    description: '',
    category: 'study',
    priority: 'normal',
    date: toDateKey(new Date()),
    time: null,
    subtasks: [],
    done: false,
    pinned: false,
    done_at: null,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('formatting & progression helpers', () => {
  it('formats durations and clocks accurately', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(3665)).toBe('1h 01m');
    expect(formatTimerClock(65)).toBe('01:05');
    expect(formatTimerClock(3665)).toBe('1:01:05');
    expect(getInitials('Alex Rivera')).toBe('AR');
  });

  it('computes level and XP from completed tasks', () => {
    const tasks = Array.from({ length: 7 }, (_, i) =>
      makeTask({ id: String(i), done: i < 6 }),
    );
    expect(computeLevel(tasks)).toEqual({
      level: 2,
      into: 1,
      need: 5,
      totalDone: 6,
    });
  });

  it('computes streak across consecutive days', () => {
    const today = toDateKey(new Date());
    const yesterday = toDateKey(subDays(new Date(), 1));
    const tasks = [
      makeTask({ id: '1', date: today, done: true }),
      makeTask({ id: '2', date: yesterday, done: true }),
    ];
    expect(computeStreak(tasks)).toBe(2);
  });

  it('caps focus score at 100', () => {
    const tasks = [makeTask({ done: true })];
    expect(computeFocusScore(tasks, 20_000)).toBe(100);
    expect(computeFocusScore([], 0)).toBe(0);
  });
});
