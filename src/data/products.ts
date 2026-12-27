export type ProductCategory =
  | 'Languages & Systems'
  | 'Desktop & Mobile'
  | 'Media & Video'
  | 'Web & Utilities';

export interface ProductRepository {
  name: string;
  role: string;
  relationship: string;
  language?: string;
  platform?: 'Windows' | 'Android' | 'Cross-platform' | 'Web';
  description: string;
  /** Populate later with verified GitHub URLs. */
  repoUrl: string | null;
  docsUrl: string | null;
  releasesUrl: string | null;
}

export interface ProductScreenshotSlot {
  id: string;
  caption: string;
  /** Populate later with local asset path or verified URL. */
  imageUrl: string | null;
  alt: string;
}

export interface ProductActionLink {
  label: string;
  to: string;
  variant?: 'primary' | 'secondary';
}

export interface ProductFamily {
  slug: string;
  name: string;
  familyLabel: string;
  category: ProductCategory;
  featured?: boolean;
  status: string;
  shortSummary: string;
  overview: string[];
  attribution?: string;
  notice?: string;
  hasUsersPage: boolean;
  hasDevelopersPage: boolean;
  platformTabs?: Array<'Windows' | 'Android'>;
  primaryAppLinks?: ProductActionLink[];
  users?: {
    problemSolved: string;
    capabilities: string[];
    compatibility: string;
    installation: string;
    limitations: string[];
    downloadRoute?: string;
    supportNote: string;
  };
  developers?: {
    architectureSummary: string[];
    stackNotes: string[];
    developmentStatus: string;
    setupNotes: string;
    contributionNotes: string;
    repositories: ProductRepository[];
  };
  screenshots?: ProductScreenshotSlot[];
}

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Languages & Systems',
  'Desktop & Mobile',
  'Media & Video',
  'Web & Utilities',
];

