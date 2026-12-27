import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { Link } from '../lib/router';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white border border-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed',
  secondary:
    'bg-surface text-ink border border-border-strong hover:bg-surface-subtle disabled:opacity-50 disabled:cursor-not-allowed',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:text-ink hover:bg-surface-subtle disabled:opacity-50 disabled:cursor-not-allowed',
  danger:
    'bg-danger-surface text-danger-ink border border-danger-border hover:bg-[#f6e6e6] disabled:opacity-50 disabled:cursor-not-allowed',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const padding =
    size === 'sm'
      ? 'px-3 py-1.5 text-[13px] min-h-[38px] sm:min-h-[32px]'
      : 'px-4 py-2 text-sm min-h-[44px] sm:min-h-[38px]';
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-sm transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${padding} ${buttonStyles[variant]} ${className}`}
      {...rest}
    />
  );
}

interface LinkButtonProps {
  to: string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  children: ReactNode;
  className?: string;
}

export function LinkButton({
  to,
  variant = 'primary',
  size = 'md',
  children,
  className = '',
}: LinkButtonProps) {
  const padding =
    size === 'sm'
      ? 'px-3 py-1.5 text-[13px] min-h-[38px] sm:min-h-[32px]'
      : 'px-4 py-2 text-sm min-h-[44px] sm:min-h-[38px]';
  const classes = `inline-flex items-center justify-center gap-2 font-medium rounded-sm transition-colors duration-150 whitespace-nowrap shrink-0 no-underline ${padding} ${buttonStyles[variant]} ${className}`;
  // The hosted TVmate OP app is a separate page, so it needs a real navigation, not the SPA router.
  if (to.startsWith('/play/')) {
    return (
      <a href={to} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={classes}>
      {children}
    </Link>
  );
}

interface FieldWrapperProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

export function FieldWrapper({
  id,
  label,
  hint,
  error,
  required,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-ink">
        {label}
        {required ? <span className="text-ink-muted font-normal"> (required)</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-[12px] text-danger-ink" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  'w-full min-h-[44px] sm:min-h-[38px] rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted/80 transition-colors duration-150 hover:border-ink-muted focus:border-accent focus:outline-none disabled:bg-surface-subtle disabled:text-ink-muted';

export function TextInput({
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputBase} ${className}`} {...rest} />;
}

export function SelectInput({
  className = '',
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputBase} ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function TextArea({
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputBase} min-h-[88px] resize-y ${className}`} {...rest} />;
}

interface NoticeProps {
  title: string;
  children: ReactNode;
  tone?: 'neutral' | 'warn' | 'error';
  className?: string;
}

export function Notice({
  title,
  children,
  tone = 'neutral',
  className = '',
}: NoticeProps) {
  const palette =
    tone === 'warn'
      ? 'bg-warn-surface border-warn-border text-warn-ink'
      : tone === 'error'
        ? 'bg-danger-surface border-danger-border text-danger-ink'
        : 'bg-surface-subtle border-border text-ink-secondary';

  return (
    <div
      role={tone === 'error' ? 'alert' : 'note'}
      className={`border rounded-sm px-4 py-3 text-[13px] leading-relaxed ${palette} ${className}`}
    >
      <p className="font-semibold text-ink">{title}</p>
      <div className="mt-1 space-y-1">{children}</div>
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-border">
      <div className="space-y-1 max-w-2xl">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {description ? (
          <p className="text-sm text-ink-secondary leading-relaxed">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1 border-b border-border"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`px-3 py-2 min-h-[44px] sm:min-h-[36px] text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 -mb-px transition-colors duration-150 cursor-pointer ${
              active
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function DataTableFrame({
  columns,
  emptyTitle,
  emptyDescription,
  emptyAction,
  rows,
}: {
  rows?: Array<{ key: string; cells: Record<string, ReactNode> }>;
  columns: Array<{ key: string; label: string; align?: 'left' | 'right' }>;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
}) {
  return (
    <div className="border border-border bg-surface rounded-sm overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[640px]">
        <thead>
          <tr className="border-b border-border bg-surface-subtle/70">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-2.5 text-[12px] font-semibold text-ink-secondary whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows && rows.length > 0 ? (
            rows.map((row) => (
              <tr key={row.key} className="border-b border-border last:border-b-0">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-2.5 text-[13px] text-ink align-middle ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    {row.cells[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))
          ) : (
          <tr>
            <td colSpan={columns.length} className="px-4 py-10 text-center">
              <div className="max-w-md mx-auto space-y-2">
                <p className="text-sm font-medium text-ink">{emptyTitle}</p>
                <p className="text-[13px] text-ink-muted leading-relaxed">{emptyDescription}</p>
                {emptyAction ? <div className="pt-2">{emptyAction}</div> : null}
              </div>
            </td>
          </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
