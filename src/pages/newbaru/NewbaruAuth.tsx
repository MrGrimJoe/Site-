import { useState, type FormEvent } from 'react';
import { PublicLayout } from '../../components/ShellLayout';
import { Button, FieldWrapper, Notice, TextInput } from '../../components/UI';
import { Link } from '../../lib/router';
import { isValidEmail, isValidHandle } from '../../lib/validation';

interface AuthResult {
  endpoint: string;
  summary: string;
}

export function NewbaruLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<AuthResult | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Enter a password of at least 8 characters.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice(null);
      return;
    }

    setNotice({
      endpoint: 'POST /api/newbaru/auth/login',
      summary:
        'Client-side validation passed. No sign-in request was sent and no session was created because the Cloudflare Worker authentication endpoint and D1 database are not connected in this shell.',
    });
  };

  return (
    <PublicLayout brandLabel="Newbaru" brandTo="/newbaru">
      <div className="max-w-md mx-auto px-5 sm:px-6 py-12 sm:py-16 space-y-6">
        <div className="space-y-2">
          <p className="text-[12px] font-mono text-ink-muted">/newbaru/login</p>
          <h1 className="text-2xl font-semibold text-ink">Log in to Newbaru</h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Access your supporter workspace to prepare package uploads and manage submissions.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 border-t border-border pt-6">
          <FieldWrapper id="nb-login-email" label="Email address" error={errors.email} required>
            <TextInput
              id="nb-login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@example.com"
            />
          </FieldWrapper>

          <FieldWrapper id="nb-login-password" label="Password" error={errors.password} required>
            <TextInput
              id="nb-login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FieldWrapper>

          <div className="border border-border bg-surface-subtle rounded-sm px-3 py-2.5 text-[12px] text-ink-secondary">
            Bot protection slot: Cloudflare Turnstile challenge will be verified server-side before
            credential checks once connected.
          </div>

          <div className="pt-1 flex flex-col gap-3">
            <Button type="submit" variant="primary" className="w-full min-h-[40px]">
              Log in
            </Button>
          </div>
        </form>

        {notice ? (
          <Notice title="Backend not connected" tone="warn">
            <p>{notice.summary}</p>
            <p className="font-mono text-[12px] text-ink">Target endpoint: {notice.endpoint}</p>
          </Notice>
        ) : null}

        <div className="border-t border-border pt-5 space-y-2.5 text-[13px] text-ink-secondary">
          <p>
            Need a supporter account?{' '}
            <Link to="/newbaru/register" className="text-accent font-medium underline underline-offset-4">
              Register as a supporter
            </Link>
          </p>
          <p>
            Want to inspect the layout without signing in?{' '}
            <Link to="/newbaru/dashboard" className="text-ink font-medium underline underline-offset-4">
              Open workspace shell
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function NewbaruRegisterPage() {
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [focusArea, setFocusArea] = useState('libraries');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<AuthResult | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (displayName.trim().length < 2) {
      nextErrors.displayName = 'Enter a display name of at least 2 characters.';
    }
    if (!isValidHandle(handle)) {
      nextErrors.handle = 'Use 3 to 24 lowercase letters, numbers, or underscores.';
    }
    if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 10) {
      nextErrors.password = 'Use a password of at least 10 characters.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice(null);
      return;
    }

    setNotice({
      endpoint: 'POST /api/newbaru/auth/register',
      summary:
        'Registration fields validated locally. No account was created because the Cloudflare Worker registration endpoint, Turnstile verification, and D1 users table are not connected yet.',
    });
  };

  return (
    <PublicLayout brandLabel="Newbaru" brandTo="/newbaru">
      <div className="max-w-md mx-auto px-5 sm:px-6 py-12 sm:py-16 space-y-6">
        <div className="space-y-2">
          <p className="text-[12px] font-mono text-ink-muted">/newbaru/register</p>
          <h1 className="text-2xl font-semibold text-ink">Register as a supporter</h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Supporter accounts reserve an individual workspace for package uploads, libraries,
            plugins, and future community contributions.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 border-t border-border pt-6">
          <FieldWrapper id="nb-reg-name" label="Display name" error={errors.displayName} required>
            <TextInput
              id="nb-reg-name"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </FieldWrapper>

          <FieldWrapper
            id="nb-reg-handle"
            label="Username"
            hint="Lowercase letters, numbers, and underscores only."
            error={errors.handle}
            required
          >
            <TextInput
              id="nb-reg-handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase())}
              placeholder="your_handle"
            />
          </FieldWrapper>

          <FieldWrapper id="nb-reg-email" label="Email address" error={errors.email} required>
            <TextInput
              id="nb-reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FieldWrapper>

          <FieldWrapper
            id="nb-reg-focus"
            label="Primary interest"
            hint="Helps organize future workspace defaults."
          >
            <select
              id="nb-reg-focus"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="w-full rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="libraries">Libraries and reusable modules</option>
              <option value="plugins">Plugins and extensions</option>
              <option value="tooling">Developer tooling</option>
              <option value="following">Following language development</option>
            </select>
          </FieldWrapper>

          <FieldWrapper
            id="nb-reg-password"
            label="Password"
            hint="Minimum 10 characters. Stored only as a salted server-side hash when connected."
            error={errors.password}
            required
          >
            <TextInput
              id="nb-reg-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FieldWrapper>

          <FieldWrapper
            id="nb-reg-confirm"
            label="Confirm password"
            error={errors.confirmPassword}
            required
          >
            <TextInput
              id="nb-reg-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </FieldWrapper>

          <div className="border border-border bg-surface-subtle rounded-sm px-3 py-2.5 text-[12px] text-ink-secondary">
            Bot protection slot: Cloudflare Turnstile verification is required on live submission.
          </div>

          <Button type="submit" variant="primary" className="w-full min-h-[40px]">
            Validate registration
          </Button>
        </form>

        {notice ? (
          <Notice title="Backend not connected" tone="warn">
            <p>{notice.summary}</p>
            <p className="font-mono text-[12px] text-ink">Target endpoint: {notice.endpoint}</p>
          </Notice>
        ) : null}

        <p className="border-t border-border pt-5 text-[13px] text-ink-secondary">
          Already have an account?{' '}
          <Link to="/newbaru/login" className="text-accent font-medium underline underline-offset-4">
            Log in
          </Link>
        </p>
      </div>
    </PublicLayout>
  );
}
