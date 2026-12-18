export const FEATURE_FLAGS = {
  // Core product pillars (active)
  squadLfg: true,
  communities: true,
  directMessages: true,
  gameHub: true,
  // Secondary / showcase features (disabled via flags, preserved intact in codebase)
  profileBadges: false,
  profileGuestbook: true,
  profileGear: true,
  profileRichBio: true,
  communityEvents: false,
  communityMockLinks: false,
  rightBarEvents: false,
  backendWakeBanner: import.meta.env.VITE_ENABLE_WAKE_BANNER === 'true',
} as const;
