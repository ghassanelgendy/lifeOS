import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LegalSections, PrivacyPolicyContent, TermsOfServiceContent } from '../components/legal/PrivacyPolicyContent';
import { DELETION_SECTIONS } from '../lib/legal';

export type LegalPage = 'privacy' | 'terms' | 'delete-account';

const PAGE_META: Record<LegalPage, { title: string; heading: string; navLabel: string; to: string }> = {
  privacy: {
    title: 'Privacy policy — lifeOS',
    heading: 'lifeOS privacy policy',
    navLabel: 'Privacy policy',
    to: '/privacy',
  },
  terms: {
    title: 'Terms of service — lifeOS',
    heading: 'lifeOS terms of service',
    navLabel: 'Terms of service',
    to: '/terms',
  },
  'delete-account': {
    title: 'Delete your account — lifeOS',
    heading: 'Delete your lifeOS account',
    navLabel: 'Delete your account',
    to: '/delete-account',
  },
};

const NAV_PAGES: LegalPage[] = ['privacy', 'terms', 'delete-account'];

/** Public pages (no sign-in): /privacy, /terms and /delete-account. Their URLs go in Google Console and Play Console. */
export default function Legal({ page }: { page: LegalPage }) {
  const meta = PAGE_META[page];

  useEffect(() => {
    const prevTitle = document.title;
    document.title = meta.title;
    return () => {
      document.title = prevTitle;
    };
  }, [meta.title]);

  return (
    <main dir="ltr" lang="en" className="h-dvh select-text overflow-y-auto bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-5 pb-12 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <nav className="flex flex-wrap gap-x-5 text-sm font-medium">
          <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">lifeOS</Link>
          {NAV_PAGES.map((item) => {
            const itemMeta = PAGE_META[item];
            const isCurrent = item === page;
            return (
              <Link
                key={item}
                to={itemMeta.to}
                aria-current={isCurrent ? 'page' : undefined}
                className={
                  isCurrent
                    ? 'inline-flex min-h-11 items-center text-muted-foreground'
                    : 'inline-flex min-h-11 items-center underline underline-offset-4'
                }
              >
                {itemMeta.navLabel}
              </Link>
            );
          })}
        </nav>
        <h1 className="pb-4 pt-4 text-3xl font-bold">{meta.heading}</h1>
        {page === 'privacy' && <PrivacyPolicyContent />}
        {page === 'terms' && <TermsOfServiceContent />}
        {page === 'delete-account' && <LegalSections sections={DELETION_SECTIONS} />}
      </div>
    </main>
  );
}
