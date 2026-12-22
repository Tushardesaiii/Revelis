"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { storiesService, type BackendStory, type CreateStoryInput } from "@/lib/api";
import { qk } from "@/lib/query/keys";
import type { StoryOwnerType } from "@/lib/api";

export function useStories(params?: { ownerType?: StoryOwnerType; ownerId?: string }, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.stories.list(params),
    queryFn: () => storiesService.list(params).then((r) => r.items),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateStory() {
  const qc = useQueryClient();
  return useMutation<BackendStory, Error, CreateStoryInput>({
    mutationFn: (input) => storiesService.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.stories.all }),
  });
}

export function usePromoteStory() {
  const qc = useQueryClient();
  return useMutation<BackendStory, Error, { id: string; eventId: string }>({
    mutationFn: ({ id, eventId }) => storiesService.promote(id, eventId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.stories.all }),
  });
}

export function useDeleteStory() {
  const qc = useQueryClient();
  return useMutation<BackendStory, Error, string>({
    mutationFn: (id) => storiesService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.stories.all }),
  });
}
