"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { galleryService, type GalleryPhoto } from "@/lib/api/gallery.service";

const galleryKey = (eventId: string) => ["gallery", eventId] as const;

export function useEventGallery(eventId: string | undefined) {
  return useQuery({
    queryKey: galleryKey(eventId ?? ""),
    queryFn: () => galleryService.list(eventId!),
    enabled: !!eventId,
  });
}

export function useUploadGalleryPhoto(eventId: string) {
  const qc = useQueryClient();
  return useMutation<GalleryPhoto, Error, { image: string; fileName?: string }>({
    mutationFn: ({ image, fileName }) => galleryService.upload(eventId, image, fileName),
    onSuccess: () => qc.invalidateQueries({ queryKey: galleryKey(eventId) }),
  });
}

export function useRemoveGalleryPhoto(eventId: string) {
  const qc = useQueryClient();
  return useMutation<{ success: boolean }, Error, string>({
    mutationFn: (mediaAssetId) => galleryService.remove(eventId, mediaAssetId),
    onSuccess: () => qc.invalidateQueries({ queryKey: galleryKey(eventId) }),
  });
}
