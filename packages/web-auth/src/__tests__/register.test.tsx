// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Register> on a tenant's sign-in pages (ADR-0148 decision C): the tenant's form, the tenant's
// agreement, and refusals said in the page's words.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Register } from '../components/register.js';
import { DEFAULT_AUTH_MESSAGES_EN, DEFAULT_AUTH_MESSAGES_ES } from '../messages.js';
import { SignInRefusal, type RegistrationFieldDef } from '../sign-in-transport.js';
import { renderForm } from './_primitives.js';

const FIELDS: RegistrationFieldDef[] = [
    { name: 'name', label: 'Email', type: 'email', required: true, is_unique: true },
    { name: 'full_name', label: 'Full name', type: 'string', required: false, is_unique: false },
];
const PASSWORD = 'correct-horse-10';

async function fill(password = PASSWORD, confirmation = password): Promise<void> {
    await userEvent.type(screen.getByLabelText('Email'), 'ana@acme.test');
    await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.type(screen.getByLabelText('Confirm password'), confirmation);
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('<Register>', () => {
    it('renders the tenant\'s fields by their labels and registers with only the fields filled in', async () => {
        const register = vi.fn().mockResolvedValue(undefined);
        renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register }} fields={FIELDS} />);
        expect(screen.getByLabelText('Full name')).toBeInTheDocument();
        await fill();
        expect(register).toHaveBeenCalledWith({ fields: { name: 'ana@acme.test' }, password: PASSWORD, passwordConfirmation: PASSWORD });
    });

    it.each([
        ['a short password', 'short', 'short', 'Password must be at least 10 characters.'],
        ['a password past 72 bytes', 'ñ'.repeat(40), 'ñ'.repeat(40), 'That password is too long.'],
        ['a confirmation that differs', PASSWORD, `${PASSWORD}!`, 'Passwords do not match.'],
    ])('%s is said here, and nothing is sent', async (_l, password, confirmation, said) => {
        const register = vi.fn();
        renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register }} fields={FIELDS} />);
        await fill(password, confirmation);
        expect(await screen.findByRole('alert')).toHaveTextContent(said);
        expect(register).not.toHaveBeenCalled();
    });

    it.each([
        ['name_taken', 'Email: That value is already taken.'],
        ['invalid_fields', 'Email: Check this value.'],
    ])('a %s refusal names the field by its label', async (code, said) => {
        renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register: vi.fn().mockRejectedValue(new SignInRefusal(code, 'name')) }} fields={FIELDS} />);
        await fill();
        expect(await screen.findByRole('alert')).toHaveTextContent(said);
        expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    });

    it('ties the password\'s rule to its field, so a screen reader reads them together', () => {
        renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn() }} fields={[]} messages={DEFAULT_AUTH_MESSAGES_ES} />);
        const password = screen.getByLabelText('Contraseña');
        const hint = screen.getByText(DEFAULT_AUTH_MESSAGES_ES.passwordHint);
        expect(password).toHaveAttribute('aria-describedby', hint.id);
    });

    it('a closed registration, and an outage, are said as what they are', async () => {
        const { unmount } = renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register: vi.fn().mockRejectedValue(new SignInRefusal('registration_disabled')) }} fields={FIELDS} />);
        await fill();
        expect(await screen.findByRole('alert')).toHaveTextContent('Registration is not available.');
        unmount();
        renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register: vi.fn().mockRejectedValue(new TypeError('network')) }} fields={FIELDS} />);
        await fill();
        expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    });

    it('shows the tenant\'s agreement with its own links, and none when it declares none', () => {
        const { unmount } = renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register: vi.fn() }} fields={FIELDS} messages={DEFAULT_AUTH_MESSAGES_ES}
            agreement={{ termsUrl: 'https://acme.example/terms', privacyUrl: 'https://acme.example/privacy' }} />);
        const terms = screen.getByRole('link', { name: 'los Términos de servicio' });
        expect(terms).toHaveAttribute('href', 'https://acme.example/terms');
        expect(within(terms.parentElement!).getByRole('link', { name: 'la Política de privacidad' })).toHaveAttribute('href', 'https://acme.example/privacy');
        expect(terms.parentElement).toHaveTextContent('Al crear tu cuenta aceptás los Términos de servicio y la Política de privacidad.');
        unmount();
        renderForm(<Register transport={{ registerWithUpstream: vi.fn(), register: vi.fn() }} fields={FIELDS} agreement={{ termsUrl: null, privacyUrl: null }} />);
        expect(screen.queryByRole('link')).toBeNull();
    });
});

