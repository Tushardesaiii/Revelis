// Public surface of the API layer.
export { apiRequest, apiRequestWithMeta, type RequestOptions, type Query } from "./client";
export { ApiError, friendlyMessage, mapStatusToCode } from "./errors";
export { authService, type LoginInput, type OrganizerRegisterInput } from "./auth.service";
export {
  eventsService,
  type CreateEventInput,
  type DraftTier,
  type UpdateEventInput,
  type EditableTier,
} from "./events.service";
export { categoriesService, type PublicCategory } from "./categories.service";
export { storiesService, type CreateStoryInput } from "./stories.service";
export { organizersService, type OrganizerProfileInput } from "./organizers.service";
export {
  platformService,
  type PlatformOrganizer,
  type PlatformUser,
  type PlatformUsersResult,
  type OrganizerApplication,
  type ApplicationStatus,
  type PlatformEvent,
  type PlatformSettlement,
  type PlatformAnalytics,
  type PlatformStory,
  type PlatformGalleryPhoto,
  type PlatformPayments,
  type PlatformPaymentTransaction,
  type PlatformPaymentRefund,
} from "./platform.service";
export { assetsService, fileToDataUri } from "./assets.service";
export {
  artistsService,
  type ArtistInput,
  type ArtistUpdateInput,
  type ContributeArtistInput,
  type ListPlatformArtistsParams,
} from "./artists.service";
export { settingsService, type PlatformSettings, type PlatformSettingsUpdate } from "./settings.service";
export { geoService, type ResolvedMaps } from "./geo.service";
export { configureSessionBridge, sessionBridge, type SessionTokens } from "./session";
export type {
  AuthResult,
  AuthTokensResponse,
  BackendUser,
  TenantListItem,
  TenantRecord,
  OrganizerApprovalStatus,
  TenantMemberRole,
  BackendEvent,
  BackendEventStatus,
  BackendTicketType,
  BackendVenue,
  BackendCategory,
  BackendStory,
  StoryOwnerType,
  Artist,
  ArtistSource,
  UploadedAsset,
  BackendOrganizer,
  OrganizerSocialLink,
  VerificationStatus,
} from "./types";
