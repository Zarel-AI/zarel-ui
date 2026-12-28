// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <RedeemCode> on a tenant's sign-in pages (ADR-0148): the person types the code they were handed —
// no URL carries it — and every refusal of the code is one answer.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { RedeemCode } from '../components/redeem-code.js';
import { DEFAULT_AUTH_MESSAGES_ES } from '../messages.js';
import { SignInRefusal } from '../sign-in-transport.js';
import { renderForm } from './_primitives.js';

const PASSWORD = 'correct-horse-10';

async function fill(code = 'ABCD-EFGH', password = PASSWORD, confirmation = password): Promise<void> {
    await userEvent.type(screen.getByLabelText('Code'), code);
    await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.type(screen.getByLabelText('Confirm password'), confirmation);
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
}

describe('<RedeemCode>', () => {
    it('the account the link named is shown read-only; it sends exactly { name, code, password, passwordConfirmation }', async () => {
        const redeem = vi.fn().mockResolvedValue(undefined);
        renderForm(<RedeemCode transport={{ redeemWithUpstream: vi.fn(), redeem }} name="ana@acme.test" />);
        expect(screen.getByLabelText('Account')).toHaveValue('ana@acme.test');
        expect(screen.getByLabelText('Account')).toHaveAttribute('readonly');
        await fill();
        expect(redeem).toHaveBeenCalledWith({ name: 'ana@acme.test', code: 'ABCD-EFGH', password: PASSWORD, passwordConfirmation: PASSWORD });
    });

    it('with no named account, the person types it', async () => {
        const redeem = vi.fn().mockResolvedValue(undefined);
        renderForm(<RedeemCode transport={{ redeemWithUpstream: vi.fn(), redeem }} />);
        await userEvent.type(screen.getByLabelText('Account'), 'ana@acme.test');
        await fill();
        expect(redeem).toHaveBeenCalledWith(expect.objectContaining({ name: 'ana@acme.test' }));
    });

    it.each([
        ['no code', '', PASSWORD, PASSWORD, 'This code is not valid or has expired.'],
        ['a short password', 'ABCD', 'short', 'short', 'Password must be at least 10 characters.'],
        ['a confirmation that differs', 'ABCD', PASSWORD, `${PASSWORD}!`, 'Passwords do not match.'],
    ])('%s is said here, and nothing is sent', async (_l, code, password, confirmation, said) => {
        const redeem = vi.fn();
        renderForm(<RedeemCode transport={{ redeemWithUpstream: vi.fn(), redeem }} name="ana@acme.test" />);
        if (code === '') {
            await userEvent.type(screen.getByLabelText('Password'), password);
            await userEvent.type(screen.getByLabelText('Confirm password'), confirmation);
            await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
        } else {
            await fill(code, password, confirmation);
        }
        expect(await screen.findByRole('alert')).toHaveTextContent(said);
        expect(redeem).not.toHaveBeenCalled();
    });

    it('every refusal of the code is one answer; an outage is not a refusal', async () => {
        const { unmount } = renderForm(<RedeemCode transport={{ redeemWithUpstream: vi.fn(), redeem: vi.fn().mockRejectedValue(new SignInRefusal('invalid_code')) }} name="ana@acme.test" />);
        await fill();
        expect(await screen.findByRole('alert')).toHaveTextContent('This code is not valid or has expired. Ask for a new one.');
        unmount();
        renderForm(<RedeemCode transport={{ redeemWithUpstream: vi.fn(), redeem: vi.fn().mockRejectedValue(new TypeError('network')) }} name="ana@acme.test" />);
        await fill();
        expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    });
});

describe('<RedeemCode> through an upstream (ADR-0148 D7, D-13)', () => {
    const UPSTREAMS = [{ name: 'zarel', label: 'Zarel' }, { name: 'google', label: 'Google' }];

    it('offers each upstream under the password form, and sends exactly { name, code, upstream } — no password', async () => {
        const redeem = vi.fn();
        const redeemWithUpstream = vi.fn().mockResolvedValue(undefined);
        renderForm(<RedeemCode transport={{ redeem, redeemWithUpstream }} name="ana@acme.test" upstreams={UPSTREAMS} />);
        expect(screen.getByText('Or, instead of choosing a password:')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /^Continue with/ }).map((b) => b.textContent)).toEqual(['Continue with Zarel', 'Continue with Google']);
        await userEvent.type(screen.getByLabelText('Code'), ' ABCD-EFGH ');
        await userEvent.click(screen.getByRole('button', { name: 'Continue with Zarel' }));
        expect(redeemWithUpstream).toHaveBeenCalledWith({ name: 'ana@acme.test', code: 'ABCD-EFGH', upstream: 'zarel' });
        expect(redeem).not.toHaveBeenCalled();
    });

    it('asks for the code before anyone is sent to the upstream', async () => {
        const redeemWithUpstream = vi.fn();
        renderForm(<RedeemCode transport={{ redeem: vi.fn(), redeemWithUpstream }} name="ana@acme.test" upstreams={UPSTREAMS} />);
        await userEvent.click(screen.getByRole('button', { name: 'Continue with Zarel' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('This code is not valid or has expired.');
        expect(redeemWithUpstream).not.toHaveBeenCalled();
    });

    it.each([
        ['invalid_code', 'This code is not valid or has expired. Ask for a new one.'],
        ['reset_needs_password', 'This code replaces a password: choose a new one.'],
        ['upstream_unavailable', 'This way of signing in cannot be reached right now.'],
    ])('a %s refusal is said as what it is', async (code, said) => {
        renderForm(<RedeemCode transport={{ redeem: vi.fn(), redeemWithUpstream: vi.fn().mockRejectedValue(new SignInRefusal(code)) }}
            name="ana@acme.test" upstreams={UPSTREAMS} />);
        await userEvent.type(screen.getByLabelText('Code'), 'ABCD-EFGH');
        await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(said);
    });

    it('in Spanish, and with no upstream nothing is offered', () => {
        const { unmount } = renderForm(<RedeemCode transport={{ redeem: vi.fn(), redeemWithUpstream: vi.fn() }} name="ana@acme.test" upstreams={UPSTREAMS} messages={DEFAULT_AUTH_MESSAGES_ES} />);
        expect(screen.getByText('O, en lugar de elegir una contraseña:')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Continuar con Zarel' })).toBeInTheDocument();
        unmount();
        renderForm(<RedeemCode transport={{ redeem: vi.fn(), redeemWithUpstream: vi.fn() }} name="ana@acme.test" />);
        expect(screen.queryByText('Or, instead of choosing a password:')).toBeNull();
        expect(screen.queryByRole('button', { name: /^Continue with/ })).toBeNull();
    });
});
