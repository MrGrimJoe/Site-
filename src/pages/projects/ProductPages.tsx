import { useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, ImageIcon } from 'lucide-react';
import { PublicLayout } from '../../components/ShellLayout';
import { FilterTabs, LinkButton, Notice } from '../../components/UI';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_FAMILIES,
  type ProductCategory,
  type ProductFamily,
  type ProductRepository,
} from '../../data/products';
import { Link } from '../../lib/router';
import { isValidHttpUrl } from '../../lib/validation';

type DirectoryFilter = 'All' | 'Featured' | ProductCategory;

function safeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  return isValidHttpUrl(url, true) ? url : null;
}

export function ProjectsDirectoryPage() {
  const [filter, setFilter] = useState<DirectoryFilter>('All');

  const visibleProducts = PRODUCT_FAMILIES.filter((product) => {
    if (filter === 'All') return true;
    if (filter === 'Featured') return Boolean(product.featured);
    return product.category === filter;
  });

  const filterOptions: Array<{ value: DirectoryFilter; label: string }> = [
    { value: 'All', label: 'All' },
    { value: 'Featured', label: 'Featured' },
    ...PRODUCT_CATEGORIES.map((category) => ({ value: category, label: category })),
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-4xl space-y-10">
        <section className="space-y-3 max-w-2xl">
          <p className="text-[13px] font-mono text-ink-muted">/projects</p>
          <h1 className="text-[clamp(1.85rem,3.4vw,2.4rem)] font-semibold leading-[1.15] text-ink">
            Product families
          </h1>
          <p className="text-[15px] text-ink-secondary leading-[1.68]">
            Projects are grouped by product family instead of listing every repository as a
            separate card. Multi-platform clients, testing editions, and companion integrations
            appear inside their parent product&apos;s developer page.
          </p>
        </section>

        <FilterTabs<DirectoryFilter>
          ariaLabel="Filter products by category"
          value={filter}
          onChange={setFilter}
          options={filterOptions}
        />

        <div className="divide-y divide-border border-b border-border">
          {visibleProducts.map((product) => {
            const repoCount = product.developers?.repositories.length ?? 0;
            return (
              <article
                key={product.slug}
                className="py-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
              >
                <div className="space-y-1.5 max-w-xl">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <Link
                      to={`/projects/${product.slug}`}
                      className="text-[18px] font-semibold text-ink hover:text-accent transition-colors no-underline"
                    >
                      {product.name}
                    </Link>
                    <span className="text-[12px] text-ink-muted">{product.category}</span>
                    <span className="text-[12px] text-ink-muted" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[12px] text-ink-muted">{product.status}</span>
                    {repoCount > 1 ? (
                      <>
                        <span className="text-[12px] text-ink-muted" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[12px] text-ink-muted tabular-nums">
                          {repoCount} repositories grouped
                        </span>
                      </>
                    ) : null}
                  </div>
                  <p className="text-[14px] text-ink-secondary leading-relaxed">
                    {product.shortSummary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0 sm:pt-1 text-[13px]">
                  <Link
                    to={`/projects/${product.slug}`}
                    className="font-medium text-accent hover:text-accent-hover underline underline-offset-4 whitespace-nowrap min-h-[36px] inline-flex items-center"
                  >
                    Overview
                  </Link>
                  {product.hasUsersPage ? (
                    <Link
                      to={`/projects/${product.slug}/users`}
                      className="text-ink-secondary hover:text-ink underline underline-offset-4 whitespace-nowrap min-h-[36px] inline-flex items-center"
                    >
                      Users
                    </Link>
                  ) : null}
                  {product.hasDevelopersPage ? (
                    <Link
                      to={`/projects/${product.slug}/developers`}
                      className="text-ink-secondary hover:text-ink underline underline-offset-4 whitespace-nowrap min-h-[36px] inline-flex items-center"
                    >
                      Developers
                    </Link>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>

        <p className="text-[12.5px] text-ink-muted leading-relaxed">
          Note: Media &amp; Video Tools lists Blaze and BlazEng separately because they are distinct
          products. Repository URLs, release links, and screenshots will be populated in{' '}
          <span className="font-mono">src/data/products.ts</span> once supplied.
        </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ProductOverviewPage({ product }: { product: ProductFamily }) {
  const repoCount = product.developers?.repositories.length ?? 0;

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-3xl space-y-10">
        <div className="space-y-4">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink no-underline"
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            All projects
          </Link>

          <div className="space-y-2">
            <p className="text-[12px] text-ink-muted">
              {product.familyLabel}
              <span aria-hidden="true"> · </span>
              {product.status}
              {repoCount > 0 ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">
                    {repoCount} {repoCount === 1 ? 'repository' : 'repositories'}
                  </span>
                </>
              ) : null}
            </p>
            <h1 className="text-[clamp(1.9rem,3.6vw,2.5rem)] font-semibold leading-[1.14] text-ink">
              {product.name}
            </h1>
            <p className="text-[15px] text-ink-secondary leading-[1.68] max-w-[65ch]">
              {product.shortSummary}
            </p>
          </div>

          {product.primaryAppLinks && product.primaryAppLinks.length > 0 ? (
            <div className="flex flex-wrap gap-3 pt-1">
              {product.primaryAppLinks.map((action) => (
                <LinkButton
                  key={action.to}
                  to={action.to}
                  variant={action.variant ?? 'primary'}
                >
                  {action.label}
                </LinkButton>
              ))}
            </div>
          ) : null}
        </div>

        {product.notice ? (
          <Notice title="Important note" tone="warn">
            <p>{product.notice}</p>
          </Notice>
        ) : null}

        <section className="space-y-3.5 text-[15px] text-ink-secondary leading-[1.7] max-w-[65ch]">
          {product.overview.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </section>

        {product.attribution ? (
          <div className="border-t border-b border-border py-4 text-[13.5px] text-ink-secondary leading-relaxed">
            <span className="font-semibold text-ink">Attribution: </span>
            {product.attribution}
          </div>
        ) : null}

        {/* User / Developer split entry paths */}
        {product.hasUsersPage || product.hasDevelopersPage ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 border-t border-b border-border divide-y sm:divide-y-0 sm:divide-x divide-border">
            {product.hasUsersPage ? (
              <div className="py-6 sm:pr-7 space-y-2.5">
                <h2 className="text-[15px] font-semibold text-ink">For users</h2>
                <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                  Capabilities, compatibility, installation instructions, known limitations, and
                  download status.
                </p>
                <Link
                  to={`/projects/${product.slug}/users`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:text-accent-hover underline underline-offset-4"
                >
                  Open user guide
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            ) : null}

            {product.hasDevelopersPage ? (
              <div
                className={`py-6 space-y-2.5 ${product.hasUsersPage ? 'sm:pl-7' : 'sm:col-span-2'}`}
              >
                <h2 className="text-[15px] font-semibold text-ink">For developers</h2>
                <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                  Architecture overview, development status, related repositories, and setup
                  notes.
                </p>
                <Link
                  to={`/projects/${product.slug}/developers`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:text-accent-hover underline underline-offset-4"
                >
                  Open developer resources
                  <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </section>
        ) : product.developers?.repositories.length ? (
          <section className="space-y-4 border-t border-border pt-6">
            <h2 className="text-[15px] font-semibold text-ink">Repository</h2>
            <RepositoryList repos={product.developers.repositories} />
          </section>
        ) : null}

        {/* Screenshot slot placeholder (replaceable via config) */}
        {product.screenshots && product.screenshots.length > 0 ? (
          <section className="space-y-4">
            <h2 className="text-[13px] font-semibold text-ink">Media</h2>
            <div className="space-y-4">
              {product.screenshots.map((shot) => {
                const validImg = safeExternalUrl(shot.imageUrl);
                return (
                  <figure key={shot.id} className="space-y-2">
                    {validImg ? (
                      <img
                        src={validImg}
                        alt={shot.alt}
                        referrerPolicy="no-referrer"
                        className="w-full rounded-sm border border-border bg-surface object-cover"
                      />
                    ) : (
                      <div className="border border-dashed border-border-strong bg-surface-subtle/60 rounded-sm px-6 py-10 flex flex-col items-center justify-center gap-2 text-center">
                        <ImageIcon
                          size={20}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="text-ink-muted"
                        />
                        <p className="text-[13px] text-ink-secondary">{shot.caption}</p>
                        <p className="text-[12px] text-ink-muted">
                          Screenshot asset can be added later in{' '}
                          <span className="font-mono">src/data/products.ts</span>.
                        </p>
                      </div>
                    )}
                    {validImg ? (
                      <figcaption className="text-[12px] text-ink-muted">{shot.caption}</figcaption>
                    ) : null}
                  </figure>
                );
              })}
            </div>
          </section>
        ) : null}
        </div>
      </div>
    </PublicLayout>
  );
}

export function ProductUsersPage({ product }: { product: ProductFamily }) {
  const users = product.users;
  if (!users) {
    return <ProductOverviewPage product={product} />;
  }

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-3xl space-y-10">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
            <Link to="/projects" className="hover:text-ink no-underline">
              Projects
            </Link>
            <span aria-hidden="true">/</span>
            <Link to={`/projects/${product.slug}`} className="hover:text-ink no-underline">
              {product.name}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-ink font-medium">For users</span>
          </div>

          <h1 className="text-[clamp(1.8rem,3.2vw,2.35rem)] font-semibold leading-[1.15] text-ink">
            {product.name} — User guide
          </h1>
          <p className="text-[15px] text-ink-secondary leading-[1.68] max-w-[65ch]">
            {users.problemSolved}
          </p>

          {users.downloadRoute ? (
            <div className="pt-2">
              <LinkButton to={users.downloadRoute} variant="primary">
                Try {product.name}
              </LinkButton>
            </div>
          ) : null}
        </div>

        {product.notice ? (
          <Notice title="Usage note" tone="warn">
            <p>{product.notice}</p>
          </Notice>
        ) : null}

        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-ink">Capabilities</h2>
          <ul className="space-y-2 text-[14.5px] text-ink-secondary list-disc pl-5 leading-relaxed">
            {users.capabilities.map((cap) => (
              <li key={cap}>{cap}</li>
            ))}
          </ul>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-border pt-6 text-[14px]">
          <div className="space-y-1.5">
            <h2 className="text-[14px] font-semibold text-ink">System compatibility</h2>
            <p className="text-ink-secondary leading-relaxed">{users.compatibility}</p>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[14px] font-semibold text-ink">Installation and downloads</h2>
            <p className="text-ink-secondary leading-relaxed">{users.installation}</p>
          </div>
        </section>

        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-ink">Known limitations</h2>
          <ul className="space-y-2 text-[14px] text-ink-secondary list-disc pl-5 leading-relaxed">
            {users.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="border-t border-border pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-[13.5px]">
          <p className="text-ink-muted max-w-lg">{users.supportNote}</p>
          {product.hasDevelopersPage ? (
            <Link
              to={`/projects/${product.slug}/developers`}
              className="text-accent font-medium underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Developer resources
            </Link>
          ) : null}
        </section>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ProductDevelopersPage({ product }: { product: ProductFamily }) {
  const devs = product.developers;
  const [platformTab, setPlatformTab] = useState<'All' | 'Windows' | 'Android'>(
    product.platformTabs ? product.platformTabs[0] : 'All',
  );

  if (!devs) {
    return <ProductOverviewPage product={product} />;
  }

  const displayedRepos =
    product.platformTabs && platformTab !== 'All'
      ? devs.repositories.filter((r) => r.platform === platformTab)
      : devs.repositories;

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-3xl space-y-10">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
            <Link to="/projects" className="hover:text-ink no-underline">
              Projects
            </Link>
            <span aria-hidden="true">/</span>
            <Link to={`/projects/${product.slug}`} className="hover:text-ink no-underline">
              {product.name}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-ink font-medium">For developers</span>
          </div>

          <h1 className="text-[clamp(1.8rem,3.2vw,2.35rem)] font-semibold leading-[1.15] text-ink">
            {product.name} — Developer resources
          </h1>
          <p className="text-[13px] text-ink-muted">{devs.developmentStatus}</p>
        </div>

        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-ink">Architecture overview</h2>
          <div className="space-y-2.5 text-[14.5px] text-ink-secondary leading-[1.68]">
            {devs.architectureSummary.map((line, idx) => (
              <p key={idx}>{line}</p>
            ))}
          </div>
          {devs.stackNotes.length > 0 ? (
            <ul className="space-y-1 text-[13px] font-mono text-ink pt-2">
              {devs.stackNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
        </section>

        {/* Related repositories */}
        <section className="space-y-4 border-t border-border pt-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink">Related repositories</h2>
            <p className="text-[13px] text-ink-muted">
              All repositories belonging to the {product.name} product family. URLs remain
              unlinked until real repository destinations are supplied.
            </p>
          </div>

          {product.platformTabs ? (
            <FilterTabs<'Windows' | 'Android' | 'All'>
              ariaLabel="Select platform implementation"
              value={platformTab}
              onChange={setPlatformTab}
              options={[
                ...product.platformTabs.map((p) => ({ value: p, label: p })),
                { value: 'All', label: 'All platforms' },
              ]}
            />
          ) : null}

          <RepositoryList repos={displayedRepos} />
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-border pt-6 text-[13.5px]">
          <div className="space-y-1.5">
            <h2 className="text-[14px] font-semibold text-ink">Technical setup</h2>
            <p className="text-ink-secondary leading-relaxed">{devs.setupNotes}</p>
          </div>
          {devs.contributionNotes ? (
            <div className="space-y-1.5">
              <h2 className="text-[14px] font-semibold text-ink">Contribution notes</h2>
              <p className="text-ink-secondary leading-relaxed">{devs.contributionNotes}</p>
            </div>
          ) : null}
        </section>

        {product.hasUsersPage ? (
          <div className="border-t border-border pt-5 text-[13px]">
            <Link
              to={`/projects/${product.slug}/users`}
              className="text-accent font-medium underline underline-offset-4"
            >
              View user-facing page
            </Link>
          </div>
        ) : null}
        </div>
      </div>
    </PublicLayout>
  );
}

function RepositoryList({ repos }: { repos: ProductRepository[] }) {
  return (
    <div className="divide-y divide-border border-t border-b border-border">
      {repos.map((repo) => {
        const repoUrl = safeExternalUrl(repo.repoUrl);
        const docsUrl = safeExternalUrl(repo.docsUrl);
        const releasesUrl = safeExternalUrl(repo.releasesUrl);

        return (
          <div key={repo.name} className="py-5 space-y-2">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="text-[15px] font-mono font-semibold text-ink">{repo.name}</h3>
              <span className="text-[12px] text-ink-muted">{repo.role}</span>
              {repo.language ? (
                <>
                  <span className="text-[12px] text-ink-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[12px] text-ink-muted">{repo.language}</span>
                </>
              ) : null}
              {repo.platform ? (
                <>
                  <span className="text-[12px] text-ink-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[12px] text-ink-muted">{repo.platform}</span>
                </>
              ) : null}
            </div>
            <p className="text-[13.5px] text-ink-secondary leading-relaxed">{repo.description}</p>
            <p className="text-[12px] text-ink-muted">{repo.relationship}</p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[12.5px]">
              {repoUrl ? (
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-accent font-medium underline underline-offset-4"
                >
                  Repository
                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                </a>
              ) : (
                <span className="text-ink-muted">Repository URL: pending</span>
              )}
              {docsUrl ? (
                <a
                  href={docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink underline underline-offset-4"
                >
                  Documentation
                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                </a>
              ) : (
                <span className="text-ink-muted">Docs: pending</span>
              )}
              {releasesUrl ? (
                <a
                  href={releasesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink underline underline-offset-4"
                >
                  Releases
                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                </a>
              ) : (
                <span className="text-ink-muted">Releases: pending</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
