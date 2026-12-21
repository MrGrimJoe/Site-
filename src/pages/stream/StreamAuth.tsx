import { useState, type FormEvent } from 'react';
import { PublicLayout } from '../../components/ShellLayout';
import {
  Button,
  FieldWrapper,
  Notice,
  SelectInput,
  TextArea,
  TextInput,
} from '../../components/UI';
import { Link } from '../../lib/router';
import { isValidEmail, isValidHttpUrl } from '../../lib/validation';

export function StreamLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isValidEmail(email)) {
      errs.email = 'Enter a valid provider contact email address.';
    }
    if (password.length < 8) {
      errs.password = 'Enter your password (minimum 8 characters).';
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setSubmittedNotice(false);
      return;
    }
    setSubmittedNotice(true);
  };

  return (
    <PublicLayout brandLabel="TVMate OP Portal" brandTo="/tvmate">
      <div className="max-w-md mx-auto px-5 sm:px-6 py-12 sm:py-16 space-y-6">
        <div className="space-y-2">
          <p className="text-[12px] font-mono text-ink-muted">/tvmate/login</p>
          <h1 className="text-2xl font-semibold text-ink">Provider sign in</h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Private portal for authorized IPTV providers to manage activation tokens and customer
            references. Separate from the TVMate OP media player.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 border-t border-border pt-6">
          <FieldWrapper id="st-login-email" label="Provider email" error={errors.email} required>
            <TextInput
              id="st-login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operations@provider.example"
            />
          </FieldWrapper>

          <FieldWrapper id="st-login-password" label="Password" error={errors.password} required>
            <TextInput
              id="st-login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FieldWrapper>

          <div className="border border-border bg-surface-subtle rounded-sm px-3 py-2.5 text-[12px] text-ink-secondary">
            Bot protection slot: Cloudflare Turnstile verification will run before authenticating
            approved provider accounts.
          </div>

          <Button type="submit" variant="primary" className="w-full min-h-[40px]">
            Log in
          </Button>
        </form>

        {submittedNotice ? (
          <Notice title="Backend not connected" tone="warn">
            <p>
              Validation passed locally, but no provider session was created. Authentication
              requires the Cloudflare Worker endpoint, D1 provider lookup, and approval status
              check.
            </p>
            <p className="font-mono text-[12px] text-ink">
              Target endpoint: POST /api/stream/auth/login
            </p>
          </Notice>
        ) : null}

        <div className="border-t border-border pt-5 space-y-2.5 text-[13px] text-ink-secondary">
          <p>
            New provider?{' '}
            <Link to="/tvmate/register" className="text-accent font-medium underline underline-offset-4">
              Apply for provider access
            </Link>
          </p>
          <p>
            Inspect portal routes without signing in:{' '}
            <Link to="/tvmate/dashboard" className="text-ink font-medium underline underline-offset-4">
              Open dashboard shell
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}

