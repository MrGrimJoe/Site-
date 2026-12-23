import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { WorkspaceLayout, type SidebarNavItem } from '../../components/ShellLayout';
import {
  Button,
  DataTableFrame,
  FieldWrapper,
  FilterTabs,
  LinkButton,
  Notice,
  SectionHeader,
  SelectInput,
  TextInput,
} from '../../components/UI';
import { ATOMIC_REDEMPTION_SQL } from '../../lib/api-contracts';
import {
  describeFailure,
  streamApi,
  type CreatedToken,
  type CustomerRow,
  type PackageInfo,
  type Summary,
  type TokenRow,
} from '../../lib/streamApi';
import { Link } from '../../lib/router';
import { isValidHttpUrl } from '../../lib/validation';

export type StreamSection = 'dashboard' | 'tokens' | 'customers' | 'settings';
type TokenFilter = 'all' | 'unused' | 'redeemed' | 'revoked' | 'expired';
type CustomerFilter = 'all' | 'provisioned' | 'pending' | 'inactive';

export function StreamPortal({ section }: { section: StreamSection }) {
  const navItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      to: '/tvmate/dashboard',
      active: section === 'dashboard',
    },
    {
      id: 'tokens',
      label: 'Tokens',
      to: '/tvmate/tokens',
      active: section === 'tokens',
    },
    {
      id: 'customers',
      label: 'Customers',
      to: '/tvmate/customers',
      active: section === 'customers',
    },
    {
      id: 'settings',
      label: 'Settings',
      to: '/tvmate/settings',
      active: section === 'settings',
    },
  ];

  const titles: Record<StreamSection, string> = {
    dashboard: 'Dashboard',
    tokens: 'Tokens',
    customers: 'Customers',
    settings: 'Settings',
  };

  return (
    <WorkspaceLayout
      portalName="TVMate OP"
      portalHome="/tvmate/dashboard"
      breadcrumbCurrent={titles[section]}
      navItems={navItems}
      headerAction={
        <LinkButton to="/tvmate/login" variant="secondary" size="sm">
          Sign in
        </LinkButton>
      }
      sidebarFooter={
        <p>Provider management portal only — separate from the TVMate OP media player.</p>
      }
    >
      <div className="space-y-8">
        {section === 'dashboard' ? <StreamDashboardView /> : null}
        {section === 'tokens' ? <StreamTokensView /> : null}
        {section === 'customers' ? <StreamCustomersView /> : null}
        {section === 'settings' ? <StreamSettingsView /> : null}
      </div>
    </WorkspaceLayout>
  );
}

