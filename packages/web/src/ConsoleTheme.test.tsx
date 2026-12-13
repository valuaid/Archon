// @archon-test-isolated
import { afterAll, expect, test } from 'bun:test';
import { act } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { installDom } from './experiments/console/factory/test-dom.test-helpers';
import { set } from './experiments/console/store/cache';
import { K } from './experiments/console/store/keys';
import { AUTH_STATUS_KEY } from '@/lib/auth-status';

const { dom, mount } = await installDom();
const { ConsoleApp } = await import('./experiments/console/ConsoleApp');
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: dom.localStorage });
afterAll(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

test('appearance setting applies and remembers the theme', async () => {
  set(AUTH_STATUS_KEY, { enabled: false, signup: 'disabled' });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = Object.assign(async () => new Response('{}', { status: 401 }), {
    preconnect: originalFetch.preconnect,
  });
  set(K.projects, []);
  set(K.railAttention, { runs: [], stuck: [], entries: [], asks: [], degraded: [] });
  const render = () =>
    mount(
      <MemoryRouter initialEntries={['/console/settings']}>
        <Routes>
          <Route path="/console/*" element={<ConsoleApp />} />
        </Routes>
      </MemoryRouter>
    );
  let page = await render();
  const select = page.container.querySelector<HTMLSelectElement>('select')!;
  expect(select.value).toBe('dark');
  await act(async () => {
    select.value = 'light';
    select.dispatchEvent(new dom.Event('change', { bubbles: true }) as unknown as Event);
  });
  expect(dom.localStorage.getItem('archon.console.theme')).toBe('light');
  expect(document.documentElement.dataset.consoleTheme).toBe('light');
  await page.unmount();
  page = await render();
  expect(page.container.querySelector<HTMLSelectElement>('select')?.value).toBe('light');
  expect(document.documentElement.dataset.consoleTheme).toBe('light');
  await page.unmount();
  dom.localStorage.clear();
  globalThis.fetch = originalFetch;
});

test('authenticated preference is read and saved on the server', async () => {
  set(AUTH_STATUS_KEY, { enabled: true, signup: 'open' });
  set(K.projects, []);
  set(K.railAttention, { runs: [], stuck: [], entries: [], asks: [], degraded: [] });
  let saved = 'light';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = Object.assign(
    async (url: RequestInfo | URL, options?: RequestInit): Promise<Response> => {
      if (String(url).includes('/api/auth/me/preferences')) {
        if (options?.method === 'PATCH') saved = JSON.parse(String(options.body)).theme;
        return Response.json({ theme: saved });
      }
      return new Response('{}', { status: 401 });
    },
    { preconnect: originalFetch.preconnect }
  );
  const page = await mount(
    <MemoryRouter initialEntries={['/console/settings']}>
      <Routes>
        <Route path="/console/*" element={<ConsoleApp />} />
      </Routes>
    </MemoryRouter>
  );
  const select = page.container.querySelector<HTMLSelectElement>('select')!;
  expect(select.value).toBe('light');
  await act(async () => {
    select.value = 'dark';
    select.dispatchEvent(new dom.Event('change', { bubbles: true }) as unknown as Event);
  });
  expect(saved).toBe('dark');
  expect(document.documentElement.dataset.consoleTheme).toBe('dark');
  expect(dom.localStorage.getItem('archon.console.theme')).toBeNull();
  await page.unmount();
  globalThis.fetch = originalFetch;
});