export const PRODUCT_FAMILIES: ProductFamily[] = [
  {
    slug: 'newbaru',
    name: 'Newbaru',
    familyLabel: 'Newbaru Ecosystem',
    category: 'Languages & Systems',
    featured: true,
    status: 'Beta',
    shortSummary:
      'Declarative programming language for web applications and interactive pages, with its own CLI, package tooling, and Python/FastAPI integration.',
    overview: [
      'Newbaru is a beta declarative programming language for building web applications and interactive pages. It pairs .rz language files with the nbaru CLI, a package manager, a plugin system, Quark UI components, reactive state, and animation/motion support.',
      'The ecosystem also includes Windows and Linux installers, a VS Code extension, and pythonmaster—a companion Python/FastAPI integration that belongs to the same product family rather than standing apart as an unrelated tool.',
    ],
    attribution:
      'Newbaru grew from CDRCA, an animation-scripting language by Muhammad Ayyan. Newbaru is a separate language ecosystem, not simply a renamed CDRCA.',
    hasUsersPage: true,
    hasDevelopersPage: true,
    primaryAppLinks: [
      { label: 'Open Newbaru app', to: '/newbaru', variant: 'primary' },
      { label: 'Workspace shell', to: '/newbaru/dashboard', variant: 'secondary' },
    ],
    users: {
      problemSolved:
        'Aims to simplify authoring interactive web pages and motion-heavy interfaces through declarative .rz source files and integrated project tooling.',
      capabilities: [
        '.rz declarative language files',
        'nbaru CLI for running and managing projects',
        'Package manager and plugin system',
        'Windows and Linux installers (URLs pending)',
        'VS Code extension support',
        'Quark UI components, reactive state, and animations/motion',
      ],
      compatibility: 'Planned support for Windows and Linux development environments. Exact installer requirements will be listed once links are attached.',
      installation:
        'Installer URLs and package registry downloads will be published here once provided. Until then, use the Newbaru app shell to preview supporter onboarding and upload preparation.',
      limitations: [
        'Currently in beta; syntax, tooling, and package formats may change between releases.',
        'Online package registry, dependency resolution, and R2 storage backend are not yet connected.',
      ],
      supportNote: 'Project questions and bug reports will route through the repository issue tracker once links are configured.',
    },
    developers: {
      architectureSummary: [
        'Separates the core Newbaru language toolchain (.rz parsing, CLI, UI runtime, and package/plugin tooling) from optional backend integrations such as pythonmaster.',
        'The upcoming supporter workspace will store validated package manifests in Cloudflare D1 and archive artifacts in Cloudflare R2 after moderation.',
      ],
      stackNotes: [
        'Language files: .rz',
        'Tooling: nbaru CLI, VS Code extension, package manager, plugin system',
        'Companion backend integration: Python / FastAPI via pythonmaster',
      ],
      developmentStatus: 'Active beta development. Language docs and package registry backend are staged separately from the portfolio site.',
      setupNotes: 'Repository URLs, build instructions, and release links will be inserted in src/data/products.ts once provided.',
      contributionNotes: 'Newbaru maintains explicit attribution to CDRCA by Muhammad Ayyan while developing as an independent ecosystem.',
      repositories: [
        {
          name: 'Newbaru',
          role: 'Primary repository',
          relationship: 'Core language, .rz toolchain, nbaru CLI, package manager, plugin system, and UI runtime.',
          description: 'Main Newbaru beta ecosystem repository including installers and VS Code extension integration.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
        {
          name: 'pythonmaster',
          role: 'Companion ecosystem integration',
          relationship: 'Part of the Newbaru ecosystem (not a separate flagship product).',
          language: 'Python',
          description:
            'Python/FastAPI integration providing a Newbaru plugin, Python API declaration support, companion CLI, project scaffolding, backend execution, dependency management, and deployment assistance.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
    screenshots: [
      {
        id: 'newbaru-editor',
        caption: 'Newbaru (.rz) authoring and VS Code extension view — image pending.',
        imageUrl: null,
        alt: 'Placeholder for Newbaru editor screenshot',
      },
    ],
  },
  {
    slug: 'toki',
    name: 'TOKI',
    familyLabel: 'TOKI',
    category: 'Desktop & Mobile',
    featured: true,
    status: 'Beta (Windows)',
    shortSummary:
      'Local-first Windows desktop assistant that routes requests to built-in commands and system operations without depending entirely on AI.',
    overview: [
      'TOKI is a local-first Windows desktop assistant designed to understand everyday requests and dispatch them directly to built-in system operations and commands—with optional local AI rather than mandatory cloud dependence.',
      'The product family covers both the consumer-facing distribution and the active development/testing edition. Visitors should never need to browse testing branches just to try the desktop app.',
    ],
    notice: 'TOKI is in beta. Review system permissions and beta limitations before relying on it for automated tasks.',
    hasUsersPage: true,
    hasDevelopersPage: true,
    primaryAppLinks: [{ label: 'Try TOKI', to: '/download/toki', variant: 'primary' }],
    users: {
      problemSolved:
        'Handles routine Windows tasks—files, apps, system info, conversions, scheduling, and macros—locally and quickly without sending every request to an external AI service.',
      capabilities: [
        'Files and folder operations',
        'Application launching and management',
        'Windows command routing and GUI interaction',
        'System information inspection',
        'File conversion and compression',
        'Scheduling and reusable macros',
        'Voice and text control',
        'Optional local AI functionality',
      ],
      compatibility: 'Windows desktop. Exact minimum OS build and optional local-AI hardware guidance will be finalized alongside the installer.',
      installation:
        'Use the dedicated /download/toki entry point once the verified installer URL is configured. Do not download testing source branches expecting a consumer installer.',
      limitations: [
        'Beta software: behavior may vary across Windows configurations and permissions.',
        'The public installer URL has not been supplied yet, so direct download is currently unavailable.',
        'Optional local AI features depend on local system resources.',
      ],
      downloadRoute: '/download/toki',
      supportNote: 'Report unexpected command or GUI behavior with Windows version details once support channels are linked.',
    },
    developers: {
      architectureSummary: [
        'Routes user input through deterministic built-in command handlers before falling back to optional local AI interpretation.',
        'Maintains separate repositories for active development/testing (TOKI-BETA) and consumer-facing packaging (Toki-1.1.1-consumer) under the single TOKI product identity.',
      ],
      stackNotes: [
        'Target platform: Windows desktop',
        'Execution model: Local-first command routing with optional local AI',
      ],
      developmentStatus: 'Active beta and testing. Testing edition evolves in TOKI-BETA; consumer packaging is tracked separately.',
      setupNotes: 'Developer setup instructions and release notes will be linked here once the repository URLs are supplied.',
      contributionNotes: 'Clearly distinguish reproducible testing issues in TOKI-BETA from consumer installer feedback.',
      repositories: [
        {
          name: 'TOKI-BETA',
          role: 'Development and testing edition',
          relationship: 'Primary developer-facing reference for current architecture and experimental features.',
          platform: 'Windows',
          description: 'Active testing repository containing ongoing command routing, macro, and local AI development.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
        {
          name: 'Toki-1.1.1-consumer',
          role: 'Consumer distribution edition',
          relationship: 'Consumer-facing distribution of the same TOKI product family.',
          platform: 'Windows',
          description: 'Distribution-oriented edition aligned with the public TOKI desktop experience.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
    screenshots: [
      {
        id: 'toki-desktop',
        caption: 'TOKI Windows desktop interface — screenshot pending.',
        imageUrl: null,
        alt: 'Placeholder for TOKI desktop screenshot',
      },
    ],
  },
  {
    slug: 'rin',
    name: 'Rin',
    familyLabel: 'Rin',
    category: 'Desktop & Mobile',
    status: 'In development',
    shortSummary:
      'Private device-to-device ecosystem linking your own Windows and Android devices with encrypted transfer and no central cloud account.',
    overview: [
      'Rin connects a person’s own devices directly without requiring a central account or conventional cloud synchronization service.',
      'Its Windows (C++) and Android (Kotlin) repositories are platform implementations of one product, sharing pairing, clipboard, URL handoff, and encrypted transfer concepts.',
    ],
    hasUsersPage: true,
    hasDevelopersPage: true,
    platformTabs: ['Windows', 'Android'],
    users: {
      problemSolved:
        'Moves clipboard text, URLs, and files directly between your own PC and phone without routing personal data through an always-on cloud account.',
      capabilities: [
        'Clipboard synchronization',
        'URL handoff between paired devices',
        'Direct file transfer and sharing',
        'QR device pairing',
        'Encrypted peer-to-peer communication',
        'Optional relay fallback (Windows implementation)',
      ],
      compatibility: 'Windows PC and Android devices. Specific OS version floors will be added alongside release builds.',
      installation:
        'Release installers and APK links will be posted here once provided. Pair devices directly via QR code after installing on both platforms.',
      limitations: [
        'Platform builds are not yet linked for public download.',
        'Cross-network transfers depend on peer connectivity or an optional relay fallback.',
      ],
      supportNote: 'Include both Windows and Android versions when reporting pairing or transfer issues.',
    },
    developers: {
      architectureSummary: [
        'Separates native platform codebases while keeping a single Rin product identity and encrypted device-to-device transport model.',
        'Use the Windows and Android tabs below to inspect each implementation’s repository entry without duplicating the product overview.',
      ],
      stackNotes: ['Windows: C++', 'Android: Kotlin', 'Transport: Encrypted peer-to-peer with optional relay fallback'],
      developmentStatus: 'Parallel platform development across Windows and Android.',
      setupNotes: 'Build prerequisites and protocol docs will be linked when repository URLs are inserted.',
      contributionNotes: 'Changes affecting pairing or message format should stay aligned across Rin-windows and Rin-android-.',
      repositories: [
        {
          name: 'Rin-windows',
          role: 'Windows implementation',
          relationship: 'Windows client within the Rin product family.',
          language: 'C++',
          platform: 'Windows',
          description:
            'Clipboard sync, URL handoff, file transfer, QR device pairing, encrypted communication, and optional relay fallback.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
        {
          name: 'Rin-android-',
          role: 'Android implementation',
          relationship: 'Android client within the Rin product family.',
          language: 'Kotlin',
          platform: 'Android',
          description:
            'Android device integration, file sharing, clipboard sync, URL handoff, peer-to-peer communication, and encrypted data transfer.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
    screenshots: [
      {
        id: 'rin-pairing',
        caption: 'Rin Windows and Android pairing flow — screenshots pending.',
        imageUrl: null,
        alt: 'Placeholder for Rin pairing screenshot',
      },
    ],
  },
  {
    slug: 'tvmate-op',
    name: 'TVMate OP',
    familyLabel: 'TVMate OP',
    category: 'Media & Video',
    featured: true,
    status: 'Active development',
    shortSummary:
      'Browser-based universal media player and organizer supporting authorized IPTV catalogs, playlists, and modern streaming protocols—paired with a separate provider portal.',
    overview: [
      'TVMate OP is a browser-based universal media player and organizer that users configure with their own authorized services, catalogs, and playlists.',
      'The player itself is distinct from the TVMate provider portal (/tvmate), which exists solely for approved IPTV providers to manage one-time customer activation tokens and provider-scoped account references.',
    ],
    notice:
      'TVMate OP is a media player for authorized services only. It does not supply or advertise unauthorized media content.',
    hasUsersPage: true,
    hasDevelopersPage: true,
    primaryAppLinks: [
      { label: 'Open TVMate OP', to: '/play/', variant: 'primary' },
      { label: 'Provider portal', to: '/tvmate', variant: 'secondary' },
    ],
    users: {
      problemSolved:
        'Unifies diverse authorized streaming protocols, playlists, and provider catalogs inside one browser-based, offline-capable player shell.',
      capabilities: [
        'Xtream provider integration and M3U playlists',
        'HLS, MPEG-DASH, MP4, and audio playback',
        'WebRTC and MJPEG camera feeds',
        'Appropriate protected-content playback',
        'Local encrypted credential storage',
        'Offline-capable application shell',
      ],
      compatibility: 'Modern desktop and mobile web browsers supporting the relevant media APIs (HLS/DASH/WebRTC/EME where needed).',
      installation:
        'Deployment URL will be added when configured. Providers looking to issue activation tokens should use the separate TVMate provider portal.',
      limitations: [
        'Requires user-supplied credentials or playlists from authorized services.',
        'Provider portal backend (Cloudflare Workers/D1) is not yet connected.',
      ],
      supportNote: 'Keep player usage questions separate from provider onboarding inquiries.',
    },
    developers: {
      architectureSummary: [
        'Client application organizes playback engines (HLS, MPEG-DASH, MP4, audio, WebRTC, MJPEG) behind a unified media player shell with local encrypted credential storage.',
        'Provider onboarding, approval, atomic single-use activation token redemption, and tenant-isolated customer references belong strictly to the separate /tvmate backend portal.',
      ],
      stackNotes: ['Client: Browser-based offline-capable player', 'Portal target: Cloudflare Pages, Workers, D1, Turnstile'],
      developmentStatus: 'Active development across player repository and provider portal shell.',
      setupNotes: 'Player repository URL and provider API contract docs will be linked here once supplied.',
      contributionNotes: 'Never store provider master credentials or cross-provider customer data in frontend code.',
      repositories: [
        {
          name: 'TVMate-OP',
          role: 'Primary repository',
          relationship: 'Universal browser-based media player and organizer.',
          platform: 'Web',
          description:
            'Xtream/M3U integration, HLS, MPEG-DASH, MP4, audio, WebRTC, MJPEG feeds, local encrypted credential storage, and offline-capable shell.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
    screenshots: [
      {
        id: 'tvmate-player',
        caption: 'TVMate OP media player shell — screenshot pending.',
        imageUrl: null,
        alt: 'Placeholder for TVMate OP player screenshot',
      },
    ],
  },
  {
    slug: 'amdc',
    name: 'AMDC',
    familyLabel: 'AMDC',
    category: 'Languages & Systems',
    status: 'Technical project',
    shortSummary:
      'Adaptive Multi-Model Data Compression in C++ featuring multiple codecs, memory-page compression, parallel processing, and a C interface.',
    overview: [
      'AMDC (Adaptive Multi-Model Data Compression) is a C++ compression engineering project focused on compression ratio, decompression speed, and memory-page compression.',
      'It ships multiple codec implementations (amdc1, amdcb, amdcf), parallel processing support, a C interface, and testing/benchmarking tools. No benchmark numbers are claimed here until verified datasets are published.',
    ],
    hasUsersPage: false,
    hasDevelopersPage: true,
    developers: {
      architectureSummary: [
        'Multi-model codec architecture housing amdc1, amdcb, and amdcf alongside memory-page compression functionality.',
        'Includes a C-compatible interface for embedding in other runtimes and tooling for reproducible testing and benchmarking.',
      ],
      stackNotes: ['Core language: C++', 'Interface: C ABI', 'Components: amdc1, amdcb, amdcf, memory-page codec, parallel processing'],
      developmentStatus: 'Ongoing engineering and benchmarking project. Benchmark figures intentionally omitted until published from reproducible runs.',
      setupNotes: 'Build toolchain and repository links will be added once supplied.',
      contributionNotes: 'Benchmark claims should include corpus, hardware, and build flags.',
      repositories: [
        {
          name: 'AMDC',
          role: 'Primary repository',
          relationship: 'Core C++ codecs, C interface, and benchmark suite.',
          language: 'C++',
          description: 'Adaptive Multi-Model Data Compression covering amdc1, amdcb, amdcf, memory-page compression, and parallel processing.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'mika',
    name: 'Mika',
    familyLabel: 'Mika',
    category: 'Web & Utilities',
    status: 'Prototype (1.0)',
    shortSummary:
      'Prototype exploring professional relationships, organizational authority, and accountability—who was authorized to assign work and who delivered it.',
    overview: [
      'Mika is not intended to be another generic task manager. Its central focus is organizational authority and accountability: capturing who had authority to assign work and who actually delivered it.',
      'The current codebase is an early prototype (mika-prototype-1.0) testing those core relationship and responsibility concepts.',
    ],
    hasUsersPage: true,
    hasDevelopersPage: true,
    users: {
      problemSolved:
        'Clarifies responsibility chains inside teams where standard task checklists lose track of delegation authority and delivery accountability.',
      capabilities: [
        'Modeling professional relationships and authority lines',
        'Recording who was authorized to assign work',
        'Tracking actual delivery against assignment origin',
      ],
      compatibility: 'Prototype stage; usage environment details will be listed once repository docs are linked.',
      installation: 'No public deployment or installer is configured yet.',
      limitations: ['Early prototype (1.0) intended to validate core concepts rather than serve production organizations.'],
      supportNote: 'Feedback should focus on the authority/accountability model in the prototype.',
    },
    developers: {
      architectureSummary: [
        'Prototype codebase exploring data modeling around relationships, delegation authority, and delivery records.',
      ],
      stackNotes: ['Grounded in mika-prototype-1.0 repository'],
      developmentStatus: 'Prototype 1.0.',
      setupNotes: 'Repository link and setup steps will be inserted when provided.',
      contributionNotes: 'Keep scope anchored to organizational authority and accountability rather than generic task CRUD.',
      repositories: [
        {
          name: 'mika-prototype-1.0',
          role: 'Prototype repository',
          relationship: 'Initial prototype exploring Mika’s accountability model.',
          description: 'Professional relationships, delegation authority, and delivery tracking prototype.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'blaze',
    name: 'Blaze',
    familyLabel: 'Media & Video Tools',
    category: 'Media & Video',
    status: 'Technical project',
    shortSummary:
      'Deterministic screenplay-to-animation/video system turning structured screenplay text into scenes, characters, dialogue, and assembled video.',
    overview: [
      'Blaze is a screenplay-to-animation/video system. Users author structured screenplay text, and Blaze processes it into scenes, characters, dialogue, and an assembled video through a deterministic rendering pipeline.',
      'Grouped under Media & Video Tools alongside BlazEng for discoverability, Blaze remains a distinct product with its own deterministic pipeline and identity.',
    ],
    hasUsersPage: false,
    hasDevelopersPage: true,
    developers: {
      architectureSummary: [
        'Structured screenplay input feeds a deterministic pipeline generating scenes, character placement, dialogue timing, and final video assembly.',
      ],
      stackNotes: ['Deterministic screenplay-to-video pipeline'],
      developmentStatus: 'Standalone project distinct from BlazEng.',
      setupNotes: 'Repository link and usage guide will be added when supplied.',
      contributionNotes: 'Do not merge Blaze concepts with BlazEng’s AI-assisted studio architecture.',
      repositories: [
        {
          name: 'blaze',
          role: 'Primary repository',
          relationship: 'Standalone screenplay-to-video product within Media & Video Tools.',
          description: 'Structured screenplay parsing and deterministic scene/dialogue/video assembly.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'blazeng',
    name: 'BlazEng',
    familyLabel: 'Media & Video Tools',
    category: 'Media & Video',
    status: 'Technical project',
    shortSummary:
      'Separate AI-assisted production studio for story and shot planning, character assets, Godot/Blender rendering, repair options, and editable timelines.',
    overview: [
      'BlazEng is a separate AI-assisted production studio—distinct from Blaze’s deterministic screenplay pipeline.',
      'It covers story and shot planning, character asset generation, dialogue, Godot and Blender rendering, validation and repair options, video assembly, and editable timeline output.',
    ],
    hasUsersPage: false,
    hasDevelopersPage: true,
    developers: {
      architectureSummary: [
        'End-to-end production orchestration spanning planning, asset generation, dialogue, Godot/Blender rendering stages, automated validation/repair passes, video assembly, and editable timeline export.',
      ],
      stackNotes: ['Rendering integrations: Godot, Blender', 'Output: Assembled video and editable timeline'],
      developmentStatus: 'Separate product within the Media & Video Tools category.',
      setupNotes: 'Repository link, Godot/Blender version notes, and pipeline setup will be added when provided.',
      contributionNotes: 'Maintain clear boundary between BlazEng and Blaze.',
      repositories: [
        {
          name: 'BlazEng',
          role: 'Primary repository',
          relationship: 'Standalone AI-assisted studio within Media & Video Tools.',
          description: 'Story/shot planning, asset generation, Godot/Blender rendering, validation/repair, and timeline output.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'jamal-frozen-food',
    name: 'Jamal Frozen Food',
    familyLabel: 'Jamal Frozen Food',
    category: 'Web & Utilities',
    status: 'Applied software',
    shortSummary:
      'Offline-first point-of-sale and stock management application built for real frozen-food shop operations.',
    overview: [
      'An offline-first point-of-sale and stock management application supporting day-to-day frozen-food retail workflows—from product catalog and stock receiving to billing, receipts, customer credit tracking, and backups.',
      'No private shop records or customer information are exposed on this public site.',
    ],
    hasUsersPage: true,
    hasDevelopersPage: true,
    users: {
      problemSolved:
        'Keeps billing, inventory tracking, and unpaid customer credit ledgers reliable even when internet connectivity is unavailable.',
      capabilities: [
        'Product catalog and inventory tracking',
        'Billing, discounts, and receipt output',
        'Customer credit and unpaid bill tracking',
        'Stock receiving workflows',
        'Analytics overview',
        'Offline storage, synchronization, and backups',
      ],
      compatibility: 'Offline-first application; specific runtime requirements will be listed alongside documentation.',
      installation: 'Built for operational use. Deployment details remain private to the business.',
      limitations: ['Private shop records, pricing, and customer details are intentionally excluded from public pages.'],
      supportNote: 'Operational support is handled directly rather than through a public portal.',
    },
    developers: {
      architectureSummary: [
        'Offline-first data layer paired with synchronization and backup tooling to protect transaction and inventory history.',
      ],
      stackNotes: ['Offline-first POS, stock ledger, sync, and backup architecture'],
      developmentStatus: 'Practical applied software project.',
      setupNotes: 'Repository URL and technical docs will be added when supplied.',
      contributionNotes: 'Keep sample data synthetic if publishing screenshots or docs; never include real shop/customer records.',
      repositories: [
        {
          name: 'Jamal-Frozen-Food',
          role: 'Primary repository',
          relationship: 'Offline-first POS and stock management application.',
          description: 'Catalog, inventory, billing, discounts, receipts, credit ledger, stock receiving, analytics, sync, and backups.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'pgc',
    name: 'PGC Student Web Projects',
    familyLabel: 'PGC Web Projects',
    category: 'Web & Utilities',
    status: 'Student web group',
    shortSummary:
      'Connected student-oriented website projects organized together as one group. Not officially endorsed by Punjab Group of Colleges.',
    overview: [
      'Groups two related student-oriented web repositories—PGC-site- and Pgc-makeover-—so they are understood as connected iterations/efforts rather than unrelated portfolio items.',
    ],
    notice: 'Independent student projects. Not affiliated with or officially endorsed by Punjab Group of Colleges.',
    hasUsersPage: false,
    hasDevelopersPage: true,
    developers: {
      architectureSummary: [
        'Two connected web repositories exploring student-facing site structure and redesign work.',
      ],
      stackNotes: ['Web frontend repositories grouped under one portfolio entry'],
      developmentStatus: 'Completed / exploratory student web work.',
      setupNotes: 'Individual repository links and roles will be populated once URLs are supplied.',
      contributionNotes: 'Clearly retain the non-endorsement notice on any public deployment.',
      repositories: [
        {
          name: 'PGC-site-',
          role: 'Student web project',
          relationship: 'Part of the PGC student web projects group.',
          platform: 'Web',
          description: 'Initial student-oriented website repository.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
        {
          name: 'Pgc-makeover-',
          role: 'Redesign iteration',
          relationship: 'Related makeover effort within the PGC student web projects group.',
          platform: 'Web',
          description: 'Follow-up web redesign repository connected to PGC-site-.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'nope',
    name: 'Nope',
    familyLabel: 'Nope',
    category: 'Web & Utilities',
    status: 'In development',
    shortSummary:
      'Local-first Chromium browser filtering extension for user-created rules, sponsored-result hiding, domain exceptions, and optional filter packs.',
    overview: [
      'Nope is a local-first Chromium browser extension giving users direct control over sponsored results, page clutter, and content filtering rules without sending browsing activity to an external service.',
    ],
    hasUsersPage: true,
    hasDevelopersPage: true,
    users: {
      problemSolved:
        'Lets users hide sponsored results and unwanted page elements using transparent local rules, site-specific adapters, and easy exceptions.',
      capabilities: [
        'User-created custom filters',
        'Sponsored-result hiding',
        'Content filtering and domain rules',
        'Website-specific adapters',
        'Per-site exceptions',
        'Optional filter packs',
        'Local usage statistics',
      ],
      compatibility: 'Chromium-based desktop browsers supporting extensions.',
      installation: 'Extension package / store link will be posted once provided.',
      limitations: ['Public package link is not yet configured.'],
      supportNote: 'Include site domain and rule details when reporting filtering edge cases.',
    },
    developers: {
      architectureSummary: [
        'Local rule engine combining user rules, domain exceptions, optional filter packs, and website-specific adapters.',
      ],
      stackNotes: ['Platform: Chromium extension'],
      developmentStatus: 'Active utility project.',
      setupNotes: 'Load-unpacked instructions and repository link will be added once supplied.',
      contributionNotes: 'Document website-specific adapters cleanly so breakage is easy to diagnose.',
      repositories: [
        {
          name: 'Nope',
          role: 'Primary repository',
          relationship: 'Chromium browser filtering extension.',
          platform: 'Web',
          description: 'Local-first filtering extension with custom rules, adapters, domain exceptions, filter packs, and stats.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'student-planner',
    name: 'Student Planner',
    familyLabel: 'Student Planner',
    category: 'Desktop & Mobile',
    status: 'In development',
    shortSummary:
      'Android study-planning application built for Pakistani board students, with study plan generation, timetables, reminders, past-paper quizzes, and offline fallback.',
    overview: [
      'Student Planner focuses on the practical study workflow of Pakistani board students: generating study plans, organizing timetables, syncing calendar reminders, practicing with past-paper quizzes, and keeping planning usable offline.',
    ],
    hasUsersPage: true,
    hasDevelopersPage: true,
    users: {
      problemSolved:
        'Brings timetable scheduling, reminders, past-paper practice, and resilient offline study planning together for board exam preparation.',
      capabilities: [
        'Study plan generation',
        'Timetable management',
        'Calendar integration and reminders',
        'Study assistance',
        'Past-paper quizzes',
        'Offline planning fallback',
      ],
      compatibility: 'Android devices. Minimum Android version will be listed with release builds.',
      installation: 'Release APK or store link will be attached once supplied.',
      limitations: ['No public download link is configured yet.'],
      supportNote: 'Specify board/subject details if reporting past-paper quiz content issues.',
    },
    developers: {
      architectureSummary: [
        'Android study-planning app combining scheduling, reminder/calendar integration, quizzes, and offline fallback logic.',
      ],
      stackNotes: ['Platform: Android'],
      developmentStatus: 'Active Android project.',
      setupNotes: 'Repository link and build notes will be added once provided.',
      contributionNotes: 'Keep offline fallback reliable for students with inconsistent connectivity.',
      repositories: [
        {
          name: 'Student-Planner-APP',
          role: 'Primary repository',
          relationship: 'Android study-planning application.',
          platform: 'Android',
          description: 'Study plans, timetables, calendar integration, reminders, study assistance, past-paper quizzes, and offline fallback.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'rep-counter',
    name: 'Rep Counter',
    familyLabel: 'Rep Counter',
    category: 'Web & Utilities',
    status: 'Small utility',
    shortSummary: 'A small application that counts exercise repetitions.',
    overview: [
      'A focused, small application built to count exercise repetitions. Kept compact here without inventing extra functionality.',
    ],
    hasUsersPage: false,
    hasDevelopersPage: false,
    developers: {
      architectureSummary: ['Compact single-purpose repetition counter repository.'],
      stackNotes: [],
      developmentStatus: 'Compact utility.',
      setupNotes: 'Repository URL will be added when supplied.',
      contributionNotes: '',
      repositories: [
        {
          name: 'Repo-counter-',
          role: 'Primary repository',
          relationship: 'Exercise repetition counter application.',
          description: 'Small application that counts exercise repetitions.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
  {
    slug: 'lypsinc',
    name: 'Lypsinc',
    familyLabel: 'Lypsinc',
    category: 'Media & Video',
    status: 'Technical project',
    shortSummary:
      'Specialized Python media-processing pipeline for synchronizing replacement audio with visible speaking faces in video.',
    overview: [
      'Lypsinc is a specialized Python media-processing pipeline focused on synchronizing replacement audio with visible speaking faces in video.',
      'Intended strictly for authorized media processing, dubbing, and technical experimentation with consent.',
    ],
    notice: 'Use only with media and voices you have authorization and consent to process.',
    hasUsersPage: false,
    hasDevelopersPage: true,
    developers: {
      architectureSummary: [
        'Python processing pipeline aligning replacement audio timing with visible speaking faces in video frames.',
      ],
      stackNotes: ['Language: Python', 'Domain: Video/audio synchronization pipeline'],
      developmentStatus: 'Specialized media-processing project.',
      setupNotes: 'Repository link, model/dependency notes, and setup instructions will be added once supplied.',
      contributionNotes: 'Maintain responsible-use guidance alongside any published tooling.',
      repositories: [
        {
          name: 'Lypsinc',
          role: 'Primary repository',
          relationship: 'Python media-processing pipeline.',
          language: 'Python',
          description: 'Synchronizes replacement audio with visible speaking faces in video.',
          repoUrl: null,
          docsUrl: null,
          releasesUrl: null,
        },
      ],
    },
  },
];

export function getProductBySlug(slug: string): ProductFamily | undefined {
  return PRODUCT_FAMILIES.find((item) => item.slug === slug);
}

export function getFeaturedProducts(): ProductFamily[] {
  return PRODUCT_FAMILIES.filter((item) => item.featured);
}
