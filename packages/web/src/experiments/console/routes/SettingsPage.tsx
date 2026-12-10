import { type ReactElement } from 'react';
import { ModelTiersPanel } from '../components/ModelTiersPanel';
import { AliasesPanel } from '../components/AliasesPanel';
import { AgentsPanel } from '../components/AgentsPanel';
import { AssistantConfigPanel } from '../components/AssistantConfigPanel';
import { SystemPanel } from '../components/SystemPanel';
import { GithubIdentityPanel } from '../components/GithubIdentityPanel';
import { SettingsSection } from '../components/SettingsSection';
import type { useConsoleTheme } from '../lib/theme';
import { AttentionAlertsPanel } from '../components/AttentionAlertsPanel';

/**
 * Global (installation-wide) console "AI Settings" — sectioned: Model Tiers (the
 * config tiers editor, ungated) → Agents (per-agent credential cards: keys +
 * subscription login, #1956) → Defaults (default assistant + per-provider
 * model) → System → GitHub → Alerts. Mounted at `/console/settings`; the config
 * write paths (PATCH /api/config/* → ~/.archon/config.yaml) are install-wide,
 * except Alerts, which is saved per browser.
 */
export function SettingsPage({
  preference,
}: {
  preference: ReturnType<typeof useConsoleTheme>;
}): ReactElement {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="px-10 pt-5.5">
        <h1 className="text-console-22 font-extrabold tracking-console-tighter text-text-primary">
          Settings
        </h1>
      </header>
      <div className="flex-1 overflow-y-auto px-10 pb-14 pt-5">
        <div className="mx-auto flex max-w-170 flex-col gap-5.5">
          <SettingsSection title="Appearance">
            <label className="flex items-center gap-3 text-console-13 text-text-primary">
              Theme
              <select
                disabled={preference.busy || preference.storage === null}
                value={preference.theme}
                onChange={event =>
                  void preference.choose(event.target.value === 'light' ? 'light' : 'dark')
                }
                className="rounded border border-border bg-surface px-2 py-1 text-text-primary"
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </label>
            {preference.storage ? (
              <p className="mt-2 text-console-12 text-text-secondary">
                {preference.storage === 'user'
                  ? 'Saved to your account.'
                  : 'Saved in this browser.'}
              </p>
            ) : null}
            {preference.error ? (
              <p role="alert" className="text-error">
                {preference.error}
              </p>
            ) : null}
          </SettingsSection>
          <ModelTiersPanel />
          <AliasesPanel />
          <AgentsPanel />
          <AssistantConfigPanel />
          <SystemPanel />
          <GithubIdentityPanel />
          <AttentionAlertsPanel />
        </div>
      </div>
    </div>
  );
}
