import type { Context } from 'hono';

import { forbidden } from '../../lib/errors.js';
import { hasPermission } from '../../lib/permissions.js';
import { paginatedResponse, successResponse } from '../../lib/response.js';
import type { AppEnv } from '../../types/context.js';
import {
  deleteStory,
  getStories,
  getStoryDetails,
  postStory,
  promoteStory,
  reactToStory,
  replyToStory,
  runStoriesCleanup,
  viewStory
} from './service.js';
import type {
  CreateStoryDTO,
  PromoteStoryDTO,
  StoryReactionDTO,
  StoryReplyDTO,
  StoryListQuery,
  StoryIdParams
} from './types.js';

function getTenantContext(c: Context<AppEnv>) {
  const tenant = c.get('tenant');
  const user = c.get('user');

  if (!tenant || !user) {
    throw forbidden('Tenant context is required');
  }

  return { tenant, user };
}

export const storiesController = {
  async create(c: Context<AppEnv>) {
    const { tenant, user } = getTenantContext(c);
    const input = c.get('validatedBody') as CreateStoryDTO;

    // Posting straight onto an event IS publishing — it skips the review step
    // that promote exists to enforce. Only the people who can manage the event
    // may do that; everyone else's story lands as a pending submission.
    if (input.ownerType === 'event' && !hasPermission(c.get('tenantMembership')?.role, 'event.manage')) {
      throw forbidden('You cannot publish a story directly to an event');
    }

    const story = await postStory(tenant.id, user.id, input);

    return successResponse(c, story, 'Story posted successfully', 201);
  },

  async list(c: Context<AppEnv>) {
    const { tenant } = getTenantContext(c);
    const query = c.get('validatedQuery') as StoryListQuery;
    const result = await getStories(tenant.id, query);

    return paginatedResponse(c, result.items, result.meta, 'Active stories retrieved');
  },

  async get(c: Context<AppEnv>) {
    const { tenant, user } = getTenantContext(c);
    const { id } = c.get('validatedParams') as StoryIdParams;
    const story = await getStoryDetails(tenant.id, id, user.id);

    return successResponse(c, story, 'Story details retrieved');
  },

  async view(c: Context<AppEnv>) {
    const { tenant, user } = getTenantContext(c);
    const { id } = c.get('validatedParams') as StoryIdParams;
    const view = await viewStory(tenant.id, id, user.id);

    return successResponse(c, view, 'Story view recorded', 201);
  },

  async react(c: Context<AppEnv>) {
    const { tenant, user } = getTenantContext(c);
    const { id } = c.get('validatedParams') as StoryIdParams;
    const input = c.get('validatedBody') as StoryReactionDTO;
    const reaction = await reactToStory(tenant.id, id, user.id, input);

    return successResponse(c, reaction, 'Reaction added to story', 201);
  },

  async reply(c: Context<AppEnv>) {
    const { tenant, user } = getTenantContext(c);
    const { id } = c.get('validatedParams') as StoryIdParams;
    const input = c.get('validatedBody') as StoryReplyDTO;
    const reply = await replyToStory(tenant.id, id, user.id, input);

    return successResponse(c, reply, 'Reply sent to story', 201);
  },

  async promote(c: Context<AppEnv>) {
    const { tenant } = getTenantContext(c);
    const { id } = c.get('validatedParams') as StoryIdParams;
    const input = c.get('validatedBody') as PromoteStoryDTO;
    const story = await promoteStory(tenant.id, id, input);

    return successResponse(c, story, 'Story added to the event');
  },

  async delete(c: Context<AppEnv>) {
    const { tenant, user } = getTenantContext(c);
    const { id } = c.get('validatedParams') as StoryIdParams;
    const canModerate = hasPermission(c.get('tenantMembership')?.role, 'event.manage');
    const story = await deleteStory(tenant.id, id, user.id, canModerate);

    return successResponse(c, story, 'Story deleted');
  },

  async cleanup(c: Context<AppEnv>) {
    const result = await runStoriesCleanup();
    return successResponse(c, result, 'Stories cleanup execution completed');
  }
};
