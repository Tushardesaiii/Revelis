import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// The platform-wide category/interest taxonomy — the same list the mobile
// app's Interest DNA picker uses, so a category picked here always matches
// an interest a consumer can select. Public + tenant-independent, so no
// auth/tenant header is needed.
export interface PublicCategory {
  id: string;
  label: string;
}

export const categoriesService = {
  list() {
    return apiRequest<PublicCategory[]>(ENDPOINTS.categories.publicList, { auth: false });
  },
};
