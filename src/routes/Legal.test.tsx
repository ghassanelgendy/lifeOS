import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DELETION_SECTIONS,
  POLICY_UPDATED,
  PRIVACY_CONTACT_EMAIL,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
  TERMS_UPDATED,
  type LegalSection,
} from '../lib/legal';
import { DELETION_SECTIONS_AR, PRIVACY_SECTIONS_AR, TERMS_SECTIONS_AR } from '../lib/legalAr';
import Legal from './Legal';

describe('Legal page', () => {
  afterEach(cleanup);

  it('renders the terms of service page with navigation links and title', () => {
    render(
      <MemoryRouter>
        <Legal page="terms" />
      </MemoryRouter>,
    );

    expect(document.title).toBe('Terms of service — lifeOS');
    expect(screen.getByRole('heading', { level: 1, name: 'lifeOS terms of service' })).toBeInTheDocument();
    expect(screen.getByText(`Last updated ${TERMS_UPDATED}`)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(PRIVACY_CONTACT_EMAIL))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Delete your account' })).toHaveAttribute('href', '/delete-account');
    expect(screen.getByRole('link', { name: 'Terms of service' })).toHaveAttribute('aria-current', 'page');
  });

  it('renders the updated privacy policy with Google Sign-In and media disclosures', () => {
    render(
      <MemoryRouter>
        <Legal page="privacy" />
      </MemoryRouter>,
    );

    expect(document.title).toBe('Privacy policy — lifeOS');
    expect(screen.getByRole('heading', { level: 1, name: 'lifeOS privacy policy' })).toBeInTheDocument();
    expect(screen.getByText(`Last updated ${POLICY_UPDATED}`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Google Sign-In' })).toBeInTheDocument();
    expect(screen.getByText(/EveryAyah/)).toBeInTheDocument();
    expect(screen.getByText(/free-exercise-db/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Terms of service' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Delete your account' })).toHaveAttribute('href', '/delete-account');
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows every page in Arabic, right-to-left, after switching language', () => {
    const pages = [
      ['privacy', 'سياسة الخصوصية في lifeOS', PRIVACY_SECTIONS_AR, PRIVACY_SECTIONS],
      ['terms', 'شروط الخدمة في lifeOS', TERMS_SECTIONS_AR, TERMS_SECTIONS],
      ['delete-account', 'حذف حسابك في lifeOS', DELETION_SECTIONS_AR, DELETION_SECTIONS],
    ] as const;
    for (const [page, heading, arabic, english] of pages) {
      // Same shape in both languages, so a section cannot go missing from one of them.
      const shape = (sections: readonly LegalSection[]) =>
        sections.map((s) => [s.paragraphs?.length ?? 0, s.items?.length ?? 0]);
      expect(shape(arabic)).toEqual(shape(english));

      render(
        <MemoryRouter>
          <Legal page={page} />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
      expect(screen.getByRole('main')).toHaveAttribute('dir', 'rtl');
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: arabic[0].heading })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'English' }));
      expect(screen.getByRole('main')).toHaveAttribute('dir', 'ltr');
      cleanup();
    }
  });

  it('renders the account deletion page with privacy and terms links', () => {
    render(
      <MemoryRouter>
        <Legal page="delete-account" />
      </MemoryRouter>,
    );

    expect(document.title).toBe('Delete your account — lifeOS');
    expect(screen.getByRole('heading', { level: 1, name: 'Delete your lifeOS account' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Terms of service' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Delete your account' })).toHaveAttribute('aria-current', 'page');
  });
});
