import { Link } from 'react-router-dom';
import { LegalSections, PrivacyPolicyContent } from '../components/legal/PrivacyPolicyContent';
import { DELETION_SECTIONS } from '../lib/legal';

/** Public pages (no sign-in): /privacy and /delete-account. Their URLs go in Play Console. */
export default function Legal({ page }: { page: 'privacy' | 'delete-account' }) {
  return (
    <main dir="ltr" lang="en" className="h-dvh select-text overflow-y-auto bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-5 pb-12 pt-[calc(1.5rem+env(safe-area-inset-top))]">
        <nav className="flex gap-5 text-sm font-medium">
          <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">lifeOS</Link>
          <Link
            to={page === 'privacy' ? '/delete-account' : '/privacy'}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {page === 'privacy' ? 'Delete your account' : 'Privacy policy'}
          </Link>
        </nav>
        <h1 className="pb-4 pt-4 text-3xl font-bold">
          {page === 'privacy' ? 'lifeOS privacy policy' : 'Delete your lifeOS account'}
        </h1>
        {page === 'privacy' ? <PrivacyPolicyContent /> : <LegalSections sections={DELETION_SECTIONS} />}
      </div>
    </main>
  );
}
