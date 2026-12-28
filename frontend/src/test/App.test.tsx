import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('CampusPilot Shell & Authentication Flow', () => {
  it('mounts the app and redirects unauthenticated users to the LoginPage', async () => {
    render(<App />);
    // Brand header check
    const brandTitles = await screen.findAllByText(/Campus/i);
    expect(brandTitles.length).toBeGreaterThanOrEqual(1);

    // Login page prompt checks
    expect(screen.getByText(/Sign in to your campus placement preparation/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/College Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password$/i)).toBeInTheDocument();
  });

  it('renders sandboxed Student Demo and Admin Demo preview buttons', async () => {
    render(<App />);

    expect(await screen.findByRole('button', { name: /Student Demo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Admin Demo/i })).toBeInTheDocument();
    expect(screen.getByText(/sample data only/i)).toBeInTheDocument();
  });

  it('renders link to create new student account', async () => {
    render(<App />);
    const registerLink = await screen.findByRole('link', { name: /create an account/i });
    expect(registerLink).toBeInTheDocument();
    expect(registerLink).toHaveAttribute('href', '/register');
  });
});