function useLoad<T>(fn: () => Promise<{ ok: true; data: T } | { ok: false; status: number; code: string }>, deps: unknown[] = []) {
  const [state, setState] = useState<{ loading: boolean; data: T | null; error: string | null }>({ loading: true, data: null, error: null });
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    void fn().then((r) =>
      setState(r.ok ? { loading: false, data: r.data, error: null } : { loading: false, data: null, error: describeFailure(r as never) }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
}

function StreamDashboardView() {
  const { data, error, loading } = useLoad<Summary>(() => streamApi.summary());
  const num = (n?: number) => (loading ? '…' : error || n === undefined ? '—' : String(n));
  return (
    <div className="space-y-10">
      {error ? (
        <Notice title="Not signed in" tone="warn">
          <p>{error}</p>
        </Notice>
      ) : null}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-border">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-ink">Provider dashboard</h1>
          <p className="text-sm text-ink-secondary">
            Account status, single-use activation tokens, redemptions, and customer references.
          </p>
        </div>
        <LinkButton to="/tvmate/tokens" variant="primary" size="sm">
          Open token manager
        </LinkButton>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-border">
        {[
          { label: 'Account status', value: loading ? '…' : data?.provider.approvalStatus ?? 'Signed out', detail: data?.provider.name ?? 'Sign in to load' },
          { label: 'Unused tokens', value: num(data?.tokens.unused), detail: 'Active and not expired' },
          { label: 'Redeemed tokens', value: num(data?.tokens.redeemed), detail: 'Single-use, consumed' },
          { label: 'Revoked / expired', value: num(data ? data.tokens.revoked + data.tokens.expired : undefined), detail: 'Cannot be reactivated' },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            className={`py-5 space-y-1 ${idx % 2 === 1 ? 'pl-5 border-l border-border' : 'pr-5'} ${
              idx >= 2 ? 'border-t lg:border-t-0 border-border lg:pl-6 lg:border-l' : ''
            } ${idx === 0 ? 'lg:pl-0' : ''}`}
          >
            <p className="text-[12px] text-ink-muted">{stat.label}</p>
            <p className="text-xl font-semibold text-ink tabular-nums capitalize">{stat.value}</p>
            <p className="text-[12px] text-ink-muted">{stat.detail}</p>
          </div>
        ))}
      </section>

      {/* Portal sections overview */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border-t border-border pt-4 space-y-2">
          <h2 className="text-[14px] font-semibold text-ink">Token generation</h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            Issue unique single-use activation tokens with expiry windows and revoke unused tokens
            with a full audit trail.
          </p>
          <Link
            to="/tvmate/tokens"
            className="inline-block text-[13px] font-medium text-accent underline underline-offset-4 pt-1"
          >
            Manage tokens
          </Link>
        </div>

        <div className="border-t border-border pt-4 space-y-2">
          <h2 className="text-[14px] font-semibold text-ink">Customer accounts</h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            Review only your own provisioned customer references, redemption timestamps, and
            subscription periods.
          </p>
          <Link
            to="/tvmate/customers"
            className="inline-block text-[13px] font-medium text-accent underline underline-offset-4 pt-1"
          >
            View customers
          </Link>
        </div>

        <div className="border-t border-border pt-4 space-y-2">
          <h2 className="text-[14px] font-semibold text-ink">Provider configuration</h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            Maintain business details and configure authorized server-side API integration endpoints.
          </p>
          <Link
            to="/tvmate/settings"
            className="inline-block text-[13px] font-medium text-accent underline underline-offset-4 pt-1"
          >
            Open settings
          </Link>
        </div>
      </section>

      {/* Recent redemptions */}
      <section className="space-y-4">
        <SectionHeader
          title="Recent redemptions"
          description="Single-use token redemptions completed for your provider account."
        />
        <DataTableFrame
          columns={[
            { key: 'prefix', label: 'Token prefix' },
            { key: 'customer', label: 'Customer reference' },
            { key: 'redeemedAt', label: 'Redeemed at' },
            { key: 'result', label: 'Provisioning status', align: 'right' },
          ]}
          emptyTitle="No redemption history loaded"
          emptyDescription="Redemptions appear here as customers accept invitations. See the Customers tab for per-account provisioning status."
        />
      </section>
    </div>
  );
}

function formatDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

function StreamTokensView() {
  const [quantity, setQuantity] = useState('1');
  const [expiryDays, setExpiryDays] = useState('30');
  const [batchNote, setBatchNote] = useState('');
  const [customerRef, setCustomerRef] = useState('');
  const [packageId, setPackageId] = useState('');
  const [genError, setGenError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedToken[] | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const [filter, setFilter] = useState<TokenFilter>('all');
  const [search, setSearch] = useState('');

  const pk = useLoad<{ packages: PackageInfo[] }>(() => streamApi.packages());
  const list = useLoad<{ tokens: TokenRow[] }>(() => streamApi.tokens(filter), [filter]);

  const packages = pk.data?.packages ?? [];
  useEffect(() => {
    if (!packageId && packages.length > 0) setPackageId(packages[0].id);
  }, [packages, packageId]);
  const selected = packages.find((p) => p.id === packageId);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const days = Number(expiryDays);
    if (!packageId) return setGenError('Choose an entitlement package.');
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) return setGenError('Quantity must be a whole number between 1 and 100.');
    if (!Number.isInteger(days) || days < 1 || days > 365) return setGenError('Expiry must be between 1 and 365 days.');
    if (batchNote.trim().length < 2) return setGenError('Add a short batch label or note for audit traceability.');
    if (customerRef.trim() && qty !== 1) return setGenError('A customer reference can only be attached to a single token.');
    if (selected && qty > selected.remaining) return setGenError(`Only ${selected.remaining} activation${selected.remaining === 1 ? '' : 's'} remain for this package.`);

    setGenError(null);
    setBusy(true);
    const res = await streamApi.createTokens({
      packageId,
      quantity: qty,
      expiresInDays: days,
      batchLabel: batchNote.trim(),
      ...(customerRef.trim() ? { customerRef: customerRef.trim() } : {}),
    });
    setBusy(false);
    if (!res.ok) return setGenError(describeFailure(res));
    setCreated(res.data.tokens);
    setCustomerRef('');
    pk.reload();
    list.reload();
  };

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    } catch {
      setGenError('Copy failed. Select the link and copy it manually.');
    }
  };

  const revoke = async (id: string) => {
    setRowError(null);
    const res = await streamApi.revoke(id);
    if (!res.ok) setRowError(describeFailure(res));
    pk.reload();
    list.reload();
  };

  const rows = (list.data?.tokens ?? [])
    .filter((t) => {
      const q = search.trim().toLowerCase();
      return !q || t.prefix.toLowerCase().includes(q) || t.batchLabel.toLowerCase().includes(q) || (t.customerRef ?? '').toLowerCase().includes(q);
    })
    .map((t) => ({
      key: t.id,
      cells: {
        prefix: <span className="font-mono text-[12px]">{t.prefix}…</span>,
        batch: t.batchLabel,
        status: <span className="capitalize">{t.status === 'unused' ? 'Active' : t.status}{t.provisioning && t.status === 'redeemed' ? ` · ${t.provisioning}` : ''}</span>,
        created: formatDate(t.createdAt),
        expires: formatDate(t.expiresAt),
        redeemed: formatDate(t.redeemedAt),
        action:
          t.status === 'unused' ? (
            <Button size="sm" variant="secondary" onClick={() => void revoke(t.id)}>
              Revoke
            </Button>
          ) : (
            '—'
          ),
      },
    }));

  return (
    <div className="space-y-10">
      <SectionHeader
        title="Activation tokens"
        description="Generate unique single-use activation tokens, set expiry periods, search history, and revoke unused tokens."
      />

      {pk.error ? (
        <Notice title="Cannot load packages" tone="warn">
          <p>{pk.error}</p>
        </Notice>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleGenerate} noValidate className="xl:col-span-7 space-y-4">
          <h2 className="text-[14px] font-semibold text-ink">Generate invitations</h2>

          <FieldWrapper
            id="tok-pkg"
            label="Entitlement package"
            hint={selected ? `${selected.remaining} of ${selected.allocated} activations remaining` : 'Defined in your agreement with TVmate OP'}
            required
          >
            <SelectInput id="tok-pkg" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              {packages.length === 0 ? <option value="">No packages available</option> : null}
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldWrapper id="tok-qty" label="Quantity" hint="1 to 100 per batch" required>
              <TextInput id="tok-qty" type="number" min={1} max={100} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="tabular-nums" />
            </FieldWrapper>

            <FieldWrapper id="tok-expiry" label="Expiry window" required>
              <SelectInput id="tok-expiry" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)}>
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="180">180 days</option>
                <option value="365">365 days</option>
              </SelectInput>
            </FieldWrapper>
          </div>

          <FieldWrapper id="tok-note" label="Batch label" hint="Stored in the audit log alongside the generation request." required>
            <TextInput id="tok-note" value={batchNote} onChange={(e) => setBatchNote(e.target.value)} placeholder="e.g. December onboarding batch" />
          </FieldWrapper>

          <FieldWrapper id="tok-cust" label="Internal customer reference" hint="Optional. Single token only. Passed back to you with the redemption event.">
            <TextInput id="tok-cust" value={customerRef} onChange={(e) => setCustomerRef(e.target.value)} placeholder="e.g. your billing system customer id" maxLength={120} />
          </FieldWrapper>

          {genError ? (
            <p className="text-[12px] text-danger-ink" role="alert">
              {genError}
            </p>
          ) : null}

          <Button type="submit" variant="primary" disabled={busy || packages.length === 0}>
            {busy ? 'Generating…' : 'Generate tokens'}
          </Button>
        </form>

        <aside className="xl:col-span-5 space-y-3 border-t xl:border-t-0 xl:border-l border-border pt-6 xl:pt-0 xl:pl-7">
          <h2 className="text-[13px] font-semibold text-ink">Atomic single-use redemption guarantee</h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            Raw tokens are shown once at creation and stored only as keyed hashes. Redemption runs one
            conditional update inside a transaction, so simultaneous requests can never redeem the
            same token twice, and the database refuses to issue more tokens than your allocation.
          </p>
          <pre className="border border-border bg-surface rounded-sm p-3 text-[11.5px] font-mono text-ink leading-relaxed overflow-x-auto">{ATOMIC_REDEMPTION_SQL}</pre>
        </aside>
      </div>

      {created ? (
        <Notice title={`${created.length} invitation${created.length === 1 ? '' : 's'} created. Copy them now: they are not shown again.`} tone="warn">
          <ul className="mt-2 space-y-2">
            {created.map((t) => (
              <li key={t.id} className="flex flex-col sm:flex-row sm:items-center gap-2">
                <code className="flex-1 break-all text-[12px] font-mono text-ink">{t.url}</code>
                <Button size="sm" variant="secondary" onClick={() => void copy(t.url, t.id)}>
                  {copied === t.id ? 'Copied' : 'Copy link'}
                </Button>
              </li>
            ))}
          </ul>
          <div className="pt-2 flex gap-2">
            {created.length > 1 ? (
              <Button size="sm" variant="secondary" onClick={() => void copy(created.map((t) => t.url).join('\n'), 'all')}>
                {copied === 'all' ? 'Copied' : 'Copy all links'}
              </Button>
            ) : null}
            <Button size="sm" variant="secondary" onClick={() => setCreated(null)}>
              I have saved them
            </Button>
          </div>
        </Notice>
      ) : null}

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <FilterTabs<TokenFilter>
            ariaLabel="Filter tokens by status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unused', label: 'Unused' },
              { value: 'redeemed', label: 'Redeemed' },
              { value: 'revoked', label: 'Revoked' },
              { value: 'expired', label: 'Expired' },
            ]}
          />
          <div className="relative w-full sm:w-64">
            <Search size={15} strokeWidth={1.75} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
            <TextInput aria-label="Search token history" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search prefix, batch or reference" className="pl-9 text-[13px]" />
          </div>
        </div>

        {rowError ? (
          <p className="text-[12px] text-danger-ink" role="alert">
            {rowError}
          </p>
        ) : null}

        <DataTableFrame
          columns={[
            { key: 'prefix', label: 'Token prefix' },
            { key: 'batch', label: 'Batch label' },
            { key: 'status', label: 'Status' },
            { key: 'created', label: 'Created' },
            { key: 'expires', label: 'Expires' },
            { key: 'redeemed', label: 'Redeemed at' },
            { key: 'action', label: 'Action', align: 'right' },
          ]}
          rows={rows}
          emptyTitle={list.loading ? 'Loading tokens…' : list.error ? 'Tokens unavailable' : `No ${filter === 'all' ? '' : `${filter} `}tokens${search.trim() ? ` for "${search.trim()}"` : ''}`}
          emptyDescription={list.error ?? 'Generated tokens appear here with their live status.'}
        />
      </section>
    </div>
  );
}