export function StreamRegisterPage() {
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('');
  const [website, setWebsite] = useState('');
  const [serviceInfo, setServiceInfo] = useState('');
  const [authRef, setAuthRef] = useState('');
  const [certStatus, setCertStatus] = useState('pending_docs');
  const [certRef, setCertRef] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [confirmAccurate, setConfirmAccurate] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (businessName.trim().length < 2) {
      errs.businessName = 'Enter your registered provider or business name.';
    }
    if (contactName.trim().length < 2) {
      errs.contactName = 'Enter a primary contact name.';
    }
    if (!isValidEmail(contactEmail)) {
      errs.contactEmail = 'Enter a valid business email address.';
    }
    if (contactPhone.trim().length < 7) {
      errs.contactPhone = 'Enter a reachable contact phone number.';
    }
    if (address.trim().length < 6) {
      errs.address = 'Enter the full business street address and city.';
    }
    if (country.trim().length < 2) {
      errs.country = 'Enter the country of business registration.';
    }
    if (!isValidHttpUrl(website, false)) {
      errs.website = 'Enter a valid website URL starting with https:// or http://.';
    }
    if (serviceInfo.trim().length < 20) {
      errs.serviceInfo = 'Describe the authorized service scope (at least 20 characters).';
    }
    if (authRef.trim().length < 3) {
      errs.authRef = 'Provide an authorization reference or indicate planned verification.';
    }
    if (certStatus === 'certified' && certRef.trim().length < 3) {
      errs.certRef = 'Include the certification identifier when marked as certified.';
    }
    if (!confirmAccurate) {
      errs.confirmAccurate =
        'Confirm that you understand applications stay pending until manually reviewed.';
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setSubmittedNotice(false);
      return;
    }

    setSubmittedNotice(true);
  };

  return (
    <PublicLayout brandLabel="TVMate OP Portal" brandTo="/tvmate">
      <div className="max-w-2xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
        <div className="space-y-2.5">
          <p className="text-[12px] font-mono text-ink-muted">/tvmate/register</p>
          <h1 className="text-2xl font-semibold text-ink">Provider application</h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Applications are not auto-approved. Every submission remains in{' '}
            <span className="font-medium text-ink">pending</span> status until manually reviewed
            and approved by the site owner.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {/* Business & contact */}
          <fieldset className="space-y-4 border-t border-border pt-6">
            <legend className="text-sm font-semibold text-ink pr-3">
              Business and contact details
            </legend>

            <FieldWrapper
              id="st-reg-business"
              label="Provider or business name"
              error={errors.businessName}
              required
            >
              <TextInput
                id="st-reg-business"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </FieldWrapper>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldWrapper
                id="st-reg-contact-name"
                label="Primary contact name"
                error={errors.contactName}
                required
              >
                <TextInput
                  id="st-reg-contact-name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </FieldWrapper>
              <FieldWrapper
                id="st-reg-phone"
                label="Contact phone"
                error={errors.contactPhone}
                required
              >
                <TextInput
                  id="st-reg-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </FieldWrapper>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldWrapper
                id="st-reg-email"
                label="Business email"
                error={errors.contactEmail}
                required
              >
                <TextInput
                  id="st-reg-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </FieldWrapper>
              <FieldWrapper
                id="st-reg-website"
                label="Website"
                hint="Include https:// or http://"
                error={errors.website}
                required
              >
                <TextInput
                  id="st-reg-website"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://provider.example"
                />
              </FieldWrapper>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <FieldWrapper
                  id="st-reg-address"
                  label="Business address"
                  error={errors.address}
                  required
                >
                  <TextInput
                    id="st-reg-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </FieldWrapper>
              </div>
              <FieldWrapper id="st-reg-country" label="Country" error={errors.country} required>
                <TextInput
                  id="st-reg-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
              </FieldWrapper>
            </div>
          </fieldset>

          {/* Authorized service */}
          <fieldset className="space-y-4 border-t border-border pt-6">
            <legend className="text-sm font-semibold text-ink pr-3">
              Authorized service information
            </legend>

            <FieldWrapper
              id="st-reg-service"
              label="Service description and region"
              hint="Summarize the authorized service you operate and where accounts will be provisioned."
              error={errors.serviceInfo}
              required
            >
              <TextArea
                id="st-reg-service"
                value={serviceInfo}
                onChange={(e) => setServiceInfo(e.target.value)}
              />
            </FieldWrapper>

            <FieldWrapper
              id="st-reg-authref"
              label="Authorization reference"
              hint="License, distribution agreement ID, or documentation reference for manual review."
              error={errors.authRef}
              required
            >
              <TextInput
                id="st-reg-authref"
                value={authRef}
                onChange={(e) => setAuthRef(e.target.value)}
              />
            </FieldWrapper>
          </fieldset>

          {/* Certification and payment */}
          <fieldset className="space-y-4 border-t border-border pt-6">
            <legend className="text-sm font-semibold text-ink pr-3">
              Certification and payment information
            </legend>
            <p className="text-[13px] text-ink-secondary leading-relaxed">
              Do not enter card numbers or banking secrets here. Payment settlement and document
              verification are completed through an approved external channel during manual review.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldWrapper id="st-reg-cert-status" label="Certification status" required>
                <SelectInput
                  id="st-reg-cert-status"
                  value={certStatus}
                  onChange={(e) => setCertStatus(e.target.value)}
                >
                  <option value="pending_docs">Documents ready for review</option>
                  <option value="certified">Currently certified</option>
                  <option value="in_progress">Certification in progress</option>
                </SelectInput>
              </FieldWrapper>

              <FieldWrapper
                id="st-reg-cert-ref"
                label="Certification identifier"
                hint="Required if currently certified."
                error={errors.certRef}
              >
                <TextInput
                  id="st-reg-cert-ref"
                  value={certRef}
                  onChange={(e) => setCertRef(e.target.value)}
                />
              </FieldWrapper>
            </div>

            <FieldWrapper
              id="st-reg-payment-ref"
              label="Billing contact or invoice reference"
              hint="Optional reference if payment coordination has already started."
            >
              <TextInput
                id="st-reg-payment-ref"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
              />
            </FieldWrapper>
          </fieldset>

          <div className="border-t border-border pt-5 space-y-4">
            <div className="border border-border bg-surface-subtle rounded-sm px-3 py-2.5 text-[12px] text-ink-secondary">
              Bot protection slot: Cloudflare Turnstile verification is required before submitting
              live applications.
            </div>

            <label className="flex items-start gap-2.5 text-[13px] text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={confirmAccurate}
                onChange={(e) => setConfirmAccurate(e.target.checked)}
                className="mt-1 h-4 w-4 accent-accent"
              />
              <span>
                I understand this application stays pending until manually reviewed and approved,
                and no payment or account activation occurs here.
              </span>
            </label>
            {errors.confirmAccurate ? (
              <p className="text-[12px] text-danger-ink" role="alert">
                {errors.confirmAccurate}
              </p>
            ) : null}

            <Button type="submit" variant="primary" className="min-h-[40px]">
              Validate application
            </Button>
          </div>
        </form>

        {submittedNotice ? (
          <Notice title="Validated locally — not submitted" tone="warn">
            <p>
              All required provider application fields passed client-side validation. Nothing was
              stored or charged because{' '}
              <span className="font-mono text-[12px] text-ink">
                POST /api/stream/providers/apply
              </span>{' '}
              and Cloudflare D1 persistence are not connected yet.
            </p>
          </Notice>
        ) : null}

        <p className="border-t border-border pt-5 text-[13px] text-ink-secondary">
          Already approved?{' '}
          <Link to="/tvmate/login" className="text-accent font-medium underline underline-offset-4">
            Return to sign in
          </Link>
        </p>
      </div>
    </PublicLayout>
  );
}
