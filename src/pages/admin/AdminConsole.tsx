import { useState } from 'react';
import { WorkspaceLayout, type SidebarNavItem } from '../../components/ShellLayout';
import {
  DataTableFrame,
  FilterTabs,
  Notice,
  SectionHeader,
} from '../../components/UI';
import { CLOUDFLARE_ENDPOINTS } from '../../lib/api-contracts';

type AdminSection =
  | 'applications'
  | 'providers'
  | 'compliance'
  | 'tokens'
  | 'submissions'
  | 'users'
  | 'architecture';

type ApplicationFilter = 'pending' | 'approved' | 'suspended' | 'all';
type SubmissionFilter = 'pending' | 'approved' | 'rejected' | 'all';
type AreaFilter = 'all' | 'Newbaru' | 'TVMate' | 'Admin';

export function AdminConsole() {
  const [section, setSection] = useState<AdminSection>('applications');
  const [appFilter, setAppFilter] = useState<ApplicationFilter>('pending');
  const [subFilter, setSubFilter] = useState<SubmissionFilter>('pending');
  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');

  const navItems: SidebarNavItem[] = [
    {
      id: 'applications',
      label: 'Provider applications',
      active: section === 'applications',
      onSelect: () => setSection('applications'),
    },
    {
      id: 'providers',
      label: 'Provider accounts',
      active: section === 'providers',
      onSelect: () => setSection('providers'),
    },
    {
      id: 'compliance',
      label: 'Payment & certification',
      active: section === 'compliance',
      onSelect: () => setSection('compliance'),
    },
    {
      id: 'tokens',
      label: 'Token activity & audit',
      active: section === 'tokens',
      onSelect: () => setSection('tokens'),
    },
    {
      id: 'submissions',
      label: 'Newbaru submissions',
      active: section === 'submissions',
      onSelect: () => setSection('submissions'),
    },
    {
      id: 'users',
      label: 'User management',
      active: section === 'users',
      onSelect: () => setSection('users'),
    },
    {
      id: 'architecture',
      label: 'Backend contracts',
      active: section === 'architecture',
      onSelect: () => setSection('architecture'),
    },
  ];

  const titles: Record<AdminSection, string> = {
    applications: 'Provider applications',
    providers: 'Provider accounts',
    compliance: 'Payment and certification',
    tokens: 'Token activity and audit',
    submissions: 'Newbaru submissions',
    users: 'User management',
    architecture: 'Backend contracts',
  };

  const filteredEndpoints =
    areaFilter === 'all'
      ? CLOUDFLARE_ENDPOINTS
      : CLOUDFLARE_ENDPOINTS.filter((ep) => ep.area === areaFilter);

  return (
    <WorkspaceLayout
      portalName="Admin"
      portalHome="/admin"
      breadcrumbCurrent={titles[section]}
      navItems={navItems}
      sidebarFooter={<p>Site owner console shell. Requires server-side admin verification.</p>}
    >
      <div className="space-y-8">
        <Notice title="Server-side authorization required" tone="warn">
          <p>
            This administrative interface is a layout shell only. Live access must be enforced on
            Cloudflare Workers using a verified admin role and session cookie—never by hiding
            navigation links in the browser. All approval, suspension, moderation, and role edits
            must write immutable audit trail records.
          </p>
        </Notice>

        {section === 'applications' ? (
          <div className="space-y-5">
            <SectionHeader
              title="Provider applications"
              description="Review submitted TVMate provider details, authorization references, certification notes, and approve or hold applications."
            />
            <FilterTabs<ApplicationFilter>
              ariaLabel="Filter provider applications"
              value={appFilter}
              onChange={setAppFilter}
              options={[
                { value: 'pending', label: 'Pending review' },
                { value: 'approved', label: 'Approved' },
                { value: 'suspended', label: 'Suspended' },
                { value: 'all', label: 'All' },
              ]}
            />
            <DataTableFrame
              columns={[
                { key: 'provider', label: 'Provider' },
                { key: 'country', label: 'Country' },
                { key: 'submitted', label: 'Submitted' },
                { key: 'certification', label: 'Certification' },
                { key: 'payment', label: 'Payment status' },
                { key: 'decision', label: 'Review action', align: 'right' },
              ]}
              emptyTitle={`No ${appFilter === 'all' ? '' : `${appFilter} `}applications loaded`}
              emptyDescription="Applications remain pending until reviewed through PATCH /api/admin/providers/:id/status by an authenticated admin session."
            />
          </div>
        ) : null}

        {section === 'providers' ? (
          <div className="space-y-5">
            <SectionHeader
              title="Provider accounts"
              description="Manage approved and suspended provider accounts, API access status, and operational state."
            />
            <DataTableFrame
              columns={[
                { key: 'provider', label: 'Provider ID / Name' },
                { key: 'status', label: 'Account status' },
                { key: 'tokens', label: 'Token quota', align: 'right' },
                { key: 'updated', label: 'Last reviewed' },
                { key: 'actions', label: 'Actions', align: 'right' },
              ]}
              emptyTitle="No provider accounts loaded"
              emptyDescription="Connect the admin Worker endpoints and D1 providers table to inspect or suspend accounts."
            />
          </div>
        ) : null}

        {section === 'compliance' ? (
          <div className="space-y-5">
            <SectionHeader
              title="Payment and certification status"
              description="Track external payment settlement confirmations and required authorization documentation per provider."
            />
            <DataTableFrame
              columns={[
                { key: 'provider', label: 'Provider' },
                { key: 'certStatus', label: 'Certification' },
                { key: 'certRef', label: 'Reference' },
                { key: 'payment', label: 'Payment verification' },
                { key: 'verifiedBy', label: 'Reviewed by', align: 'right' },
              ]}
              emptyTitle="No verification records loaded"
              emptyDescription="No payment processing is simulated in this shell. Record external verification references once the backend is connected."
            />
          </div>
        ) : null}

        {section === 'tokens' ? (
          <div className="space-y-5">
            <SectionHeader
              title="Token activity and redemption history"
              description="Cross-provider audit ledger for token generation, atomic single-use redemption, and revocation events."
            />
            <DataTableFrame
              columns={[
                { key: 'timestamp', label: 'Timestamp' },
                { key: 'provider', label: 'Provider' },
                { key: 'event', label: 'Event' },
                { key: 'prefix', label: 'Token prefix' },
                { key: 'actor', label: 'Actor / reference', align: 'right' },
              ]}
              emptyTitle="No audit events loaded"
              emptyDescription="Important administrative and token operations will be written append-only to the D1 audit_logs table."
            />
          </div>
        ) : null}

        {section === 'submissions' ? (
          <div className="space-y-5">
            <SectionHeader
              title="Newbaru package submission moderation"
              description="Inspect submitted manifests, checksums, compatibility notes, and R2 archive artifacts before making packages searchable."
            />
            <FilterTabs<SubmissionFilter>
              ariaLabel="Filter Newbaru package submissions"
              value={subFilter}
              onChange={setSubFilter}
              options={[
                { value: 'pending', label: 'Pending review' },
                { value: 'approved', label: 'Approved' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'all', label: 'All' },
              ]}
            />
            <DataTableFrame
              columns={[
                { key: 'package', label: 'Package ID' },
                { key: 'version', label: 'Version' },
                { key: 'submitter', label: 'Submitter' },
                { key: 'checksum', label: 'SHA-256 prefix' },
                { key: 'status', label: 'Moderation status' },
                { key: 'action', label: 'Action', align: 'right' },
              ]}
              emptyTitle={`No ${subFilter === 'all' ? '' : `${subFilter} `}submissions loaded`}
              emptyDescription="Pending packages are moderated through PATCH /api/admin/newbaru/submissions/:id before public listing."
            />
          </div>
        ) : null}

        {section === 'users' ? (
          <div className="space-y-5">
            <SectionHeader
              title="User management"
              description="Manage account roles across Newbaru supporters, approved TVMate providers, and administrative owners."
            />
            <DataTableFrame
              columns={[
                { key: 'handle', label: 'Account / handle' },
                { key: 'email', label: 'Email' },
                { key: 'role', label: 'Role' },
                { key: 'created', label: 'Created' },
                { key: 'state', label: 'Status', align: 'right' },
              ]}
              emptyTitle="No user directory loaded"
              emptyDescription="Role assignments must always be stored and checked on the backend against verified session records."
            />
          </div>
        ) : null}

        {section === 'architecture' ? (
          <div className="space-y-6">
            <SectionHeader
              title="Planned Cloudflare backend contracts"
              description="Reference boundary map for Cloudflare Pages Functions / Workers, D1 relational storage, R2 artifacts, and Turnstile verification."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-border divide-y sm:divide-y-0 sm:divide-x divide-border text-[13px]">
              {[
                { label: 'Frontend', value: 'Cloudflare Pages', detail: 'SPA fallback via _redirects' },
                { label: 'Backend', value: 'Workers / Functions', detail: 'Auth, RBAC, Turnstile check' },
                { label: 'Database', value: 'Cloudflare D1', detail: 'See docs/d1-schema.sql' },
                { label: 'Artifacts', value: 'Cloudflare R2', detail: 'Validated Newbaru packages' },
              ].map((item, idx) => (
                <div
                  key={item.label}
                  className={`py-4 space-y-1 ${idx === 0 ? 'sm:pr-4' : 'sm:px-4'} ${
                    idx === 3 ? 'sm:pr-0' : ''
                  }`}
                >
                  <p className="text-[12px] text-ink-muted">{item.label}</p>
                  <p className="font-semibold text-ink">{item.value}</p>
                  <p className="text-[12px] text-ink-secondary">{item.detail}</p>
                </div>
              ))}
            </div>

            <FilterTabs<AreaFilter>
              ariaLabel="Filter API contracts by area"
              value={areaFilter}
              onChange={setAreaFilter}
              options={[
                { value: 'all', label: 'All endpoints' },
                { value: 'Newbaru', label: 'Newbaru' },
                { value: 'TVMate', label: 'TVMate' },
                { value: 'Admin', label: 'Admin' },
              ]}
            />

            <div className="border border-border bg-surface rounded-sm overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle/70">
                    <th className="px-4 py-2.5 text-[12px] font-semibold text-ink-secondary">
                      Endpoint
                    </th>
                    <th className="px-4 py-2.5 text-[12px] font-semibold text-ink-secondary">
                      Area
                    </th>
                    <th className="px-4 py-2.5 text-[12px] font-semibold text-ink-secondary">
                      Storage
                    </th>
                    <th className="px-4 py-2.5 text-[12px] font-semibold text-ink-secondary">
                      Authorization
                    </th>
                    <th className="px-4 py-2.5 text-[12px] font-semibold text-ink-secondary">
                      Contract
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {filteredEndpoints.map((ep) => (
                    <tr key={`${ep.method}-${ep.path}`} className="hover:bg-surface-subtle/50">
                      <td className="px-4 py-3 font-mono text-[12px] text-ink whitespace-nowrap">
                        <span className="font-medium text-accent">{ep.method}</span> {ep.path}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">{ep.area}</td>
                      <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">
                        {ep.storage}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary whitespace-nowrap">{ep.auth}</td>
                      <td className="px-4 py-3 text-ink-secondary leading-relaxed">{ep.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </WorkspaceLayout>
  );
}
