// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <AuthFrame> — the one frame the Desk's and the Dashboard's signed-out entry sit in (ADR-0147 D4).

import { render, screen } from '@testing-library/react';
import { AuthFrame } from '../components/auth-frame';
import { DEFAULT_AUTH_MESSAGES_EN, DEFAULT_AUTH_MESSAGES_ES } from '../messages';

describe('<AuthFrame>', () => {
    it('marks the surface with its name, headed by the sign-in heading, over the form', () => {
        render(<AuthFrame name="Zarel Dashboard" heading={DEFAULT_AUTH_MESSAGES_ES.signInHeading}><form aria-label="form" /></AuthFrame>);
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Zarel Dashboard');
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Iniciar sesión');
        expect(screen.getByRole('form', { name: 'form' })).toBeInTheDocument();
        expect(screen.queryByRole('img')).toBeNull();
    });

    it('a logo replaces the name as the mark, and keeps the name as its text', () => {
        render(<AuthFrame name="Acme" logoUrl="/logo.svg" heading={DEFAULT_AUTH_MESSAGES_EN.signInHeading}>x</AuthFrame>);
        expect(screen.getByRole('img', { name: 'Acme' })).toHaveAttribute('src', '/logo.svg');
        expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Sign in');
    });
});
