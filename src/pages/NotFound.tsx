import { PublicLayout } from '../components/ShellLayout';
import { LinkButton } from '../components/UI';

export function NotFoundPage({ attemptedPath }: { attemptedPath: string }) {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-20">
        <div className="max-w-2xl space-y-5">
        <p className="text-[13px] font-mono text-ink-muted">404 · Route not found</p>
        <h1 className="text-2xl font-semibold text-ink">No page exists at this address.</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          The path <span className="font-mono text-ink">{attemptedPath}</span> does not match a
          route in this application shell.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <LinkButton to="/" variant="primary">
            Return to MIB Works
          </LinkButton>
          <LinkButton to="/projects" variant="secondary">
            Projects
          </LinkButton>
          <LinkButton to="/newbaru" variant="secondary">
            Newbaru
          </LinkButton>
          <LinkButton to="/tvmate" variant="secondary">
            TVMate OP Portal
          </LinkButton>
        </div>
        </div>
      </div>
    </PublicLayout>
  );
}