function StreamCustomersView() {
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [search, setSearch] = useState('');
  const { data, error, loading } = useLoad<{ customers: CustomerRow[] }>(() => streamApi.customers());
  const rows = (data?.customers ?? [])
    .filter((c) => filter === 'all' || c.provisioningStatus === filter)
    .filter((c) => !search.trim() || c.accountRef.toLowerCase().includes(search.trim().toLowerCase()) || (c.customerRef ?? '').toLowerCase().includes(search.trim().toLowerCase()))
    .map((c) => ({
      key: c.connectionId,
      cells: {
        ref: <span className="font-mono text-[12px]">{c.accountRef}</span>,
        status: <span className="capitalize">{c.provisioningStatus}{c.status !== 'active' && c.status !== 'provisioning' ? ` (${c.status})` : ''}</span>,
        redeemed: formatDate(c.redeemedAt),
        subscription: c.subscriptionUntil ? `until ${formatDate(c.subscriptionUntil)}` : '—',
        notes: c.note ?? c.customerRef ?? '—',
      },
    }));

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Customer accounts"
        description="Displays only customer references belonging to the authenticated provider account. Master credentials and unrelated tenant data are never exposed to this client."
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <FilterTabs<CustomerFilter>
          ariaLabel="Filter customers by provisioning status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'provisioned', label: 'Provisioned' },
            { value: 'pending', label: 'Pending' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
        <div className="relative w-full sm:w-64">
          <Search
            size={15}
            strokeWidth={1.75}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <TextInput
            aria-label="Search customer references"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search account reference"
            className="pl-9 text-[13px]"
          />
        </div>
      </div>

      <DataTableFrame
        columns={[
          { key: 'ref', label: 'Account reference' },
          { key: 'status', label: 'Provisioning status' },
          { key: 'redeemed', label: 'Redemption date' },
          { key: 'subscription', label: 'Subscription period' },
          { key: 'notes', label: 'Integration note', align: 'right' },
        ]}
        rows={rows}
        emptyTitle={loading ? 'Loading customers…' : error ? 'Customers unavailable' : 'No customers yet'}
        emptyDescription={error ?? 'Customers appear here after they accept an invitation. Pending accounts are waiting for your provisioning callback.'}
      />

      <p className="text-[12.5px] text-ink-muted leading-relaxed max-w-2xl">
        Credential handling policy: provisioning calls execute strictly through authorized
        provider integrations on the server. Customer passwords and provider master credentials
        are never stored in browser state.
      </p>
    </div>
  );
}

