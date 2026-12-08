export * from './components/ui';
export {
  AuthProvider,
  useAuthContext,
  type AuthContextValue,
  type AuthProviderProps,
  type AuthLoginCredentials,
  type AuthUser,
} from './context/AuthContext';
export {
  LocaleProvider,
  useLocale,
  type LocaleContextValue,
} from './context/LocaleContext';
export {
  ThemeProvider,
  useTheme,
  type ResolvedTheme,
  type ThemeContextValue,
} from './context/ThemeContext';
export {
  ar,
  dictionaries,
  en,
  type Dictionary,
  type Locale,
  type Widened,
} from './i18n';
export { APP_VERSION } from './lib/appVersion';
export {
  isoToLocalDateKey,
  isoToLocalDateTime,
  localDateTimeToIso,
  parseLocalDateKey,
  toLocalDateKey,
  viewerTimezone,
} from './lib/datetime';
export {
  ENGINEER_COLOR_COUNT,
  engineerColorSlot,
  engineerColorVar,
  engineerInitials,
} from './lib/engineerColor';
export {
  COVERAGE_TYPES,
  formatCoverage,
  type CoverageFields,
  type CoverageType,
} from './lib/coverage';
export {
  apiError,
  client,
  configureClient,
  extractApiErrorMessage,
  isForbiddenError,
  setClientLocale,
  type ApiErrorBody,
  type ApiMeta,
  type ConfigureClientOptions,
  type ParsedApiError,
} from './lib/client';
export {
  authEffectOf,
  TENANT_ERROR_CODES,
  type AuthErrorEffect,
} from './lib/authPolicy';
export {
  formatDate,
  formatDateTime,
  formatMonth,
  serialText,
  formatNumber,
  formatTime,
  interpolate,
  localeTag,
  selectPlural,
  type PluralForms,
} from './lib/format';
export {
  LOCALE_STORAGE_KEY,
  TENANT_STORAGE_KEY,
  THEME_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
  clearAllAuth,
  clearTenant,
  clearToken,
  configureStorage,
  getStoredLocale,
  getStoredTheme,
  getTenant,
  getToken,
  migrateLegacyToken,
  notifyAuthEvent,
  setStoredLocale,
  setStoredTheme,
  setTenant,
  setToken,
  subscribeAuthEvents,
  type AuthEventType,
  type ConfigureStorageOptions,
  type ThemeMode,
} from './lib/storage';
export { captureTenantFromUrl } from './lib/tenantFromUrl';
export {
  RESERVED_HOSTNAMES,
  RESERVED_SUBDOMAINS,
  TENANT_DOMAINS,
  tenantFromHost,
} from './lib/tenantHost';
export {
  cachedOrganizationLogo,
  lookupOrganization,
  tenantLogoFrom,
  type OrganizationState,
  type TenantLogo,
} from './tenant/organization';
export { BrandMark, type BrandMarkProps } from './tenant/BrandMark';
export { useOrganization } from './tenant/useOrganization';
export { OrganizationName } from './tenant/OrganizationName';
export { SERVEXA_HOME_URL, TenantNotFound } from './tenant/TenantNotFound';
export { useDebounce } from './lib/useDebounce';
export { memoryClear, memoryGet, memorySet } from './lib/memoryCache';
export { usePagedList, type Page, type PageMeta, type PagedList } from './lib/usePagedList';
export { useCachedQuery, type CachedQuery } from './lib/useCachedQuery';
export {
  hasRoleAbility,
  useRole,
  type StaffAbility,
  type StaffRole,
  type UseRoleResult,
} from './lib/useRole';
export {
  deleteNotification,
  fetchNotificationPreferences,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
  type AppNotification,
  type NotificationPage,
  type NotificationPreference,
  type NotificationType,
} from './notifications/api';
export {
  configurePush,
  disablePush,
  enablePush,
  markPushPromptOffered,
  pushConfig,
  pushEnabledHere,
  pushPermission,
  pushPromptOffered,
  pushSupport,
  syncPush,
  type ConfigurePushOptions,
  type PushPermission,
  type ServiceWorkerSource,
} from './notifications/push';
export {
  detectPushSupport,
  iosVersion,
  platformOf,
  shouldOfferPushPrompt,
  type PushEnvironment,
  type PushSupport,
} from './notifications/pushSupport';
export {
  notifyNotificationsChanged,
  useForegroundPush,
  useNotificationFeed,
  useUnreadCount,
  type NotificationFeed,
} from './notifications/hooks';
export {
  debugPush,
  isOnTarget,
  notificationHref,
  parseForegroundPush,
  type ForegroundPush,
} from './notifications/foregroundPush';
export {
  ForegroundNotifications,
  type ForegroundNotificationsProps,
} from './notifications/ForegroundNotifications';
export {
  NotificationBell,
  NotificationList,
  type NotificationBellProps,
  type NotificationListProps,
} from './notifications/NotificationList';
export { PushSettings } from './notifications/PushSettings';
export { AvatarEditor, type AvatarEditorProps } from './avatars/AvatarEditor';
export {
  AvatarTooLargeError,
  prepareAvatar,
  removeMyAvatar,
  removeUserAvatar,
  uploadMyAvatar,
  uploadUserAvatar,
} from './avatars/api';
export { AVATAR_MAX_BYTES, AVATAR_SIZE, squareCrop } from './avatars/avatarImage';
export { encodeJpeg, type EncodePlan } from './lib/photoEncode';
export { pushShortState, pushSummary } from './notifications/pushWords';
export { PushOffBanner, PushOffLine } from './notifications/PushStatusNotice';
export { refreshPushStatus, usePushStatus, type PushStatusSnapshot } from './notifications/usePushStatus';
export { describePushStatus, type PushReach, type PushStatus } from './notifications/pushStatus';
export {
  AREA_CODES,
  JOB_TYPES,
  JOB_TYPE_LETTERS,
  contractLabel,
  describeReference,
  isAreaCode,
  normaliseReference,
  visitReference,
  type AreaCode,
  type JobType,
  type ReferenceDescription,
  type ReferenceParts,
  type ReferenceProblem,
  type ReferenceWarning,
  type ServiceRequestStatus,
} from './lib/serviceRequests';
