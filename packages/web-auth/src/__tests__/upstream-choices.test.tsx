// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <UpstreamChoices> and the `?upstream=` notices (ADR-0148 D7, D8): one button per upstream, in the
// provider's order, named in the page's language; a refusal said as what it is; a code the provider
// never sends says nothing.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { UpstreamChoices } from '../components/upstream-choices.js';
import { upstreamNoticeOf } from '../components/upstream-notice.js';
import { DEFAULT_AUTH_MESSAGES_EN, DEFAULT_AUTH_MESSAGES_ES } from '../messages.js';
import { SignInRefusal } from '../sign-in-transport.js';
import { renderForm } from './_primitives.js';

const UPSTREAMS = [{ name: 'zarel', label: 'Zarel' }, { name: 'google', label: 'Google' }];

describe('<UpstreamChoices>', () => {
    it('one button per upstream, in the order given — the installation\'s first — and a choice starts that one', async () => {
        const upstream = vi.fn().mockResolvedValue(undefined);
        renderForm(<UpstreamChoices transport={{ upstream }} upstreams={UPSTREAMS} />);
        expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Continue with Zarel', 'Continue with Google']);
        await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
        expect(upstream).toHaveBeenCalledWith('google');
        expect(upstream).toHaveBeenCalledTimes(1);
    });

    it('speaks the page\'s language', () => {
        renderForm(<UpstreamChoices transport={{ upstream: vi.fn() }} upstreams={UPSTREAMS} messages={DEFAULT_AUTH_MESSAGES_ES} />);
        expect(screen.getByRole('button', { name: 'Continuar con Zarel' })).toBeInTheDocument();
    });

    it('renders nothing when the application offers no upstream', () => {
        const { container } = renderForm(<UpstreamChoices transport={{ upstream: vi.fn() }} upstreams={[]} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('an upstream that cannot be used now is said so, and the buttons come back; an outage is not that', async () => {
        const { unmount } = renderForm(<UpstreamChoices transport={{ upstream: vi.fn().mockRejectedValue(new SignInRefusal('upstream_unavailable')) }} upstreams={UPSTREAMS} />);
        await userEvent.click(screen.getByRole('button', { name: 'Continue with Zarel' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('This way of signing in cannot be reached right now.');
        expect(screen.getByRole('button', { name: 'Continue with Zarel' })).toBeEnabled();
        unmount();
        renderForm(<UpstreamChoices transport={{ upstream: vi.fn().mockRejectedValue(new TypeError('network')) }} upstreams={UPSTREAMS} />);
        await userEvent.click(screen.getByRole('button', { name: 'Continue with Zarel' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    });
});

describe('upstreamNoticeOf', () => {
    it.each([
        ['no_account', 'You have no account in this application. Ask an administrator of the application for access.'],
        ['declined', DEFAULT_AUTH_MESSAGES_EN.upstreamDeclined],
        ['rejected', DEFAULT_AUTH_MESSAGES_EN.upstreamRejected],
        ['unavailable', DEFAULT_AUTH_MESSAGES_EN.upstreamUnavailable],
        ['expired', DEFAULT_AUTH_MESSAGES_EN.upstreamExpired],
        ['already_linked', DEFAULT_AUTH_MESSAGES_EN.upstreamAlreadyLinked],
        ['invalid_code', DEFAULT_AUTH_MESSAGES_EN.redeemError],
    ])('%s has its words', (code, said) => {
        expect(upstreamNoticeOf(code, DEFAULT_AUTH_MESSAGES_EN)).toBe(said);
    });

    it('says no_account in Spanish as the application\'s, never anyone else\'s', () => {
        expect(upstreamNoticeOf('no_account', DEFAULT_AUTH_MESSAGES_ES))
            .toBe('No tenés una cuenta en esta aplicación. Pedile acceso a un administrador de la aplicación.');
    });

    it.each([[null], ['linked'], ['constructor'], ['toString'], ['']])('%s is not a sign-in page\'s code: nothing is said', (code) => {
        expect(upstreamNoticeOf(code, DEFAULT_AUTH_MESSAGES_EN)).toBeNull();
    });
});
