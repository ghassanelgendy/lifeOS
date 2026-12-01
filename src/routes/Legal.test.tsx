import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { POLICY_UPDATED, PRIVACY_CONTACT_EMAIL, TERMS_UPDATED } from '../lib/legal';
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
