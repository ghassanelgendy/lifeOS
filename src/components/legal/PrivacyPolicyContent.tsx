import { DELETION_SECTIONS, POLICY_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS, TERMS_UPDATED, type LegalSection } from '../../lib/legal';
import { DELETION_SECTIONS_AR, POLICY_UPDATED_AR, PRIVACY_SECTIONS_AR, TERMS_SECTIONS_AR, TERMS_UPDATED_AR } from '../../lib/legalAr';
import { isRtlLanguage } from '../../lib/i18n/types';
import { useUIStore } from '../../stores/useUIStore';

export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section.heading}>
          <h2 className="text-lg font-semibold">{section.heading}</h2>
          {section.paragraphs?.map((text) => (
            <p key={text} className="pt-2 text-sm leading-relaxed">{text}</p>
          ))}
          {section.items && (
            <ul className="list-disc space-y-1 ps-5 pt-2 text-sm leading-relaxed">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

/** A legal document in the app's language: Arabic right-to-left, otherwise English. */
function LegalDocument({ en, ar }: { en: LegalDoc; ar: LegalDoc }) {
  const rtl = useUIStore((s) => isRtlLanguage(s.language));
  const { sections, updated } = rtl ? ar : en;
  return (
    <div dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'}>
      {updated && (
        <p className="pb-4 text-sm text-muted-foreground">
          {rtl ? 'آخر تحديث' : 'Last updated'} {updated}
        </p>
      )}
      <LegalSections sections={sections} />
    </div>
  );
}

interface LegalDoc {
  sections: LegalSection[];
  updated?: string;
}

export function PrivacyPolicyContent() {
  return (
    <LegalDocument
      en={{ sections: PRIVACY_SECTIONS, updated: POLICY_UPDATED }}
      ar={{ sections: PRIVACY_SECTIONS_AR, updated: POLICY_UPDATED_AR }}
    />
  );
}

export function TermsOfServiceContent() {
  return (
    <LegalDocument
      en={{ sections: TERMS_SECTIONS, updated: TERMS_UPDATED }}
      ar={{ sections: TERMS_SECTIONS_AR, updated: TERMS_UPDATED_AR }}
    />
  );
}

export function AccountDeletionContent() {
  return <LegalDocument en={{ sections: DELETION_SECTIONS }} ar={{ sections: DELETION_SECTIONS_AR }} />;
}
