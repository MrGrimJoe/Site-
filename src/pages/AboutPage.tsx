import { ArrowUpRight } from 'lucide-react';
import { PublicLayout } from '../components/ShellLayout';
import { SITE_CONFIG } from '../data/site-config';
import { Link } from '../lib/router';

const FOCUS_AREAS = [
  'Programming languages and developer tooling',
  'Desktop applications and Windows automation',
  'Android applications',
  'Compression engineering',
  'Offline-first software',
  'Web applications and browser extensions',
  'Media processing and AI-assisted production systems',
];

const TECHNOLOGIES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'C++',
  'Kotlin',
  'HTML',
  'CSS',
  'React',
  'Vite',
  'Cloudflare Workers',
  'Cloudflare Pages',
  'D1',
  'R2',
  'SQLite',
  'Express',
  'FastAPI',
];

export function AboutPage() {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-3xl space-y-12">
        <section className="space-y-4">
          <p className="text-[13px] font-mono text-ink-muted">/about</p>
          <h1 className="text-[clamp(1.85rem,3.4vw,2.4rem)] font-semibold leading-[1.16] text-ink">
            About {SITE_CONFIG.developer.name}
          </h1>
          <div className="space-y-3.5 text-[15px] text-ink-secondary leading-[1.68] max-w-[65ch]">
            <p>
              I&apos;m an independent developer balancing college with building software. MIB Works
              is my central home for the projects, applications and tools I develop.
            </p>
            <p>
              This website isn&apos;t intended to be a flashy corporate presence. I work primarily
              independently across systems, desktop, mobile, and web software, and I organize work
              here by product family rather than dumping unrelated repositories into a flat grid.
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-b border-border divide-y sm:divide-y-0 text-[13.5px] mt-6">
            <div className="py-3.5 sm:pr-6 sm:border-b sm:border-border">
              <dt className="text-[12px] text-ink-muted">Name &amp; pronouns</dt>
              <dd className="font-medium text-ink mt-0.5">
                {SITE_CONFIG.developer.name} ({SITE_CONFIG.developer.pronouns})
              </dd>
            </div>
            <div className="py-3.5 sm:pl-6 sm:border-l sm:border-b sm:border-border">
              <dt className="text-[12px] text-ink-muted">GitHub profile</dt>
              <dd className="mt-0.5">
                <a
                  href={SITE_CONFIG.developer.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent underline underline-offset-4"
                >
                  github.com/{SITE_CONFIG.developer.githubHandle}
                  <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div className="py-3.5 sm:pr-6">
              <dt className="text-[12px] text-ink-muted">Existing website</dt>
              <dd className="mt-0.5">
                <a
                  href={SITE_CONFIG.developer.existingWebsiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent underline underline-offset-4"
                >
                  mrmib.web.app
                  <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div className="py-3.5 sm:pl-6 sm:border-l sm:border-border">
              <dt className="text-[12px] text-ink-muted">Hosting target</dt>
              <dd className="text-ink mt-0.5">Cloudflare Pages (proposed: mibworks.pages.dev)</dd>
            </div>
          </dl>
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-ink">Areas of work</h2>
          <ul className="space-y-2 text-[14.5px] text-ink-secondary list-disc pl-5">
            {FOCUS_AREAS.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-base font-semibold text-ink">Technologies used across projects</h2>
          <p className="text-[14px] text-ink-secondary leading-relaxed max-w-[65ch]">
            Individual projects use whichever tools fit the problem—not every project shares the
            same technology stack.
          </p>
          <p className="text-[13.5px] font-mono text-ink leading-relaxed pt-1">
            {TECHNOLOGIES.join(' · ')}
          </p>
        </section>

        <section className="border-t border-border pt-8 space-y-3">
          <h2 className="text-base font-semibold text-ink">Explore the portfolio</h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
            <Link to="/projects" className="text-accent font-medium underline underline-offset-4">
              All product families
            </Link>
            <Link to="/newbaru" className="text-ink-secondary hover:text-ink underline underline-offset-4">
              Newbaru app
            </Link>
            <Link to="/tvmate" className="text-ink-secondary hover:text-ink underline underline-offset-4">
              TVMate provider portal
            </Link>
            <Link to="/download/toki" className="text-ink-secondary hover:text-ink underline underline-offset-4">
              Try TOKI
            </Link>
          </div>
        </section>
        </div>
      </div>
    </PublicLayout>
  );
}
