import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AccountDeletionContent, PrivacyPolicyContent, TermsOfServiceContent } from '../components/legal/PrivacyPolicyContent';
import { isRtlLanguage } from '../lib/i18n/types';
import { useUIStore } from '../stores/useUIStore';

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

const PAGE_META_AR: Record<LegalPage, { title: string; heading: string; navLabel: string }> = {
  privacy: { title: 'سياسة الخصوصية — lifeOS', heading: 'سياسة الخصوصية في lifeOS', navLabel: 'سياسة الخصوصية' },
  terms: { title: 'شروط الخدمة — lifeOS', heading: 'شروط الخدمة في lifeOS', navLabel: 'شروط الخدمة' },
  'delete-account': { title: 'حذف حسابك — lifeOS', heading: 'حذف حسابك في lifeOS', navLabel: 'حذف حسابك' },
};

const NAV_PAGES: LegalPage[] = ['privacy', 'terms', 'delete-account'];

/** Public pages (no sign-in): /privacy, /terms and /delete-account. Their URLs go in Google Console and Play Console. */
export default function Legal({ page }: { page: LegalPage }) {
  const rtl = useUIStore((s) => isRtlLanguage(s.language));
  const setLanguage = useUIStore((s) => s.setLanguage);
  const metaFor = (item: LegalPage) => (rtl ? { ...PAGE_META[item], ...PAGE_META_AR[item] } : PAGE_META[item]);
  const meta = metaFor(page);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = meta.title;
    return () => {
      document.title = prevTitle;
    };
  }, [meta.title]);

  return (
    <main dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'} className="h-dvh select-text overflow-y-auto bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-5 pb-12 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <nav className="flex flex-wrap gap-x-5 text-sm font-medium">
          <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">lifeOS</Link>
          {NAV_PAGES.map((item) => {
            const itemMeta = metaFor(item);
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
          <button
            type="button"
            lang={rtl ? 'en' : 'ar'}
            onClick={() => setLanguage(rtl ? 'en' : 'ar')}
            className="ms-auto inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {rtl ? 'English' : 'العربية'}
          </button>
        </nav>
        <h1 className="pb-4 pt-4 text-3xl font-bold">{meta.heading}</h1>
        {page === 'privacy' && <PrivacyPolicyContent />}
        {page === 'terms' && <TermsOfServiceContent />}
        {page === 'delete-account' && <AccountDeletionContent />}
      </div>
    </main>
  );
}
