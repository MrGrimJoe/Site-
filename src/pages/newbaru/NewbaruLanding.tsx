import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../../components/ShellLayout';
import { LinkButton } from '../../components/UI';
import { Link } from '../../lib/router';

const ECOSYSTEM_COMPONENTS = [
  {
    title: '.rz language & Quark UI',
    note: 'Declarative .rz files, reactive state, Quark UI components, and animation/motion support.',
  },
  {
    title: 'CLI & editor tooling',
    note: 'nbaru CLI, Windows and Linux installers, VS Code extension, package manager, and plugins.',
  },
  {
    title: 'pythonmaster integration',
    note: 'Companion Python/FastAPI plugin, API declarations, CLI scaffolding, and deployment assistance.',
  },
  {
    title: 'Beta registry workspace',
    note: 'Publish and version libraries, plugins, and packages with the nbaru CLI.',
  },
];

export function NewbaruLanding() {
  return (
    <PublicLayout brandLabel="Newbaru" brandTo="/newbaru">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-[13px] text-ink-muted">
                MIB Works · Beta declarative programming language
              </p>
              <h1 className="text-[clamp(2rem,3.6vw,2.75rem)] font-semibold leading-[1.12] text-ink max-w-xl">
                Build web apps and interactive pages declaratively with Newbaru.
              </h1>
            </div>

            <p className="text-[15px] text-ink-secondary leading-[1.68] max-w-[60ch]">
              Newbaru is a beta declarative programming language centered on .rz source files, the
              nbaru CLI, reactive state, Quark UI components, motion, and a growing library and
              plugin ecosystem—including the companion pythonmaster integration for Python/FastAPI.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <LinkButton to="/newbaru/download" variant="primary">
                Download
              </LinkButton>
              <LinkButton to="/newbaru/login" variant="secondary">
                Log in
              </LinkButton>
              <LinkButton to="/newbaru/register" variant="secondary">
                Register as a supporter
              </LinkButton>
              <Link
                to="/newbaru/dashboard"
                className="inline-flex items-center gap-1 px-2 py-2 text-[13px] font-medium text-ink-secondary hover:text-ink underline underline-offset-4 whitespace-nowrap"
              >
                Browse packages
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>

            <p className="text-[12.5px] text-ink-muted leading-relaxed max-w-[60ch]">
              Newbaru grew from CDRCA, an animation-scripting language by Muhammad Ayyan. It is a
              separate language ecosystem, not simply a renamed CDRCA.
            </p>
          </div>

          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-border pt-6 lg:pt-0 lg:pl-8 space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-[13px] font-semibold text-ink">How it works (high level)</h2>
              <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                Author interfaces and interactions in declarative .rz files using Quark UI and
                reactive state, managed through the nbaru CLI and optional plugins such as
                pythonmaster.
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-[13px] font-semibold text-ink">Goals and beta status</h2>
              <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                Currently in beta. Priority is stabilizing core language tooling, installers, and
                package structures while the package registry is in early use.
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-[13px] font-semibold text-ink">Portfolio details</h2>
              <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                Looking for repository slots and ecosystem context?{' '}
                <Link
                  to="/projects/newbaru/developers"
                  className="text-accent underline underline-offset-4"
                >
                  Open developer page
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="ecosystem-heading"
          className="pt-8 border-t border-border space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
            <h2 id="ecosystem-heading" className="text-[15px] font-semibold text-ink">
              Ecosystem components
            </h2>
            <p className="text-[12px] text-ink-muted">
              Registry is in beta
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 border-t border-border">
            {ECOSYSTEM_COMPONENTS.map((item, idx) => (
              <div
                key={item.title}
                className={`py-4 border-b border-border space-y-1 ${
                  idx % 2 === 0 ? 'md:pr-8' : 'md:pl-8 md:border-l md:border-border'
                }`}
              >
                <h3 className="text-[14px] font-medium text-ink">{item.title}</h3>
                <p className="text-[13px] text-ink-secondary leading-relaxed">{item.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
