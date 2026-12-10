import { createContext, useEffect, useState } from 'react';
import type { components } from '@/lib/api.generated';
import { useAuthStatus } from '@/lib/auth-status';
import { HttpError, requestJson } from './http';
import { useBrowserPreference } from './browser-preference';

export type ConsoleTheme = NonNullable<components['schemas']['UserPreferences']['theme']>;
export const ThemeContext = createContext<ConsoleTheme>('dark');

export function useConsoleTheme(): {
  theme: ConsoleTheme;
  choose: (theme: ConsoleTheme) => Promise<void>;
  busy: boolean;
  error: string | null;
  storage: 'user' | 'browser' | null;
} {
  const { data: status, error: statusError } = useAuthStatus();
  const [localTheme, setLocalTheme] = useBrowserPreference(
    'archon.console.theme',
    ['dark', 'light'] as const,
    'dark'
  );
  const [theme, setTheme] = useState<ConsoleTheme>('dark');
  const [storage, setStorage] = useState<'user' | 'browser' | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!status) return;
    let active = true;
    void requestJson('/api/auth/me/preferences', 'get')
      .then(prefs => {
        if (!active) return;
        setTheme(prefs.theme ?? 'dark');
        setStorage('user');
        setBusy(false);
      })
      .catch((failure: unknown) => {
        if (!active) return;
        if (failure instanceof HttpError && failure.status === 401 && !status.enabled) {
          setTheme(localTheme);
          setStorage('browser');
        } else {
          setError('Could not load your theme preference.');
        }
        setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [status, localTheme]);

  async function choose(next: ConsoleTheme): Promise<void> {
    if (storage === 'browser') {
      setLocalTheme(next);
      setTheme(next);
      return;
    }
    if (storage !== 'user') return;
    setBusy(true);
    setError(null);
    try {
      await requestJson('/api/auth/me/preferences', 'patch', { body: { theme: next } });
      setTheme(next);
    } catch {
      setError('Could not save your theme preference.');
    } finally {
      setBusy(false);
    }
  }
  return {
    theme,
    choose,
    busy: busy || (!status && !statusError),
    error: error ?? (statusError ? 'Could not load authentication status.' : null),
    storage,
  };
}
