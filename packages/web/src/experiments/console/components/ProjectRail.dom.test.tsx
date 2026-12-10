import { afterAll, afterEach, expect, test } from 'bun:test';
import { act } from 'react';
import { MemoryRouter } from 'react-router';
import { installDom } from '../factory/test-dom.test-helpers';
import { set, invalidate } from '../store/cache';
import { K } from '../store/keys';
import { AUTH_STATUS_KEY } from '@/lib/auth-status';

const { dom, mount } = await installDom();
const { ProjectRail } = await import('./ProjectRail');
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: dom.localStorage });
afterAll(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});
let unmount: (() => Promise<void>) | undefined;
afterEach(async () => {
  await unmount?.();
  dom.localStorage.clear();
  invalidate(K.projects);
});

test('saved searches filter projects and persist across remounts', async () => {
  set(AUTH_STATUS_KEY, { enabled: false, signup: 'disabled' });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = Object.assign(async () => new Response('{}', { status: 401 }), {
    preconnect: originalFetch.preconnect,
  });
  set(K.projects, [
    { id: '1', name: 'team/alpha', path: '/alpha', kind: 'folder', itemPacks: [] },
    { id: '2', name: 'team/beta', path: '/beta', kind: 'folder', itemPacks: [] },
  ]);
  set(K.railAttention, { runs: [], stuck: [], entries: [], asks: [], degraded: [] });
  let addRequests = 0;
  const render = async () => {
    const result = await mount(
      <MemoryRouter>
        <ProjectRail
          onAddProject={() => {
            addRequests += 1;
          }}
        />
      </MemoryRouter>
    );
    unmount = result.unmount;
    return result.container;
  };
  let root = await render();
  const addButton = root.querySelector<HTMLButtonElement>('button[aria-label="Add project"]')!;
  expect(addButton.parentElement?.textContent).toBe('Projects2');
  await act(async () => addButton.click());
  expect(addRequests).toBe(1);
  const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter projects"]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.HTMLInputElement.prototype, 'value')?.set?.call(
      input,
      'alpha'
    );
    input.dispatchEvent(new dom.Event('input', { bubbles: true }) as unknown as Event);
  });
  const save = root.querySelector<HTMLButtonElement>('button[aria-label="Save search"]')!;
  expect(save.parentElement).toBe(input.parentElement);
  await act(async () => save.click());
  expect(dom.localStorage.getItem('archon.console.savedProjectSearches')).toBe('["alpha"]');
  await unmount?.();
  root = await render();
  const pill = root.querySelector<HTMLButtonElement>('button[title="alpha"]')!;
  await act(async () => pill.click());
  expect(root.querySelector<HTMLInputElement>('input[aria-label="Filter projects"]')?.value).toBe(
    'alpha'
  );
  expect(root.textContent).toContain('/alpha');
  expect(root.textContent).not.toContain('/beta');
  await act(async () =>
    root.querySelector<HTMLButtonElement>('[aria-label="Remove saved search alpha"]')!.click()
  );
  expect(dom.localStorage.getItem('archon.console.savedProjectSearches')).toBe('[]');
  globalThis.fetch = originalFetch;
});

test('authenticated searches are saved and restored from the account', async () => {
  set(AUTH_STATUS_KEY, { enabled: true, signup: 'open' });
  set(K.projects, []);
  set(K.railAttention, { runs: [], stuck: [], entries: [], asks: [], degraded: [] });
  let searches = ['team'];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = Object.assign(
    async (url: RequestInfo | URL, options?: RequestInit) => {
      if (String(url).includes('/api/auth/me/project-searches')) {
        if (options?.method === 'PATCH') searches = JSON.parse(String(options.body)).searches;
        return Response.json({ searches });
      }
      return new Response('{}', { status: 401 });
    },
    { preconnect: originalFetch.preconnect }
  );
  const result = await mount(
    <MemoryRouter>
      <ProjectRail onAddProject={() => {}} />
    </MemoryRouter>
  );
  unmount = result.unmount;
  const pill = result.container.querySelector<HTMLButtonElement>('button[title="team"]')!;
  await act(async () => pill.click());
  expect(
    result.container.querySelector<HTMLInputElement>('input[aria-label="Filter projects"]')?.value
  ).toBe('team');
  await act(async () =>
    result.container
      .querySelector<HTMLButtonElement>('[aria-label="Remove saved search team"]')!
      .click()
  );
  expect(searches).toEqual([]);
  expect(dom.localStorage.getItem('archon.console.savedProjectSearches')).toBeNull();
  globalThis.fetch = originalFetch;
});
