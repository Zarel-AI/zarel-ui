// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Login> on a tenant's sign-in pages (ADR-0148 D6): the page's transport signs the person in.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Login } from '../components/login.js';
import { SignInRefusal } from '../sign-in-transport.js';
import { renderForm } from './_primitives.js';

describe('<Login>', () => {
    it('signs in with the identifier and password typed, the hinted identifier filled in', async () => {
        const signIn = vi.fn().mockResolvedValue(undefined);
        renderForm(<Login transport={{ signIn }} identifier="alice@acme.test" />);
        expect(screen.getByLabelText('Username or email')).toHaveValue('alice@acme.test');

        await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-10');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

        expect(signIn).toHaveBeenCalledWith({ identifier: 'alice@acme.test', password: 'correct-horse-10' });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('a refusal of who the person is reads as invalid credentials, and nothing more', async () => {
        renderForm(<Login transport={{ signIn: vi.fn().mockRejectedValue(new SignInRefusal('invalid_credentials')) }} />);
        await userEvent.type(screen.getByLabelText('Username or email'), 'ghost');
        await userEvent.type(screen.getByLabelText('Password'), 'whatever-10x');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials.');
    });

    // Found in review: every failure read as wrong credentials, so an outage told an owner their
    // correct password was wrong.
    it.each([
        ['an unknown refusal', new SignInRefusal('unavailable')],
        ['a thrown error', new TypeError('network')],
    ])('%s says something went wrong, not that the credentials are', async (_l, thrown) => {
        renderForm(<Login transport={{ signIn: vi.fn().mockRejectedValue(thrown) }} />);
        await userEvent.type(screen.getByLabelText('Username or email'), 'alice');
        await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-10');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
    });

    it('a sign-in that expired says so', async () => {
        renderForm(<Login transport={{ signIn: vi.fn().mockRejectedValue(new SignInRefusal('expired')) }} />);
        await userEvent.type(screen.getByLabelText('Username or email'), 'alice');
        await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-10');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('This sign-in has expired.');
    });

    it('an empty field is refused as credentials, without asking the server', async () => {
        const signIn = vi.fn();
        renderForm(<Login transport={{ signIn }} />);
        await userEvent.type(screen.getByLabelText('Username or email'), '   ');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials.');
        expect(signIn).not.toHaveBeenCalled();
    });
});

describe('<Login> — a locked identifier (ADR-0148 D6)', () => {
    it('is told how long, in minutes, and that recovering access is possible', async () => {
        const signIn = vi.fn().mockRejectedValue(new SignInRefusal('identifier_locked', undefined, 900));
        renderForm(<Login transport={{ signIn }} />);
        await userEvent.type(screen.getByLabelText('Username or email'), 'ana');
        await userEvent.type(screen.getByLabelText('Password'), 'anything long');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts. Try again in 15 minutes, or recover access.');
    });
});
