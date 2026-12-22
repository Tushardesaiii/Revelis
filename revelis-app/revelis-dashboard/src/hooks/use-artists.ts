"use client";

import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import {
  artistsService,
  type Artist,
  type ArtistInput,
  type ArtistUpdateInput,
  type ContributeArtistInput,
  type ListPlatformArtistsParams,
  type VerificationStatus,
} from "@/lib/api";
import { qk } from "@/lib/query/keys";

// --- superadmin (platform) ---------------------------------------------------

export function usePlatformArtists(params?: ListPlatformArtistsParams) {
  return useQuery<Artist[]>({
    queryKey: qk.artists.list({ ...params }),
    queryFn: () => artistsService.listPlatform(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateArtist() {
  const qc = useQueryClient();
  return useMutation<Artist, Error, ArtistInput>({
    mutationFn: (input) => artistsService.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.artists.all }),
  });
}

export function useUpdateArtist() {
  const qc = useQueryClient();
  return useMutation<Artist, Error, { id: string; input: ArtistUpdateInput }>({
    mutationFn: ({ id, input }) => artistsService.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.artists.all }),
  });
}

export function useDeleteArtist() {
  const qc = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: (id) => artistsService.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.artists.all }),
  });
}

/** Superadmin approve / reject / re-queue an artist. */
export function useSetArtistVerification() {
  const qc = useQueryClient();
  return useMutation<Artist, Error, { id: string; status: VerificationStatus }>({
    mutationFn: ({ id, status }) => artistsService.setVerification(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.artists.all }),
  });
}

// --- organizer (tenant-scoped directory) -------------------------------------

/** Typeahead against the global directory. Enabled once the query has a char. */
export function useSearchArtists(q: string) {
  const query = q.trim();
  return useQuery<Artist[]>({
    queryKey: qk.artists.directory(query),
    queryFn: () => artistsService.searchDirectory(query),
    enabled: query.length >= 1,
    placeholderData: keepPreviousData,
  });
}

/**
 * A browseable set of artists (global directory + this tenant's own customs) to
 * surface before the organizer types anything into the picker.
 */
export function useRecommendedArtists(limit = 12) {
  return useQuery<Artist[]>({
    queryKey: qk.artists.directory("__recommended__"),
    queryFn: () => artistsService.recommended(limit),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useContributeArtist() {
  const qc = useQueryClient();
  return useMutation<Artist, Error, ContributeArtistInput>({
    mutationFn: (input) => artistsService.contribute(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.artists.all }),
  });
}
