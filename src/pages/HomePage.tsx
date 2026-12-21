import { ArrowUpRight } from 'lucide-react';
import { PublicLayout } from '../components/ShellLayout';
import { LinkButton } from '../components/UI';
import { PRODUCT_FAMILIES } from '../data/products';
import { SITE_CONFIG } from '../data/site-config';
import { Link } from '../lib/router';

export function HomePage() {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-3xl space-y-14">
        {/* Developer introduction */}
        <section className="space-y-4">
          <p className="text-[13px] font-medium text-ink-muted">
            {SITE_CONFIG.developer.name} ({SITE_CONFIG.developer.githubHandle})
          </p>
          <h1 className="text-[clamp(1.85rem,3.4vw,2.4rem)] font-semibold leading-[1.15] text-ink">
            {SITE_CONFIG.brand}
          </h1>
          <div className="space-y-3 text-[15px] text-ink-secondary leading-[1.68] max-w-[65ch]">
            <p>
              I&apos;m an independent developer balancing college with building software. MIB Works
              is my central home for the projects, applications and tools I develop.
            </p>
            <p>
              This website isn&apos;t intended to be a flashy corporate presence. My time is better
              spent building, improving and maintaining actual software.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <LinkButton to="/projects" variant="secondary">
              Browse projects
            </LinkButton>
            <a
              href={SITE_CONFIG.developer.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-2 text-[13px] font-medium text-ink-secondary hover:text-ink underline underline-offset-4 whitespace-nowrap min-h-[38px]"
            >
              GitHub ({SITE_CONFIG.developer.githubHandle})
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* All product families */}
        <section aria-labelledby="projects-heading" className="space-y-2">
          <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-border">
            <h2 id="projects-heading" className="text-[13px] font-semibold text-ink">
              Projects
            </h2>
            <span className="text-[12px] text-ink-muted tabular-nums">
              {PRODUCT_FAMILIES.length} products
            </span>
          </div>

          <div className="divide-y divide-border border-b border-border">
            {PRODUCT_FAMILIES.map((product) => {
              const repoCount = product.developers?.repositories.length ?? 0;
              return (
                <article
                  key={product.slug}
                  className="py-5 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
                >
                  <div className="space-y-1 max-w-lg">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <Link
                        to={`/projects/${product.slug}`}
                        className="text-[17px] font-semibold text-ink hover:text-accent transition-colors no-underline"
                      >
                        {product.name}
                      </Link>
                      <span className="text-[12px] text-ink-muted">{product.status}</span>
                      {repoCount > 1 ? (
                        <>
                          <span className="text-[12px] text-ink-muted" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[12px] text-ink-muted tabular-nums">
                            {repoCount} repos
                          </span>
                        </>
                      ) : null}
                    </div>
                    <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                      {product.shortSummary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0 sm:pt-0.5 text-[13px]">
                    <Link
                      to={`/projects/${product.slug}`}
                      className="font-medium text-accent hover:text-accent-hover underline underline-offset-4 whitespace-nowrap min-h-[36px] inline-flex items-center"
                    >
                      Open
                    </Link>
                    {product.slug === 'newbaru' ? (
                      <Link
                        to="/newbaru"
                        className="text-ink-secondary hover:text-ink underline underline-offset-4 whitespace-nowrap min-h-[36px] inline-flex items-center"
                      >
                        App
                      </Link>
                    ) : null}
                    {product.slug === 'tvmate-op' ? (
                      <Link
                        to="/tvmate"
                        className="text-ink-secondary hover:text-ink underline underline-offset-4 whitespace-nowrap min-h-[36px] inline-flex items-center"
                      >
                        Portal
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Contact & profile links */}
        <section id="contact" aria-labelledby="contact-heading" className="space-y-3 scroll-mt-20">
          <h2 id="contact-heading" className="text-[13px] font-semibold text-ink">
            Contact
          </h2>
          <p className="text-[14px] text-ink-secondary leading-[1.68] max-w-[64ch]">
            Please contact me for matters related to my projects, technical support or relevant
            software collaboration. I balance this work alongside college, so replies can take
            longer during exams and deadlines.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[13px]">
            <a
              href={SITE_CONFIG.developer.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent font-medium underline underline-offset-4"
            >
              github.com/{SITE_CONFIG.developer.githubHandle}
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
            <a
              href={SITE_CONFIG.developer.existingWebsiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink underline underline-offset-4"
            >
              mrmib.web.app
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
            <Link
              to="/about"
              className="text-ink-secondary hover:text-ink underline underline-offset-4"
            >
              About MrMIB
            </Link>
          </div>
          <p className="text-[12px] text-ink-muted">
            Direct email and a Turnstile-protected contact form will be linked here once the domain
            and backend Worker routes are configured.
          </p>
        </section>
        </div>
      </div>
    </PublicLayout>
  );
}
