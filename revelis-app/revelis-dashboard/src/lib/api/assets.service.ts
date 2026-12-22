import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { UploadedAsset } from "./types";

/** Read a File/Blob as a base64 data URI for upload. */
export function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export const assetsService = {
  /**
   * Upload an image (base64 data URI). The backend optimizes it with sharp,
   * stores it in R2, and returns the asset id + a public /cdn URL.
   */
  upload(image: string, role: "banner" | "thumbnail" | "gallery" | "poster" | "cover" = "gallery"): Promise<UploadedAsset> {
    return apiRequest<UploadedAsset>(ENDPOINTS.assets.upload, {
      method: "POST",
      tenant: true,
      body: { image, role },
    });
  },

  async uploadFile(file: File, role: "banner" | "thumbnail" | "gallery" | "poster" | "cover" = "gallery"): Promise<UploadedAsset> {
    const dataUri = await fileToDataUri(file);
    return this.upload(dataUri, role);
  },
};
