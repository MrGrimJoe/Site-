import { useEffect, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useRouter } from '../lib/router';

import { SITE_CONFIG } from '../data/site-config';

interface PublicLayoutProps {
  brandLabel?: string;
  brandTo?: string;
  children: ReactNode;
}

/** `href` items leave the site's router and load a separate page (the TVmate OP web app is its own app at /play/). */
const MAIN_NAV: { label: string; to: string; href?: string }[] = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'Newbaru', to: '/newbaru' },
  { label: 'TVMate OP', to: '/tvmate', href: '/play/' },
  { label: 'About', to: '/about' },
];

export function PublicLayout({
  brandLabel = 'MIB Works',
  brandTo = '/',
  children,
}: PublicLayoutProps) {
  const { pathname } = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const isActive = (to: string) => {
    if (to === '/') return pathname === '/';
    if (to === '/tvmate') return pathname.startsWith('/tvmate') || pathname.startsWith('/stream');
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-canvas">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-8">
          <Link
            to={brandTo}
            className="text-[15px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 no-underline"
          >
            {brandLabel}
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-[13px] font-medium"
          >
            {MAIN_NAV.map((item) => {
              const active = isActive(item.to);
              const Anchor = item.href ? 'a' : Link;
              const target = item.href ? { href: item.href } : { to: item.to };
              return (
                <Anchor
                  key={item.to}
                  {...(target as { to: string })}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 no-underline transition-colors duration-150 ${
                    active
                      ? 'text-ink underline underline-offset-8 decoration-accent decoration-2'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </Anchor>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/#contact"
              className="hidden md:inline-flex items-center px-3 py-1.5 text-[13px] font-medium text-ink border border-border-strong rounded-sm bg-surface hover:bg-surface-subtle transition-colors duration-150 whitespace-nowrap shrink-0 no-underline"
            >
              Contact
            </Link>

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-sm border border-border text-ink hover:bg-surface-subtle cursor-pointer"
            >
              {menuOpen ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-border bg-surface px-5 py-3 space-y-1"
          >
            {MAIN_NAV.map((item) => {
              const active = isActive(item.to);
              const Anchor = item.href ? 'a' : Link;
              const target = item.href ? { href: item.href } : { to: item.to };
              return (
                <Anchor
                  key={item.to}
                  {...(target as { to: string })}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center min-h-[44px] text-sm no-underline ${
                    active ? 'font-semibold text-accent' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {item.label}
                </Anchor>
              );
            })}
            <Link
              to="/#contact"
              onClick={() => setMenuOpen(false)}
              className="flex items-center min-h-[44px] text-sm text-ink-secondary hover:text-ink border-t border-border mt-2 pt-1 no-underline"
            >
              Contact
            </Link>
          </nav>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-canvas">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[12px] text-ink-muted">
          <p>
            MIB Works · Independent software by {SITE_CONFIG.developer.name} (
            {SITE_CONFIG.developer.pronouns})
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link to="/projects" className="hover:text-ink no-underline">
              Projects
            </Link>
            <Link to="/about" className="hover:text-ink no-underline">
              About
            </Link>
            <Link to="/newbaru" className="hover:text-ink no-underline">
              Newbaru
            </Link>
            <Link to="/tvmate" className="hover:text-ink no-underline">
              TVMate Portal
            </Link>
            <Link to="/admin" className="hover:text-ink no-underline">
              Admin
            </Link>
            <a
              href={SITE_CONFIG.developer.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink no-underline"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export interface SidebarNavItem {
  id: string;
  label: string;
  to?: string;
  onSelect?: () => void;
  active: boolean;
}

interface WorkspaceLayoutProps {
  portalName: string;
  portalHome: string;
  breadcrumbCurrent: string;
  navItems: SidebarNavItem[];
  sidebarFooter?: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function WorkspaceLayout({
  portalName,
  portalHome,
  breadcrumbCurrent,
  navItems,
  sidebarFooter,
  headerAction,
  children,
}: WorkspaceLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const renderNav = (closeAfter?: boolean) => (
    <nav aria-label={`${portalName} navigation`} className="space-y-0.5">
      {navItems.map((item) => {
        const cls = `w-full flex items-center justify-between px-3 py-2 min-h-[44px] lg:min-h-[36px] text-[13px] rounded-sm text-left transition-colors duration-150 cursor-pointer no-underline ${
          item.active
            ? 'bg-accent-subtle text-accent font-semibold'
            : 'text-ink-secondary hover:text-ink hover:bg-surface-subtle font-medium'
        }`;

        if (item.to) {
          return (
            <Link
              key={item.id}
              to={item.to}
              onClick={() => {
                if (closeAfter) setDrawerOpen(false);
              }}
              className={cls}
            >
              <span className="truncate">{item.label}</span>
            </Link>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              item.onSelect?.();
              if (closeAfter) setDrawerOpen(false);
            }}
            className={cls}
          >
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-border bg-surface">
        <div className="h-14 px-5 flex items-center border-b border-border">
          <Link
            to={portalHome}
            className="text-[14px] font-semibold text-ink tracking-tight no-underline whitespace-nowrap"
          >
            {portalName}
          </Link>
        </div>

        <div className="flex-1 p-3 overflow-y-auto">{renderNav(false)}</div>

        <div className="p-4 border-t border-border text-[12px] text-ink-muted space-y-2">
          {sidebarFooter}
          <Link
            to="/"
            className="inline-block text-ink-secondary hover:text-ink underline underline-offset-4"
          >
            Return to MIB Works
          </Link>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            aria-label="Close sidebar overlay"
            className="fixed inset-0 bg-ink/30 cursor-pointer"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-surface border-r border-border flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-border">
              <Link
                to={portalHome}
                onClick={() => setDrawerOpen(false)}
                className="text-[14px] font-semibold text-ink no-underline"
              >
                {portalName}
              </Link>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex items-center justify-center w-11 h-11 rounded-sm text-ink-secondary hover:text-ink cursor-pointer"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <div className="flex-1 p-3 overflow-y-auto">{renderNav(true)}</div>
            <div className="p-4 border-t border-border text-[12px] text-ink-muted space-y-2">
              {sidebarFooter}
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="inline-block text-ink-secondary hover:text-ink underline underline-offset-4"
              >
                Return to MIB Works
              </Link>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 border-b border-border bg-canvas px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open workspace navigation"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-sm border border-border text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0 truncate">
              <Link to="/" className="text-ink-muted hover:text-ink no-underline whitespace-nowrap">
                MIB Works
              </Link>
              <span className="text-ink-muted" aria-hidden="true">
                /
              </span>
              <Link
                to={portalHome}
                className="text-ink-muted hover:text-ink no-underline whitespace-nowrap"
              >
                {portalName}
              </Link>
              <span className="text-ink-muted" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-ink truncate">{breadcrumbCurrent}</span>
            </div>
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl w-full">{children}</main>
      </div>
    </div>
  );
}