describe('<Register> through an upstream (ADR-0148 D7)', () => {
    const WITH_EMAIL: RegistrationFieldDef[] = [
        { name: 'name', label: 'Username', type: 'string', required: true, is_unique: true },
        { name: 'email', label: 'Email address', type: 'email', required: false, is_unique: false },
        { name: 'full_name', label: 'Full name', type: 'string', required: false, is_unique: false },
    ];

    it('asks no password, says which upstream, prefills what it reported, and sends exactly { fields }', async () => {
        const register = vi.fn();
        const registerWithUpstream = vi.fn().mockResolvedValue(undefined);
        renderForm(<Register transport={{ register, registerWithUpstream }} fields={WITH_EMAIL}
            upstream={{ label: 'Zarel', prefill: { email: 'ana@acme.test', preferredUsername: 'ana' } }} />);
        expect(screen.getByText('Complete your details to sign in with Zarel.')).toBeInTheDocument();
        expect(screen.queryByLabelText('Password')).toBeNull();
        expect(screen.queryByLabelText('Confirm password')).toBeNull();
        expect(document.querySelector('input[type="password"]')).toBeNull();
        expect(screen.getByLabelText('Username')).toHaveValue('ana');
        expect(screen.getByLabelText('Email address')).toHaveValue('ana@acme.test');
        expect(screen.getByLabelText('Full name')).toHaveValue('');
        await userEvent.type(screen.getByLabelText('Full name'), 'Ana Pérez');
        await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
        expect(registerWithUpstream).toHaveBeenCalledWith({ fields: { name: 'ana', email: 'ana@acme.test', full_name: 'Ana Pérez' } });
        expect(register).not.toHaveBeenCalled();
    });

    it('with no username reported, the record\'s name is the email; with nothing reported, nothing is filled', async () => {
        const { unmount } = renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn() }} fields={WITH_EMAIL}
            upstream={{ label: 'Google', prefill: { email: 'ana@acme.test' } }} />);
        expect(screen.getByLabelText('Username')).toHaveValue('ana@acme.test');
        unmount();
        renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn() }} fields={WITH_EMAIL} upstream={{ label: 'Zarel', prefill: {} }} />);
        expect(screen.getByLabelText('Username')).toHaveValue('');
        expect(screen.getByLabelText('Email address')).toHaveValue('');
    });

    it('an identity already linked to someone here has its own words; a taken value still names its field', async () => {
        const { unmount } = renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn().mockRejectedValue(new SignInRefusal('already_linked')) }}
            fields={WITH_EMAIL} upstream={{ label: 'Zarel', prefill: { preferredUsername: 'ana' } }} />);
        await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('That account is already linked to a person in this application.');
        unmount();
        renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn().mockRejectedValue(new SignInRefusal('name_taken', 'name')) }}
            fields={WITH_EMAIL} upstream={{ label: 'Zarel', prefill: { preferredUsername: 'ana' } }} />);
        await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Username: That value is already taken.');
    });

    it('a registration whose upstream round trip is over says to start again', async () => {
        renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn().mockRejectedValue(new SignInRefusal('upstream_expired')) }}
            fields={WITH_EMAIL} upstream={{ label: 'Zarel', prefill: { preferredUsername: 'ana' } }} />);
        await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(DEFAULT_AUTH_MESSAGES_EN.upstreamExpired);
    });

    it('in Spanish, the line names the upstream in the page\'s words', () => {
        renderForm(<Register transport={{ register: vi.fn(), registerWithUpstream: vi.fn() }} fields={WITH_EMAIL} messages={DEFAULT_AUTH_MESSAGES_ES}
            upstream={{ label: 'Zarel', prefill: {} }} />);
        expect(screen.getByText('Completá tus datos para entrar con Zarel.')).toBeInTheDocument();
    });
});
