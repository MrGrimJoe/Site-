import { useEffect, useState, type ReactNode } from 'react';
import { PublicLayout } from '../../components/ShellLayout';
import { Button, DataTableFrame, LinkButton, Notice, SectionHeader } from '../../components/UI';
import { api } from '../../lib/newbaruApi';
import { useRouter } from '../../lib/router';

const REPO = 'MrGrimJoe/Newbaru';

function Page({ children }: { children: ReactNode }) {
  return (
    <PublicLayout brandLabel="Newbaru" brandTo="/newbaru">
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 space-y-6">{children}</div>
    </PublicLayout>
  );
}

/** `nbaru login` lands here. The token only ever goes to a port on this computer. */
export function NewbaruCliPage() {
  const { navigate } = useRouter();
  const [error, setError] = useState<string | null>(null);
  const params = new URLSearchParams(window.location.search);
  const port = Number(params.get('redirect_port'));
  const state = params.get('state') ?? '';
  const valid = Number.isInteger(port) && port >= 1024 && port <= 65535 && /^[A-Za-z0-9-]{16,64}$/.test(state);

  const authorize = () => {
    api<{ token: string }>('auth/cli-token', { method: 'POST' })
      .then(({ token }) => window.location.assign(`http://127.0.0.1:${port}/callback?token=${token}&state=${state}`))
      .catch((e: Error & { status?: number }) => {
        if (e.status === 401) navigate(`/newbaru/login?next=${encodeURIComponent(`/newbaru/cli${window.location.search}`)}`);
        else setError(e.message);
      });
  };

  return (
    <Page>
      <SectionHeader title="Authorize the nbaru CLI" description="Only continue if you just ran nbaru login yourself. This lets that terminal publish as you." />
      {valid ? <Button variant="primary" onClick={authorize}>Authorize</Button> : <Notice title="Invalid link" tone="error"><p>Run nbaru login again.</p></Notice>}
      {error ? <Notice title="Error" tone="error"><p>{error}</p></Notice> : null}
    </Page>
  );
}

interface Info {
  manifest: { description: string };
  type: string;
  owner: string;
  latestVersion: string;
  readme: string;
  releases: Array<{ version: string; yanked: boolean; deprecated: string | null; publishedAt: string }>;
}

export function NewbaruPackagePage() {
  const name = new URLSearchParams(window.location.search).get('name') ?? '';
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Info>(`packages/${encodeURIComponent(name)}`).then(setInfo).catch((e: Error) => setError(e.message));
  }, [name]);

  const install = info?.type === 'collection' ? `nbaru library install ${name}` : `nbaru install ${name}`;
  return (
    <Page>
      <SectionHeader title={name} description={info ? `${info.type} by ${info.owner}. ${info.manifest.description ?? ''}` : undefined} />
      {error ? <Notice title="Error" tone="error"><p>{error}</p></Notice> : null}
      {info ? (
        <>
          <pre className="border border-border bg-surface rounded-sm p-3 text-[13px] font-mono overflow-x-auto">{install}</pre>
          <DataTableFrame
            columns={[{ key: 'v', label: 'Version' }, { key: 'd', label: 'Published' }, { key: 's', label: 'Notes' }]}
            rows={info.releases.map((r) => ({
              key: r.version,
              cells: {
                v: r.version === info.latestVersion ? `${r.version} (latest)` : r.version,
                d: r.publishedAt.slice(0, 10),
                s: r.yanked ? 'yanked' : r.deprecated ?? '',
              },
            }))}
            emptyTitle="No releases"
            emptyDescription=""
          />
          {info.readme ? <pre className="whitespace-pre-wrap text-[13px] text-ink-secondary">{info.readme}</pre> : null}
        </>
      ) : null}
      <LinkButton to="/newbaru/dashboard" variant="secondary" size="sm">All packages</LinkButton>
    </Page>
  );
}

interface GhRelease {
  tag_name: string;
  prerelease: boolean;
  published_at: string;
  assets: Array<{ name: string; browser_download_url: string }>;
}

/** Reads GitHub Releases directly, so a new tag shows up here with no site change. */
export function NewbaruDownloadPage() {
  const [releases, setReleases] = useState<GhRelease[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setReleases)
      .catch(() => setFailed(true));
  }, []);

  return (
    <Page>
      <SectionHeader title="Download Newbaru" description="Every published version, newest first." />
      {failed ? <Notice title="Could not load versions" tone="warn"><p>Get them from github.com/{REPO}/releases</p></Notice> : null}
      {releases?.length === 0 ? <Notice title="No releases yet"><p>Installers appear here after the first tagged release.</p></Notice> : null}
      {releases?.map((r) => (
        <section key={r.tag_name} className="border-t border-border pt-4 space-y-1">
          <h2 className="text-[15px] font-semibold text-ink">
            {r.tag_name} {r.prerelease ? '(beta)' : ''} <span className="font-normal text-ink-muted text-[12px]">{r.published_at.slice(0, 10)}</span>
          </h2>
          <ul className="text-[13px] space-y-1">
            {r.assets.map((a) => (
              <li key={a.name}><a className="text-accent underline underline-offset-4" href={a.browser_download_url}>{a.name}</a></li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
