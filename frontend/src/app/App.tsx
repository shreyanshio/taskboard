import * as React from 'react';
import { AppProviders } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { PwaLifecycle } from '@/components/pwa/PwaLifecycle';
import { useAuthStore } from '@/stores/auth.store';
import { useStudyStore } from '@/stores/study.store';
import { useThemeStore } from '@/stores/theme.store';

export function App() {
  const initTheme = useThemeStore((s) => s.initTheme);
  const { initialize, profile } = useAuthStore();
  const hydrateFromProfile = useStudyStore((s) => s.hydrateFromProfile);

  React.useEffect(() => {
    initTheme();
    void initialize();
  }, [initTheme, initialize]);

  React.useEffect(() => {
    if (profile) {
      hydrateFromProfile(profile);
    }
  }, [profile, hydrateFromProfile]);

  return (
    <AppProviders>
      <AppRouter />
      <PwaLifecycle />
    </AppProviders>
  );
}
