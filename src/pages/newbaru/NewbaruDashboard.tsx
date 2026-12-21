import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Search, Trash2, Upload } from 'lucide-react';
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
  TextArea,
  TextInput,
} from '../../components/UI';
import {
  ALLOWED_PACKAGE_EXTENSIONS,
  MAX_PACKAGE_BYTES,
  computeSha256Hex,
  formatBytes,
  hasAllowedPackageExtension,
  isValidPackageId,
  isValidSemver,
} from '../../lib/validation';

type WorkspaceSection = 'overview' | 'libraries' | 'plugins' | 'packages' | 'upload' | 'profile';
type SearchScope = 'all' | 'tools' | 'packages' | 'plugins' | 'libraries';
type PackageKind = 'library' | 'plugin' | 'tool';

interface DependencyRow {
  id: string;
  constraint: string;
}

interface SelectedFileInfo {
  name: string;
  size: number;
  sha256: string;
}

export function NewbaruDashboard() {
  const [section, setSection] = useState<WorkspaceSection>('overview');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');
  const [lastSearched, setLastSearched] = useState<{ q: string; scope: SearchScope } | null>(null);

  // Upload preparation form state
  const [pkgKind, setPkgKind] = useState<PackageKind>('library');
  const [pkgName, setPkgName] = useState('');
  const [pkgId, setPkgId] = useState('');
  const [pkgDescription, setPkgDescription] = useState('');
  const [pkgAuthor, setPkgAuthor] = useState('');
  const [pkgVersion, setPkgVersion] = useState('0.1.0');
  const [pkgCompat, setPkgCompat] = useState('');
  const [dependencies, setDependencies] = useState<DependencyRow[]>([]);
  const [fileInfo, setFileInfo] = useState<SelectedFileInfo | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [hashing, setHashing] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  // Profile draft notice
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Search and activity',
      active: section === 'overview',
      onSelect: () => setSection('overview'),
    },
    {
      id: 'libraries',
      label: 'My libraries',
      active: section === 'libraries',
      onSelect: () => setSection('libraries'),
    },
    {
      id: 'plugins',
      label: 'My plugins',
      active: section === 'plugins',
      onSelect: () => setSection('plugins'),
    },
    {
      id: 'packages',
      label: 'My packages',
      active: section === 'packages',
      onSelect: () => setSection('packages'),
    },
    {
      id: 'upload',
      label: 'Upload and publish',
      active: section === 'upload',
      onSelect: () => setSection('upload'),
    },
    {
      id: 'profile',
      label: 'My profile',
      active: section === 'profile',
      onSelect: () => setSection('profile'),
    },
  ];

  const sectionLabel: Record<WorkspaceSection, string> = {
    overview: 'Search and activity',
    libraries: 'My libraries',
    plugins: 'My plugins',
    packages: 'My packages',
    upload: 'Upload and publish',
    profile: 'My profile',
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setLastSearched({ q: searchQuery.trim(), scope: searchScope });
  };

  const handleAddDependency = () => {
    setDependencies((prev) => [...prev, { id: '', constraint: '^0.1.0' }]);
  };

  const handleRemoveDependency = (index: number) => {
    setDependencies((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateDependency = (index: number, field: keyof DependencyRow, value: string) => {
    setDependencies((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)),
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadNotice(null);
    if (!file) {
      setFileInfo(null);
      setFileError(null);
      return;
    }

    if (!hasAllowedPackageExtension(file.name)) {
      setFileInfo(null);
      setFileError(
        `Unsupported file extension. Accepted formats: ${ALLOWED_PACKAGE_EXTENSIONS.join(', ')}.`,
      );
      return;
    }

    if (file.size === 0) {
      setFileInfo(null);
      setFileError('Selected file is empty.');
      return;
    }

    if (file.size > MAX_PACKAGE_BYTES) {
      setFileInfo(null);
      setFileError(
        `File exceeds the ${formatBytes(MAX_PACKAGE_BYTES)} client-side limit (${formatBytes(file.size)}).`,
      );
      return;
    }

    setFileError(null);
    setHashing(true);
    try {
      const sha256 = await computeSha256Hex(file);
      setFileInfo({ name: file.name, size: file.size, sha256 });
    } catch {
      setFileInfo({ name: file.name, size: file.size, sha256: 'unavailable-in-context' });
    } finally {
      setHashing(false);
    }
  };

  const manifestPreview = useMemo(() => {
    return JSON.stringify(
      {
        type: pkgKind,
        id: pkgId.trim() || null,
        name: pkgName.trim() || null,
        version: pkgVersion.trim() || null,
        author: pkgAuthor.trim() || null,
        description: pkgDescription.trim() || null,
        compatibility: pkgCompat.trim() || null,
        dependencies: dependencies
          .filter((d) => d.id.trim().length > 0)
          .map((d) => ({ id: d.id.trim(), version: d.constraint.trim() || '*' })),
        artifact: fileInfo
          ? {
              filename: fileInfo.name,
              bytes: fileInfo.size,
              sha256: fileInfo.sha256,
            }
          : null,
      },
      null,
      2,
    );
  }, [pkgKind, pkgId, pkgName, pkgVersion, pkgAuthor, pkgDescription, pkgCompat, dependencies, fileInfo]);

  const handleValidateUpload = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (pkgName.trim().length < 2) {
      errs.pkgName = 'Enter a package display name.';
    }
    if (!isValidPackageId(pkgId)) {
      errs.pkgId = 'Use 2–64 lowercase letters, digits, or single hyphens (e.g. json-reader).';
    }
    if (pkgDescription.trim().length < 12) {
      errs.pkgDescription = 'Provide a short description (at least 12 characters).';
    }
    if (pkgAuthor.trim().length < 2) {
      errs.pkgAuthor = 'Enter the author or maintainer name.';
    }
    if (!isValidSemver(pkgVersion)) {
      errs.pkgVersion = 'Use valid semantic versioning (e.g. 0.1.0 or 1.2.0-alpha.1).';
    }
    if (pkgCompat.trim().length < 2) {
      errs.pkgCompat = 'Specify compatibility information (or state "early-draft / unspecified").';
    }

    const badDep = dependencies.find((d) => d.id.trim().length > 0 && !isValidPackageId(d.id));
    if (badDep) {
      errs.dependencies = `Dependency ID "${badDep.id}" is invalid. Use lowercase letters, digits, or hyphens.`;
    }

    if (!fileInfo) {
      errs.file = 'Select a valid package archive file before validating submission.';
    }

    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      setUploadNotice(null);
      return;
    }

    setUploadNotice(
      'Package metadata and local archive checks passed. Nothing was uploaded because POST /api/newbaru/packages (Cloudflare Worker + R2 bucket + moderation queue) is not connected yet.',
    );
  };

  return (
    <WorkspaceLayout
      portalName="Newbaru"
      portalHome="/newbaru"
      breadcrumbCurrent={sectionLabel[section]}
      navItems={navItems}
      headerAction={
        <LinkButton to="/newbaru/login" variant="secondary" size="sm">
          Log in
        </LinkButton>
      }
      sidebarFooter={<p>Supporter workspace shell. Package registry and R2 storage pending.</p>}
    >
      <div className="space-y-8">
        <Notice title="Unauthenticated workspace shell">
          <p>
            You are viewing the layout without an active supporter session. Registry queries,
            package storage in Cloudflare R2, and D1 submissions are not connected yet.
          </p>
        </Notice>

        {section === 'overview' ? (
          <div className="space-y-10">
            {/* Prominent search bar */}
            <section className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-2xl font-semibold text-ink">Search the Newbaru ecosystem</h1>
                <p className="text-sm text-ink-secondary">
                  Look up tools, packages, plugins, and libraries once the registry index is online.
                </p>
              </div>

              <form onSubmit={handleSearch} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                    />
                    <TextInput
                      aria-label="Search tools, packages, plugins, and libraries"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by name, package ID, or keyword"
                      className="pl-9 min-h-[42px]"
                    />
                  </div>
                  <Button type="submit" variant="primary" className="min-h-[42px] px-5">
                    Search
                  </Button>
                </div>

                <FilterTabs<SearchScope>
                  ariaLabel="Search scope"
                  value={searchScope}
                  onChange={setSearchScope}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'tools', label: 'Tools' },
                    { value: 'packages', label: 'Packages' },
                    { value: 'plugins', label: 'Plugins' },
                    { value: 'libraries', label: 'Libraries' },
                  ]}
                />
              </form>

              {lastSearched ? (
                <div className="border border-border bg-surface rounded-sm px-4 py-5 text-[13px] text-ink-secondary space-y-1">
                  <p className="font-medium text-ink">
                    Search index is not connected ({lastSearched.scope}
                    {lastSearched.q ? ` · "${lastSearched.q}"` : ''})
                  </p>
                  <p>
                    Live queries will route to{' '}
                    <span className="font-mono text-[12px] text-ink">
                      GET /api/newbaru/registry/search
                    </span>{' '}
                    backed by Cloudflare D1 with parameterized filtering.
                  </p>
                </div>
              ) : null}
            </section>

            {/* Quick actions & workspace summaries */}
            <section className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-border divide-y md:divide-y-0 md:divide-x divide-border">
              <div className="py-5 md:pr-6 space-y-2">
                <h2 className="text-[13px] font-semibold text-ink">My libraries</h2>
                <p className="text-[13px] text-ink-muted tabular-nums">No session connected</p>
                <button
                  type="button"
                  onClick={() => setSection('libraries')}
                  className="text-[13px] font-medium text-accent hover:text-accent-hover underline underline-offset-4 cursor-pointer"
                >
                  Open libraries
                </button>
              </div>
              <div className="py-5 md:px-6 space-y-2">
                <h2 className="text-[13px] font-semibold text-ink">My plugins</h2>
                <p className="text-[13px] text-ink-muted tabular-nums">No session connected</p>
                <button
                  type="button"
                  onClick={() => setSection('plugins')}
                  className="text-[13px] font-medium text-accent hover:text-accent-hover underline underline-offset-4 cursor-pointer"
                >
                  Open plugins
                </button>
              </div>
              <div className="py-5 md:pl-6 space-y-2">
                <h2 className="text-[13px] font-semibold text-ink">Prepare upload</h2>
                <p className="text-[13px] text-ink-muted">Validate metadata &amp; SHA-256 locally</p>
                <button
                  type="button"
                  onClick={() => setSection('upload')}
                  className="text-[13px] font-medium text-accent hover:text-accent-hover underline underline-offset-4 cursor-pointer"
                >
                  Open upload interface
                </button>
              </div>
            </section>

            {/* Basic activity / contribution area */}
            <section className="space-y-4">
              <SectionHeader
                title="Activity and contributions"
                description="Recent package submissions, version updates, moderation outcomes, and supporter notes will appear here."
              />
              <DataTableFrame
                columns={[
                  { key: 'date', label: 'Date' },
                  { key: 'event', label: 'Event' },
                  { key: 'target', label: 'Package or item' },
                  { key: 'status', label: 'Status' },
                ]}
                emptyTitle="No activity loaded"
                emptyDescription="Sign in once Cloudflare D1 session support is connected to view your submission and review history."
              />
            </section>
          </div>
        ) : null}

        {section === 'libraries' ? (
          <div className="space-y-6">
            <SectionHeader
              title="My libraries"
              description="Reusable Newbaru libraries registered under your supporter account. Dependency resolution and release management will follow in later milestones."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setPkgKind('library');
                    setSection('upload');
                  }}
                >
                  Prepare library upload
                </Button>
              }
            />
            <DataTableFrame
              columns={[
                { key: 'name', label: 'Name / ID' },
                { key: 'version', label: 'Version' },
                { key: 'compatibility', label: 'Compatibility' },
                { key: 'review', label: 'Review status' },
                { key: 'updated', label: 'Updated', align: 'right' },
              ]}
              emptyTitle="No libraries available"
              emptyDescription="Library records will load from Cloudflare D1 once authentication and the package registry are enabled."
            />
          </div>
        ) : null}

        {section === 'plugins' ? (
          <div className="space-y-6">
            <SectionHeader
              title="My plugins"
              description="Editor, build, or ecosystem plugins submitted for Newbaru review."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setPkgKind('plugin');
                    setSection('upload');
                  }}
                >
                  Prepare plugin upload
                </Button>
              }
            />
            <DataTableFrame
              columns={[
                { key: 'name', label: 'Name / ID' },
                { key: 'version', label: 'Version' },
                { key: 'compatibility', label: 'Compatibility' },
                { key: 'review', label: 'Review status' },
                { key: 'updated', label: 'Updated', align: 'right' },
              ]}
              emptyTitle="No plugins available"
              emptyDescription="Plugin submissions are stored after backend validation and moderated review."
            />
          </div>
        ) : null}

        {section === 'packages' ? (
          <div className="space-y-6">
            <SectionHeader
              title="My packages"
              description="Combined view of tools, libraries, and plugins submitted from your supporter account. Full package registry resolution will follow later."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setPkgKind('tool');
                    setSection('upload');
                  }}
                >
                  Prepare package upload
                </Button>
              }
            />
            <DataTableFrame
              columns={[
                { key: 'name', label: 'Package ID / Name' },
                { key: 'kind', label: 'Type' },
                { key: 'version', label: 'Version' },
                { key: 'review', label: 'Review status' },
                { key: 'updated', label: 'Updated', align: 'right' },
              ]}
              emptyTitle="No packages available"
              emptyDescription="No live package registry is connected yet. Use Upload and publish to validate manifest metadata and local archive checksums."
            />
          </div>
        ) : null}

        {section === 'upload' ? (
          <div className="space-y-6">
            <SectionHeader
              title="Upload and publish preparation"
              description="Validate package metadata, dependencies, and archive integrity locally. Files stay in your browser; nothing is transmitted until the R2 upload Worker is connected."
            />

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleValidateUpload}
                noValidate
                className="xl:col-span-7 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldWrapper id="pkg-kind" label="Package type" required>
                    <SelectInput
                      id="pkg-kind"
                      value={pkgKind}
                      onChange={(e) => setPkgKind(e.target.value as PackageKind)}
                    >
                      <option value="library">Library</option>
                      <option value="plugin">Plugin</option>
                      <option value="tool">Tool</option>
                    </SelectInput>
                  </FieldWrapper>

                  <FieldWrapper
                    id="pkg-version"
                    label="Version"
                    hint="Semantic version (e.g. 0.1.0)"
                    error={formErrors.pkgVersion}
                    required
                  >
                    <TextInput
                      id="pkg-version"
                      value={pkgVersion}
                      onChange={(e) => setPkgVersion(e.target.value)}
                      className="font-mono"
                    />
                  </FieldWrapper>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldWrapper id="pkg-name" label="Package name" error={formErrors.pkgName} required>
                    <TextInput
                      id="pkg-name"
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                      placeholder="JSON Reader"
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    id="pkg-id"
                    label="Unique package ID"
                    hint="Lowercase letters, digits, hyphens."
                    error={formErrors.pkgId}
                    required
                  >
                    <TextInput
                      id="pkg-id"
                      value={pkgId}
                      onChange={(e) => setPkgId(e.target.value.toLowerCase())}
                      placeholder="json-reader"
                      className="font-mono"
                    />
                  </FieldWrapper>
                </div>

                <FieldWrapper
                  id="pkg-desc"
                  label="Description"
                  error={formErrors.pkgDescription}
                  required
                >
                  <TextArea
                    id="pkg-desc"
                    value={pkgDescription}
                    onChange={(e) => setPkgDescription(e.target.value)}
                    placeholder="Concise summary of what this package provides and its current maturity."
                  />
                </FieldWrapper>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldWrapper id="pkg-author" label="Author" error={formErrors.pkgAuthor} required>
                    <TextInput
                      id="pkg-author"
                      value={pkgAuthor}
                      onChange={(e) => setPkgAuthor(e.target.value)}
                      placeholder="Name or handle"
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    id="pkg-compat"
                    label="Compatibility"
                    hint="Target runtime/spec notes"
                    error={formErrors.pkgCompat}
                    required
                  >
                    <TextInput
                      id="pkg-compat"
                      value={pkgCompat}
                      onChange={(e) => setPkgCompat(e.target.value)}
                      placeholder="Early draft / unspecified"
                    />
                  </FieldWrapper>
                </div>

                {/* Dependencies */}
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[13px] font-medium text-ink">Dependencies</p>
                      <p className="text-[12px] text-ink-muted">
                        Declared only; automatic resolution will be implemented later.
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={handleAddDependency}>
                      <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                      Add dependency
                    </Button>
                  </div>

                  {dependencies.length > 0 ? (
                    <div className="space-y-2">
                      {dependencies.map((dep, idx) => (
                        <div key={idx} className="flex flex-col sm:flex-row gap-2">
                          <TextInput
                            aria-label={`Dependency ${idx + 1} package ID`}
                            value={dep.id}
                            onChange={(e) =>
                              handleUpdateDependency(idx, 'id', e.target.value.toLowerCase())
                            }
                            placeholder="package-id"
                            className="font-mono sm:flex-1"
                          />
                          <TextInput
                            aria-label={`Dependency ${idx + 1} version constraint`}
                            value={dep.constraint}
                            onChange={(e) =>
                              handleUpdateDependency(idx, 'constraint', e.target.value)
                            }
                            placeholder="^0.1.0"
                            className="font-mono sm:w-36"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove dependency ${idx + 1}`}
                            onClick={() => handleRemoveDependency(idx)}
                          >
                            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {formErrors.dependencies ? (
                    <p className="text-[12px] text-danger-ink" role="alert">
                      {formErrors.dependencies}
                    </p>
                  ) : null}
                </div>

                {/* Package file */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <label htmlFor="pkg-file" className="block text-[13px] font-medium text-ink">
                    Package file <span className="text-ink-muted font-normal">(required)</span>
                  </label>
                  <label
                    htmlFor="pkg-file"
                    className="flex flex-col items-center justify-center gap-2 border border-dashed border-border-strong bg-surface rounded-sm px-4 py-6 text-center cursor-pointer hover:border-accent transition-colors"
                  >
                    <Upload size={18} strokeWidth={1.75} className="text-ink-muted" aria-hidden="true" />
                    <span className="text-[13px] font-medium text-ink">
                      {fileInfo ? fileInfo.name : 'Choose archive file'}
                    </span>
                    <span className="text-[12px] text-ink-muted">
                      {ALLOWED_PACKAGE_EXTENSIONS.join(', ')} · Max {formatBytes(MAX_PACKAGE_BYTES)}
                    </span>
                    <input
                      id="pkg-file"
                      type="file"
                      className="sr-only"
                      accept={ALLOWED_PACKAGE_EXTENSIONS.join(',')}
                      onChange={handleFileChange}
                    />
                  </label>

                  {hashing ? (
                    <p className="text-[12px] text-ink-muted">Computing local SHA-256 checksum…</p>
                  ) : null}
                  {fileError ? (
                    <p className="text-[12px] text-danger-ink" role="alert">
                      {fileError}
                    </p>
                  ) : formErrors.file ? (
                    <p className="text-[12px] text-danger-ink" role="alert">
                      {formErrors.file}
                    </p>
                  ) : null}

                  {fileInfo ? (
                    <div className="text-[12px] text-ink-secondary space-y-0.5 pt-1 tabular-nums">
                      <p>Size: {formatBytes(fileInfo.size)}</p>
                      <p className="font-mono break-all text-ink-muted">
                        SHA-256: {fileInfo.sha256}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="pt-2 flex flex-wrap gap-3">
                  <Button type="submit" variant="primary">
                    Validate package submission
                  </Button>
                </div>

                {uploadNotice ? (
                  <Notice title="Validated locally — not uploaded" tone="warn">
                    <p>{uploadNotice}</p>
                  </Notice>
                ) : null}
              </form>

              {/* Live manifest preview */}
              <div className="xl:col-span-5 space-y-3">
                <div className="space-y-1">
                  <h3 className="text-[13px] font-semibold text-ink">Manifest preview</h3>
                  <p className="text-[12px] text-ink-muted">
                    Draft payload generated from the fields on this page for the planned{' '}
                    <span className="font-mono">POST /api/newbaru/packages</span> endpoint.
                  </p>
                </div>
                <pre className="border border-border bg-surface rounded-sm p-4 text-[12px] font-mono text-ink leading-relaxed overflow-x-auto">
                  {manifestPreview}
                </pre>
              </div>
            </div>
          </div>
        ) : null}

        {section === 'profile' ? (
          <div className="space-y-6 max-w-2xl">
            <SectionHeader
              title="My profile"
              description="Supporter identity fields stored once Cloudflare D1 authentication is connected."
            />

            <div className="divide-y divide-border border-t border-b border-border text-[14px]">
              {[
                { label: 'Session status', value: 'Not authenticated' },
                { label: 'Account role', value: 'Supporter (assigned server-side)' },
                { label: 'Display name', value: '—' },
                { label: 'Username', value: '—' },
                { label: 'Email address', value: '—' },
              ].map((row) => (
                <div
                  key={row.label}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                >
                  <span className="text-ink-muted text-[13px]">{row.label}</span>
                  <span className="text-ink font-medium">{row.value}</span>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <Button
                variant="secondary"
                onClick={() =>
                  setProfileNotice(
                    'Profile editing requires an authenticated supporter session connected to Cloudflare D1.',
                  )
                }
              >
                Edit profile
              </Button>
              {profileNotice ? (
                <Notice title="Session required">
                  <p>{profileNotice}</p>
                </Notice>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </WorkspaceLayout>
  );
}
