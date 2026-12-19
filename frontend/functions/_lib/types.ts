export interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  APP_TIMEZONE?: string;
  RATE_LIMITER?: Fetcher;
}

export interface AuthUserMetadata {
  name?: string;
  full_name?: string;
  avatar_url?: string;
  picture?: string;
}

export interface VerifiedAuthUser {
  id: string;
  email?: string;
  user_metadata?: AuthUserMetadata;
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

export interface UserProfile {
  id: string | number;
  auth_id: string;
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

export interface AuthenticatedContext {
  authUser: VerifiedAuthUser;
  profile: UserProfile;
}
