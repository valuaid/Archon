import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { getAuth, userThemeValues, type AuthInstance } from '../auth/instance';
import {
  apiError,
  getLog,
  getValidatedBody,
  jsonError,
  openApiRouteRegistrar,
} from './api-route-kit';

const userThemeSchema = z.enum(userThemeValues);
const projectSearchesSchema = z.array(z.string());

const preferenceSchema = z.object({ theme: userThemeSchema.nullable() }).openapi('UserPreferences');
const updateSchema = z.object({ theme: userThemeSchema }).openapi('UpdateUserPreferences');
const response = {
  content: { 'application/json': { schema: preferenceSchema } },
  description: 'User preferences',
};
const getRoute = createRoute({
  method: 'get',
  path: '/api/auth/me/preferences',
  tags: ['Auth'],
  responses: {
    200: response,
    401: jsonError('Web authentication required'),
    500: jsonError('Server error'),
  },
});
const patchRoute = createRoute({
  method: 'patch',
  path: '/api/auth/me/preferences',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: updateSchema } }, required: true } },
  responses: {
    200: response,
    401: jsonError('Web authentication required'),
    500: jsonError('Server error'),
  },
});

const searchesSchema = z.object({ searches: projectSearchesSchema }).openapi('ProjectSearches');
const searchResponse = {
  content: { 'application/json': { schema: searchesSchema } },
  description: 'Saved project searches',
};
const searchGetRoute = createRoute({
  method: 'get',
  path: '/api/auth/me/project-searches',
  tags: ['Auth'],
  responses: {
    200: searchResponse,
    401: jsonError('Web authentication required'),
    500: jsonError('Server error'),
  },
});
const searchPatchRoute = createRoute({
  method: 'patch',
  path: '/api/auth/me/project-searches',
  tags: ['Auth'],
  request: {
    body: { content: { 'application/json': { schema: searchesSchema } }, required: true },
  },
  responses: {
    200: searchResponse,
    401: jsonError('Web authentication required'),
    500: jsonError('Server error'),
  },
});

type SessionUser = NonNullable<Awaited<ReturnType<AuthInstance['api']['getSession']>>>['user'];

// These preferences belong to Better Auth accounts, so require a Better Auth session.
async function withPreferenceSession(
  c: Context,
  action: (auth: AuthInstance, user: SessionUser) => Response | Promise<Response>
): Promise<Response> {
  const auth = getAuth();
  if (!auth) return apiError(c, 401, 'Web authentication required');
  try {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return apiError(c, 401, 'Web authentication required');
    return await action(auth, session.user);
  } catch (error) {
    getLog().error({ err: error }, 'user_preferences.request_failed');
    return apiError(c, 500, 'Could not load or save your preferences');
  }
}

export function registerUserPreferenceRoutes(app: OpenAPIHono): void {
  const register = openApiRouteRegistrar(app);
  register(getRoute, c =>
    withPreferenceSession(c, (_auth, user) => c.json({ theme: user.theme ?? null }))
  );
  register(patchRoute, c =>
    withPreferenceSession(c, async auth => {
      const { theme } = getValidatedBody(c, updateSchema);
      await auth.api.updateUser({ headers: c.req.raw.headers, body: { theme } });
      return c.json({ theme });
    })
  );
  register(searchGetRoute, c =>
    withPreferenceSession(c, (_auth, user) => c.json({ searches: user.savedProjectSearches ?? [] }))
  );
  register(searchPatchRoute, c =>
    withPreferenceSession(c, async auth => {
      const { searches } = getValidatedBody(c, searchesSchema);
      await auth.api.updateUser({
        headers: c.req.raw.headers,
        body: { savedProjectSearches: searches },
      });
      return c.json({ searches });
    })
  );
}
