/**
 * Central site configuration for MIB Works.
 * Insert real external URLs, installer links, and contact details here later.
 * Keep unconfigured destinations as null so the UI renders honest unavailable states.
 */
export const SITE_CONFIG = {
  brand: 'MIB Works',
  hostingNote: 'Planned for Cloudflare Pages (proposed: mibworks.pages.dev, subject to availability).',
  developer: {
    name: 'MrMIB',
    githubHandle: 'MrGrimJoe',
    githubUrl: 'https://github.com/MrGrimJoe',
    pronouns: 'He/him',
    existingWebsiteUrl: 'https://mrmib.web.app/',
    contactEmail: null as string | null,
  },
  downloads: {
    toki: {
      /**
       * Set this to the verified HTTPS installer URL when ready (e.g. from Cloudflare R2 or GitHub Releases).
       * Never point this at the testing repository root.
       */
      installerUrl: null as string | null,
      versionLabel: null as string | null,
      sha256: null as string | null,
      fileName: null as string | null,
      releaseNotesUrl: null as string | null,
      channelLabel: 'Beta (Windows)',
    },
  },
} as const;
