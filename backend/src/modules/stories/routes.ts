import { Hono } from 'hono';

import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { requirePermission } from '../../middlewares/rbac.middleware.js';
import { tenantMiddleware } from '../../middlewares/tenant.middleware.js';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validation.middleware.js';
import type { AppEnv } from '../../types/context.js';
import { storiesController } from './controller.js';
import {
  createStorySchema,
  promoteStorySchema,
  storyReactionSchema,
  storyReplySchema,
  storyListQuerySchema,
  storyIdParamsSchema
} from './validation.js';

export const storiesRoutes = new Hono<AppEnv>();

storiesRoutes.use('*', authMiddleware);
storiesRoutes.use('*', tenantMiddleware({ routeParamNames: [] }));

storiesRoutes.post('/', validateBody(createStorySchema), storiesController.create);
storiesRoutes.get('/', validateQuery(storyListQuerySchema), storiesController.list);

storiesRoutes.get('/:id', validateParams(storyIdParamsSchema), storiesController.get);
storiesRoutes.delete('/:id', validateParams(storyIdParamsSchema), storiesController.delete);

// "Add to app" — flips a submitted story onto an event so the public rail picks
// it up. Gated on event.manage: only the people who run the event decide what
// goes live on it.
storiesRoutes.post(
  '/:id/promote',
  requirePermission(['event.manage']),
  validateParams(storyIdParamsSchema),
  validateBody(promoteStorySchema),
  storiesController.promote
);

storiesRoutes.post('/:id/view', validateParams(storyIdParamsSchema), storiesController.view);
storiesRoutes.post('/:id/react', validateParams(storyIdParamsSchema), validateBody(storyReactionSchema), storiesController.react);
storiesRoutes.post('/:id/reply', validateParams(storyIdParamsSchema), validateBody(storyReplySchema), storiesController.reply);

// Platform-wide sweep (not tenant-scoped), so it must not be callable by any
// authenticated attendee who happens to know the path.
storiesRoutes.post('/cleanup/run', requirePermission(['event.manage']), storiesController.cleanup);
