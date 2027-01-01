import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PublicLayout } from '../../components/ShellLayout';
import { Button, DataTableFrame, LinkButton, Notice, SectionHeader, TextInput } from '../../components/UI';
import { api } from '../../lib/newbaruApi';
import { Link } from '../../lib/router';

interface Hit { name: string; description: string; type: string; latestVersion: string }
interface Release { name: string; version: string; type: string; status: string; yanked: number; deprecated: string | null }
interface Me { user: { handle: string }; releases: Release[] }

const packageLink = (name: string) => (
  <Link to={`/newbaru/package?name=${encodeURIComponent(name)}`} className="text-accent underline underline-offset-4">{name}</Link>
);

export function NewbaruDashboard() {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback((q: string) => {
    api<Hit[]>(`search?q=${encodeURIComponent(q)}`).then(setHits).catch((e: Error) => setError(e.message));
  }, []);
  const loadMine = useCallback(() => {
    api<Me>('me').then(setMe).catch(() => setMe(null));
  }, []);
  useEffect(() => { search(''); loadMine(); }, [search, loadMine]);

  const change = (r: Release, body: object) => {
    api(`packages/${r.name}/${r.version}`, { method: 'PATCH', body }).then(() => { loadMine(); search(query); }).catch((e: Error) => setError(e.message));
  };
  const logout = () => api('auth/logout', { method: 'POST' }).then(() => setMe(null)).catch((e: Error) => setError(e.message));

  return (
    <PublicLayout brandLabel="Newbaru" brandTo="/newbaru">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10 space-y-8">
        {error ? <Notice title="Error" tone="error"><p>{error}</p></Notice> : null}

        <section className="space-y-4">
          <SectionHeader title="Packages" description="Install any of these with: nbaru install <name>" />
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); search(query); }} className="flex gap-2">
            <TextInput aria-label="Search packages" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or description" />
            <Button type="submit" variant="primary">Search</Button>
          </form>
          <DataTableFrame
            columns={[{ key: 'name', label: 'Name' }, { key: 'version', label: 'Latest' }, { key: 'type', label: 'Type' }, { key: 'about', label: 'Description' }]}
            rows={hits.map((h) => ({ key: h.name, cells: { name: packageLink(h.name), version: h.latestVersion, type: h.type, about: h.description } }))}
            emptyTitle="Nothing found"
            emptyDescription="Publish the first one with nbaru publish."
          />
        </section>

        <section className="space-y-4">
          <SectionHeader
            title={me ? `Your releases (${me.user.handle})` : 'Your releases'}
            description="Publish from a project folder with nbaru publish. Yanking hides a version from new installs; lockfiles that already use it keep working."
            action={me ? <Button variant="secondary" size="sm" onClick={logout}>Log out</Button> : <LinkButton to="/newbaru/login" size="sm">Log in</LinkButton>}
          />
          {me ? (
            <DataTableFrame
              columns={[{ key: 'name', label: 'Package' }, { key: 'version', label: 'Version' }, { key: 'state', label: 'State' }, { key: 'act', label: '', align: 'right' }]}
              rows={me.releases.map((r) => ({
                key: `${r.name}@${r.version}`,
                cells: {
                  name: packageLink(r.name),
                  version: r.version,
                  state: r.status !== 'live' ? r.status : r.yanked ? 'yanked' : r.deprecated ? 'deprecated' : 'live',
                  act: (
                    <span className="inline-flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => change(r, { yanked: !r.yanked })}>{r.yanked ? 'Restore' : 'Yank'}</Button>
                      <Button variant="ghost" size="sm" onClick={() => change(r, { deprecated: r.deprecated ? '' : 'This version is no longer recommended.' })}>
                        {r.deprecated ? 'Undeprecate' : 'Deprecate'}
                      </Button>
                    </span>
                  ),
                },
              }))}
              emptyTitle="No releases yet"
              emptyDescription="Run nbaru login, then nbaru publish."
            />
          ) : null}
        </section>
      </div>
    </PublicLayout>
  );
}
