import { useState, type FormEvent } from 'react';
import { PublicLayout } from '../../components/ShellLayout';
import { Button, FieldWrapper, Notice, TextInput } from '../../components/UI';
import { Link, useRouter } from '../../lib/router';
import { api } from '../../lib/newbaruApi';
import { isValidEmail, isValidHandle } from '../../lib/validation';

/** Where to go after signing in: only Newbaru's own pages. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get('next') ?? '';
  return next.startsWith('/newbaru/') ? next : '/newbaru/dashboard';
}

export function NewbaruLoginPage() {
  const { navigate } = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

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

    api('auth/login', { method: 'POST', body: { email, password } })
      .then(() => navigate(nextPath()))
      .catch((err: Error) => setNotice(err.message));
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

          <div className="pt-1 flex flex-col gap-3">
            <Button type="submit" variant="primary" className="w-full min-h-[40px]">
              Log in
            </Button>
          </div>
        </form>

        {notice ? (
          <Notice title="That did not work" tone="error">
            <p>{notice}</p>
          </Notice>
        ) : null}

        <div className="border-t border-border pt-5 space-y-2.5 text-[13px] text-ink-secondary">
          <p>
            Need a supporter account?{' '}
            <Link to="/newbaru/register" className="text-accent font-medium underline underline-offset-4">
              Register as a supporter
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function NewbaruRegisterPage() {
  const { navigate } = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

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

    api('auth/register', { method: 'POST', body: { email, handle, displayName, password } })
      .then(() => navigate(nextPath()))
      .catch((err: Error) => setNotice(err.message));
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

          <Button type="submit" variant="primary" className="w-full min-h-[40px]">
            Create account
          </Button>
        </form>

        {notice ? (
          <Notice title="That did not work" tone="error">
            <p>{notice}</p>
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
