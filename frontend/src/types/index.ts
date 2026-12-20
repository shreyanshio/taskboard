export type TaskCategory = 'work' | 'personal' | 'health' | 'study' | 'other';
export type TaskPriority = 'low' | 'normal' | 'high';

export interface Subtask {
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  user_id?: string | number;
  title: string;
  description: string;
  category: TaskCategory | string;
  priority: TaskPriority | string;
  date: string;
  time: string | null;
  subtasks: Subtask[];
  done: boolean;
  pinned: boolean;
  done_at: string | null;
  created_at: string;
}

export interface StudySubject {
  id: string | number;
  name: string;
  secs: number;
  color: string;
}

export interface StudyTimer {
  session_id?: string;
  subject_id: string | number;
  started_at: number;
  last_heartbeat_at?: number;
  subject_name: string;
  subject_color?: string;
}

export interface StudyHistorySubject {
  name: string;
  secs: number;
  color?: string;
}

export interface StudyHistoryRow {
  date: string;
  subjects: Record<string, StudyHistorySubject>;
  total_secs?: number;
  source?: 'server_verified' | 'legacy_unverified';
  updated_at?: string;
}

export interface StudySession {
  id: string;
  user_id?: string | number;
  subject_id: string;
  subject_name: string;
  subject_color?: string;
  study_date: string;
  started_at: string;
  ended_at?: string | null;
  actual_seconds: number;
  original_seconds?: number | null;
  status: 'active' | 'completed' | 'interrupted' | 'reset';
  source?: 'server_verified' | 'legacy_unverified';
  edited_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface UpdateStudySessionDurationResponse {
  session: StudySession;
  profile: UserProfile;
}

export interface UserProfile {
  id: string | number;
  auth_id?: string;
  name: string;
  email: string;
  avatar_url?: string | null;
  status_message?: string | null;
  workspace_title?: string | null;
  layout_sort?: string | null;
  xp_total?: number;
  current_level?: number;
  total_study_seconds?: number;
  today_study_seconds?: number;
  study_date?: string | null;
  study_subjects?: StudySubject[];
  study_timer?: StudyTimer | null;
  created_at?: string;
}

export interface AuthUser {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
    full_name?: string;
    avatar_url?: string;
    picture?: string;
  };
}

export interface AuthSession {
  access_token: string;
  expires_at?: number | null;
  user?: AuthUser | null;
}

export interface QuickNote {
  id?: string | number;
  user_id?: string | number;
  content: string;
  updated_at?: string;
}

export interface Routine {
  id: string | number;
  user_id?: string | number;
  name: string;
  icon: string;
  order: number;
  archived?: boolean;
}

export interface RoutineLog {
  routine_id: string | number;
  date: string;
  done: boolean;
}

export interface RoutineStat {
  id: string | number;
  name: string;
  icon: string;
  days_done: number;
  completion_pct: number;
  streak: number;
}

export interface RoutineDailyPoint {
  date: string;
  done: number;
  total: number;
  pct: number;
}

export interface RoutineWeekPoint {
  label: string;
  date: string;
  done: number;
  total: number;
}

export interface RoutineAnalyticsResponse {
  month: number;
  year: number;
  routines: RoutineStat[];
  daily_series: RoutineDailyPoint[];
  week: RoutineWeekPoint[];
  strongest: RoutineStat | null;
  weakest: RoutineStat | null;
}

export interface LeaderboardEntry {
  id: string | number;
  name: string;
  avatar_url?: string | null;
  today_study_seconds?: number;
  total_study_seconds?: number;
  study_date?: string;
  xp_total?: number;
  current_level?: number;
}

export interface BootstrapResponse {
  profile: UserProfile;
  tasks: Task[];
  quick_note: QuickNote | null;
  study_history: StudyHistoryRow[];
}
