import { POLICY_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS, TERMS_UPDATED, type LegalSection } from '../../lib/legal';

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

export function PrivacyPolicyContent() {
  return (
    <div dir="ltr" lang="en">
      <p className="pb-4 text-sm text-muted-foreground">Last updated {POLICY_UPDATED}</p>
      <LegalSections sections={PRIVACY_SECTIONS} />
    </div>
  );
}

export function TermsOfServiceContent() {
  return (
    <div dir="ltr" lang="en">
      <p className="pb-4 text-sm text-muted-foreground">Last updated {TERMS_UPDATED}</p>
      <LegalSections sections={TERMS_SECTIONS} />
    </div>
  );
}
