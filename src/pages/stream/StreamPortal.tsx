import { useState, type FormEvent } from 'react';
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
        <Notice title="Unauthenticated provider shell">
          <p>
            No provider session is active. Backend Worker authorization, D1 tenant isolation (
            <span className="font-mono text-[12px]">provider_id</span>), and audit logging are not
            connected yet.
          </p>
        </Notice>

        {section === 'dashboard' ? <StreamDashboardView /> : null}
        {section === 'tokens' ? <StreamTokensView /> : null}
        {section === 'customers' ? <StreamCustomersView /> : null}
        {section === 'settings' ? <StreamSettingsView /> : null}
      </div>
    </WorkspaceLayout>
  );
}

function StreamDashboardView() {
  return (
    <div className="space-y-10">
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

      {/* Status & statistics row — honest unconnected values */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-border">
        {[
          { label: 'Account status', value: 'Pending / offline', detail: 'Requires manual review' },
          { label: 'Unused tokens', value: '—', detail: 'D1 not connected' },
          { label: 'Redeemed tokens', value: '—', detail: 'D1 not connected' },
          { label: 'Revoked / expired', value: '—', detail: 'D1 not connected' },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            className={`py-5 space-y-1 ${idx % 2 === 1 ? 'pl-5 border-l border-border' : 'pr-5'} ${
              idx >= 2 ? 'border-t lg:border-t-0 border-border lg:pl-6 lg:border-l' : ''
            } ${idx === 0 ? 'lg:pl-0' : ''}`}
          >
            <p className="text-[12px] text-ink-muted">{stat.label}</p>
            <p className="text-xl font-semibold text-ink tabular-nums">{stat.value}</p>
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
          emptyDescription="Connect the Cloudflare Worker and D1 database with an approved provider session to load recent redemptions."
        />
      </section>
    </div>
  );
}

function StreamTokensView() {
  const [quantity, setQuantity] = useState('1');
  const [expiryDays, setExpiryDays] = useState('30');
  const [batchNote, setBatchNote] = useState('');
  const [genError, setGenError] = useState<string | null>(null);
  const [genNotice, setGenNotice] = useState<string | null>(null);

  const [filter, setFilter] = useState<TokenFilter>('all');
  const [search, setSearch] = useState('');

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const days = Number(expiryDays);

    if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
      setGenError('Quantity must be a whole number between 1 and 100.');
      setGenNotice(null);
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setGenError('Expiry must be between 1 and 365 days.');
      setGenNotice(null);
      return;
    }
    if (batchNote.trim().length < 2) {
      setGenError('Add a short batch label or note for audit traceability.');
      setGenNotice(null);
      return;
    }

    setGenError(null);
    setGenNotice(
      `Validated generation request for ${qty} token${qty === 1 ? '' : 's'} expiring in ${days} day${days === 1 ? '' : 's'} ("${batchNote.trim()}"). No tokens were generated because CSPRNG creation and hashed D1 storage require POST /api/stream/tokens.`,
    );
  };

  return (
    <div className="space-y-10">
      <SectionHeader
        title="Activation tokens"
        description="Generate unique single-use activation tokens, set expiry periods, search history, and revoke unused tokens."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleGenerate} noValidate className="xl:col-span-7 space-y-4">
          <h2 className="text-[14px] font-semibold text-ink">Prepare token generation</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldWrapper
              id="tok-qty"
              label="Quantity"
              hint="1 to 100 per batch"
              required
            >
              <TextInput
                id="tok-qty"
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="tabular-nums"
              />
            </FieldWrapper>

            <FieldWrapper id="tok-expiry" label="Expiry window" required>
              <SelectInput
                id="tok-expiry"
                value={expiryDays}
                onChange={(e) => setExpiryDays(e.target.value)}
              >
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="180">180 days</option>
                <option value="365">365 days</option>
              </SelectInput>
            </FieldWrapper>
          </div>

          <FieldWrapper
            id="tok-note"
            label="Batch label"
            hint="Stored in the audit log alongside the generation request."
            required
          >
            <TextInput
              id="tok-note"
              value={batchNote}
              onChange={(e) => setBatchNote(e.target.value)}
              placeholder="e.g. December onboarding batch"
            />
          </FieldWrapper>

          {genError ? (
            <p className="text-[12px] text-danger-ink" role="alert">
              {genError}
            </p>
          ) : null}

          <Button type="submit" variant="primary">
            Validate token request
          </Button>

          {genNotice ? (
            <Notice title="No tokens created — backend not connected" tone="warn">
              <p>{genNotice}</p>
            </Notice>
          ) : null}
        </form>

        <aside className="xl:col-span-5 space-y-3 border-t xl:border-t-0 xl:border-l border-border pt-6 xl:pt-0 xl:pl-7">
          <h2 className="text-[13px] font-semibold text-ink">
            Atomic single-use redemption guarantee
          </h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            Raw tokens are returned once at creation and stored strictly as hashes in D1.
            Redemption executes a single conditional update so simultaneous requests can never
            redeem the same token twice:
          </p>
          <pre className="border border-border bg-surface rounded-sm p-3 text-[11.5px] font-mono text-ink leading-relaxed overflow-x-auto">
            {ATOMIC_REDEMPTION_SQL}
          </pre>
        </aside>
      </div>

      {/* History & filters */}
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
            <Search
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
            />
            <TextInput
              aria-label="Search token history"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prefix or batch"
              className="pl-9 text-[13px]"
            />
          </div>
        </div>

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
          emptyTitle={`No ${filter === 'all' ? '' : `${filter} `}tokens loaded${
            search.trim() ? ` for "${search.trim()}"` : ''
          }`}
          emptyDescription="Unused tokens can be revoked via DELETE /api/stream/tokens/:id once the provider session and audit log are connected."
        />
      </section>
    </div>
  );
}

function StreamCustomersView() {
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [search, setSearch] = useState('');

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
        emptyTitle="No customer records loaded"
        emptyDescription="Customer records require an authenticated, approved provider session calling GET /api/stream/customers with server-side provider_id filtering."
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
