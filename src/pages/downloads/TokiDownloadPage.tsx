import { ArrowLeft, Download, ExternalLink } from 'lucide-react';
import { PublicLayout } from '../../components/ShellLayout';
import { LinkButton, Notice } from '../../components/UI';
import { SITE_CONFIG } from '../../data/site-config';
import { Link } from '../../lib/router';
import { isValidHttpUrl } from '../../lib/validation';

export function TokiDownloadPage() {
  const toki = SITE_CONFIG.downloads.toki;
  const hasValidInstaller = Boolean(toki.installerUrl && isValidHttpUrl(toki.installerUrl, true));

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-2xl space-y-8">
        <div className="space-y-3">
          <Link
            to="/projects/toki"
            className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink no-underline"
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            TOKI overview
          </Link>
          <p className="text-[12px] font-mono text-ink-muted">/download/toki</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink">Try TOKI for Windows</h1>
          <p className="text-[15px] text-ink-secondary leading-relaxed">
            Local-first Windows desktop assistant for files, applications, system commands,
            conversions, scheduling, macros, and optional local AI.
          </p>
        </div>

        {hasValidInstaller && toki.installerUrl ? (
          <div className="border border-border bg-surface rounded-sm p-6 space-y-4">
            <div className="space-y-1">
              <p className="text-[13px] text-ink-muted">{toki.channelLabel}</p>
              <p className="text-base font-semibold text-ink">
                {toki.fileName ?? 'TOKI Windows installer'}
                {toki.versionLabel ? ` · ${toki.versionLabel}` : ''}
              </p>
              {toki.sha256 ? (
                <p className="text-[12px] font-mono text-ink-muted break-all">
                  SHA-256: {toki.sha256}
                </p>
              ) : null}
            </div>
            <a
              href={toki.installerUrl}
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-accent text-white text-sm font-medium rounded-sm hover:bg-accent-hover transition-colors no-underline"
            >
              <Download size={16} strokeWidth={1.75} aria-hidden="true" />
              Download Windows installer
            </a>
            {toki.releaseNotesUrl && isValidHttpUrl(toki.releaseNotesUrl, true) ? (
              <p className="text-[12.5px]">
                <a
                  href={toki.releaseNotesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-accent underline underline-offset-4"
                >
                  Release notes
                  <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </p>
            ) : null}
          </div>
        ) : (
          <Notice title="Public installer not configured yet" tone="warn">
            <p>
              The verified Windows installer URL has not been supplied yet. This page does not
              invent a download link or redirect everyday users to the testing source repository.
            </p>
            <p className="text-[12px] font-mono text-ink">
              Configure SITE_CONFIG.downloads.toki.installerUrl in src/data/site-config.ts
            </p>
          </Notice>
        )}

        <section className="border-t border-border pt-6 space-y-3 text-[14px] text-ink-secondary">
          <h2 className="text-[14px] font-semibold text-ink">Before installing</h2>
          <ul className="space-y-2 list-disc pl-5 leading-relaxed">
            <li>TOKI is currently in beta. Expect rough edges across different Windows setups.</li>
            <li>
              Built-in commands run locally on your machine; review permissions before enabling GUI
              automation, scheduling, or macro actions.
            </li>
            <li>
              Testing and consumer editions belong to the same TOKI product family—see the
              developer page if you specifically want the TOKI-BETA testing edition details.
            </li>
          </ul>
        </section>

        <div className="flex flex-wrap gap-3 pt-2">
          <LinkButton to="/projects/toki/users" variant="secondary">
            User guide &amp; capabilities
          </LinkButton>
          <LinkButton to="/projects/toki/developers" variant="ghost">
            Developer resources
          </LinkButton>
        </div>
        </div>
      </div>
    </PublicLayout>
  );
}
