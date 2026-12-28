// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <Recover> (ADR-0148 D6): asking for a code says the same thing whoever asked; the code and a new
// password are then sent with what the person signs in with; refusals read as such.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Recover } from '../components/recover.js';
import { SignInRefusal } from '../sign-in-transport.js';
import { DEFAULT_AUTH_MESSAGES_ES } from '../messages.js';
import { renderForm } from './_primitives.js';

const PASSWORD = 'a brand new password';

describe('<Recover>', () => {
    it('asks for a code, says it is on its way if the account has a method, and redeems it with the identifier', async () => {
        const recover = vi.fn().mockResolvedValue(undefined);
        const recoverRedeem = vi.fn().mockResolvedValue(undefined);
        renderForm(<Recover transport={{ recover, recoverRedeem }} />);
        await userEvent.type(screen.getByLabelText('Username or email'), ' ana@acme.test ');
        await userEvent.click(screen.getByRole('button', { name: 'Send me a code' }));
        expect(recover).toHaveBeenCalledWith('ana@acme.test');
        expect(screen.getByRole('status')).toHaveTextContent('If your account has a recovery method');
        await userEvent.type(screen.getByLabelText('Code'), 'the-code');
        await userEvent.type(screen.getByLabelText('New password'), PASSWORD);
        await userEvent.type(screen.getByLabelText('Confirm password'), PASSWORD);
        await userEvent.click(screen.getByRole('button', { name: 'Save password and sign in' }));
        expect(recoverRedeem).toHaveBeenCalledWith({ identifier: 'ana@acme.test', code: 'the-code', password: PASSWORD, passwordConfirmation: PASSWORD });
    });

    it('a code refused reads as invalid; an application with no recovery sends the person to an administrator', async () => {
        const recover = vi.fn().mockRejectedValue(new SignInRefusal('recovery_disabled'));
        renderForm(<Recover transport={{ recover, recoverRedeem: vi.fn() }} identifier="ana@acme.test" messages={DEFAULT_AUTH_MESSAGES_ES} />);
        await userEvent.click(screen.getByRole('button', { name: 'Mandame un código' }));
        expect(screen.getByRole('alert')).toHaveTextContent('pedile un código a uno de sus administradores');
    });

    it('a wrong code is one answer', async () => {
        const recoverRedeem = vi.fn().mockRejectedValue(new SignInRefusal('invalid_code'));
        renderForm(<Recover transport={{ recover: vi.fn().mockResolvedValue(undefined), recoverRedeem }} identifier="ana@acme.test" />);
        await userEvent.click(screen.getByRole('button', { name: 'Send me a code' }));
        await userEvent.type(screen.getByLabelText('Code'), 'nope');
        await userEvent.type(screen.getByLabelText('New password'), PASSWORD);
        await userEvent.type(screen.getByLabelText('Confirm password'), PASSWORD);
        await userEvent.click(screen.getByRole('button', { name: 'Save password and sign in' }));
        expect(screen.getByRole('alert')).toHaveTextContent('This code is not valid or has expired.');
    });
});
