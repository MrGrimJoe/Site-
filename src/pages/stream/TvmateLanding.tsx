import { PublicLayout } from '../../components/ShellLayout';
import { LinkButton } from '../../components/UI';
import { Link } from '../../lib/router';

export function TvmateLandingPage() {
  return (
    <PublicLayout brandLabel="TVMate OP Portal" brandTo="/tvmate">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-3xl space-y-10">
        <div className="space-y-4">
          <p className="text-[12px] font-mono text-ink-muted">/tvmate</p>
          <h1 className="text-[clamp(1.85rem,3.4vw,2.45rem)] font-semibold leading-[1.15] text-ink">
            TVMate OP Provider Portal
          </h1>
          <p className="text-[15px] text-ink-secondary leading-[1.68] max-w-[64ch]">
            A private management portal for authorized IPTV providers to apply for access, issue
            single-use customer activation tokens, and review provider-scoped account references.
          </p>
          <p className="text-[13.5px] text-ink-muted max-w-[62ch]">
            This portal is separate from the ordinary user&apos;s TVMate OP media player. Looking
            for the player itself?{' '}
            <a href="/play/" className="text-accent underline underline-offset-4">
              Open the TVMate OP web app
            </a>{' '}
            or read the{' '}
            <Link to="/projects/tvmate-op" className="text-accent underline underline-offset-4">
              product page
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LinkButton to="/tvmate/login" variant="primary">
            Provider sign in
          </LinkButton>
          <LinkButton to="/tvmate/register" variant="secondary">
            Apply as a provider
          </LinkButton>
          <LinkButton to="/tvmate/dashboard" variant="ghost">
            Inspect dashboard shell
          </LinkButton>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-3 border-t border-b border-border divide-y sm:divide-y-0 sm:divide-x divide-border text-[13.5px]">
          <div className="py-5 sm:pr-6 space-y-1.5">
            <h2 className="font-semibold text-ink">Manual approval</h2>
            <p className="text-ink-secondary leading-relaxed">
              Submitted provider applications stay pending until business, certification, and
              payment references are reviewed.
            </p>
          </div>
          <div className="py-5 sm:px-6 space-y-1.5">
            <h2 className="font-semibold text-ink">Single-use tokens</h2>
            <p className="text-ink-secondary leading-relaxed">
              Activation codes are validated and redeemed atomically server-side with expiry,
              revocation, and audit records.
            </p>
          </div>
          <div className="py-5 sm:pl-6 space-y-1.5">
            <h2 className="font-semibold text-ink">Tenant separation</h2>
            <p className="text-ink-secondary leading-relaxed">
              Providers see only their own tokens and customer references. Master credentials are
              never exposed to the client.
            </p>
          </div>
        </section>
        </div>
      </div>
    </PublicLayout>
  );
}