function StreamSettingsView() {
  const [webhookUrl, setWebhookUrl] = useState('');
  const [supportContact, setSupportContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (webhookUrl.trim() && !isValidHttpUrl(webhookUrl, true)) {
      setError('Integration callback URL must use https://.');
      setNotice(null);
      return;
    }
    setError(null);
    setNotice(
      'Settings validated locally. Changes were not persisted because provider configuration routes are not connected to Cloudflare D1 yet.',
    );
  };

  return (
    <div className="space-y-8 max-w-2xl">
      <SectionHeader
        title="Provider settings"
        description="Manage provider profile metadata and authorized server-side API integration endpoints."
      />

      <form onSubmit={handleSave} noValidate className="space-y-6">
        <div className="space-y-4">
          <h2 className="text-[14px] font-semibold text-ink">Provider profile</h2>
          <div className="divide-y divide-border border-t border-b border-border text-[13.5px]">
            {[
              { label: 'Provider name', value: 'Not loaded (no session)' },
              { label: 'Approval state', value: 'Pending / offline' },
              { label: 'Country', value: '—' },
            ].map((row) => (
              <div key={row.label} className="py-3 flex items-center justify-between gap-4">
                <span className="text-ink-muted">{row.label}</span>
                <span className="text-ink font-medium">{row.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 border-t border-border pt-6">
          <h2 className="text-[14px] font-semibold text-ink">Authorized API integrations</h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            Master provider API keys and signing secrets remain in server-side Worker secrets and
            are never displayed or entered in client-side fields.
          </p>

          <FieldWrapper
            id="st-set-webhook"
            label="Provisioning webhook URL"
            hint="HTTPS endpoint on your infrastructure for signed server-to-server events."
            error={error ?? undefined}
          >
            <TextInput
              id="st-set-webhook"
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://api.provider.example/webhooks/tvmate"
            />
          </FieldWrapper>

          <FieldWrapper
            id="st-set-contact"
            label="Technical contact email"
            hint="Used for integration notices and credential rotation coordination."
          >
            <TextInput
              id="st-set-contact"
              type="email"
              value={supportContact}
              onChange={(e) => setSupportContact(e.target.value)}
              placeholder="tech@provider.example"
            />
          </FieldWrapper>
        </div>

        <Button type="submit" variant="primary">
          Validate configuration
        </Button>

        {notice ? (
          <Notice title="Validated locally — not saved" tone="warn">
            <p>{notice}</p>
          </Notice>
        ) : null}
      </form>
    </div>
  );
}
