// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// <AccountPage> (ADR-0148 D6, D7): a person's recovery methods, password, linked accounts and
// sessions, through the account API; a locked identifier is told how long; ending every session
// hands back to the host.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { AccountPage } from '../components/account-page.js';
import { AccountRefusal, type AccountApi, type AccountMe } from '../account-api.js';
import { renderForm } from './_primitives.js';

const ME: AccountMe = { name: 'ana@acme.test', locale: 'en', language: '', password: true, upstreams: [], recovery: { enabled: true, kinds: ['email'] }, returnTo: null, branding: { displayName: 'Acme', logoUrl: null, accentColor: null } };

function api(over: Partial<AccountApi> = {}): AccountApi {
    return {
        me: vi.fn().mockResolvedValue(ME),
        methods: vi.fn().mockResolvedValue([{ id: 1, kind: 'email', hint: 'a•••@a•••.test', verified: false }]),
        addMethod: vi.fn().mockResolvedValue({ id: 2, kind: 'email', hint: 'b•••', verified: false }),
        verifyMethod: vi.fn().mockResolvedValue(undefined),
        resendCode: vi.fn().mockResolvedValue(undefined),
        removeMethod: vi.fn().mockResolvedValue(undefined),
        changePassword: vi.fn().mockResolvedValue(undefined),
        setLanguage: vi.fn().mockResolvedValue(undefined),
        sessions: vi.fn().mockResolvedValue([
            { id: 'h1', current: true, userAgent: 'Firefox', signedInAt: null, lastUsedAt: null },
            { id: 'h2', current: false, userAgent: null, signedInAt: null, lastUsedAt: null },
        ]),
        endSession: vi.fn().mockResolvedValue(undefined),
        endAllSessions: vi.fn().mockResolvedValue(undefined),
        consents: vi.fn().mockResolvedValue([{ id: 'c1', clientName: 'Claude', grantedAt: '2026-10-15T12:00:00.000Z' }]),
        revokeConsent: vi.fn().mockResolvedValue(undefined),
        linkUpstream: vi.fn().mockResolvedValue('https://accounts.id.zarel.local/oidc/auth?client_id=app-acme'),
        reauthUpstream: vi.fn().mockResolvedValue('https://accounts.id.zarel.local/oidc/auth?client_id=app-acme&max_age=0'),
        unlinkUpstream: vi.fn().mockResolvedValue(undefined),
        ...over,
    };
}

describe('<AccountPage>', () => {
    it('declares the language the person is addressed in, and withdraws it', async () => {
        const a = api();
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        const select = screen.getByLabelText('The language we address you in');
        expect(select).toHaveValue('');
        await userEvent.selectOptions(select, 'es');
        expect(a.setLanguage).toHaveBeenCalledWith('es');
        expect(await screen.findByText('Saved.')).toBeInTheDocument();
        await userEvent.selectOptions(select, '');
        expect(a.setLanguage).toHaveBeenLastCalledWith('');
    });

    it('lists methods with their masked hint, adds and verifies one', async () => {
        const a = api();
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(await screen.findByText('a•••@a•••.test')).toBeInTheDocument();
        expect(screen.getByText('Not verified yet')).toBeInTheDocument();
        await userEvent.type(screen.getByLabelText('Code we sent'), '123456');
        await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
        expect(a.verifyMethod).toHaveBeenCalledWith(1, '123456');
        await userEvent.type(screen.getByLabelText('Email'), 'b@acme.test');
        // Adding a way to recover the account asks the current password, as changing it does.
        expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
        await userEvent.type(screen.getByLabelText('Your current password'), 'my current password');
        await userEvent.click(screen.getByRole('button', { name: 'Add' }));
        expect(a.addMethod).toHaveBeenCalledWith('email', 'b@acme.test', 'my current password');
    });

    it('removes a method only with the current password, as adding one asks', async () => {
        const a = api({ removeMethod: vi.fn().mockRejectedValueOnce(new AccountRefusal('invalid_credentials')).mockResolvedValue(undefined) });
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        const row = (await screen.findByText('a•••@a•••.test')).closest('li')!;
        const remove = within(row as HTMLElement).getByRole('button', { name: 'Remove' });
        expect(remove).toBeDisabled();
        await userEvent.type(screen.getByLabelText('Your current password'), 'not it');
        await userEvent.click(remove);
        expect(await screen.findByRole('alert')).toHaveTextContent('The current password is not right.');
        await userEvent.clear(screen.getByLabelText('Your current password'));
        await userEvent.type(screen.getByLabelText('Your current password'), 'my current password');
        await userEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Remove' }));
        expect(a.removeMethod).toHaveBeenLastCalledWith(1, 'my current password');
    });

    it('says when an address was sent its hour\'s codes, and when the person holds five methods', async () => {
        const a = api({
            resendCode: vi.fn().mockRejectedValue(new AccountRefusal('too_many_codes')),
            addMethod: vi.fn().mockRejectedValue(new AccountRefusal('too_many_methods')),
        });
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        await screen.findByText('a•••@a•••.test');
        await userEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('We already sent this address several codes. Try again in an hour.');
        await userEvent.type(screen.getByLabelText('Email'), 'c@acme.test');
        await userEvent.type(screen.getByLabelText('Your current password'), 'my current password');
        await userEvent.click(screen.getByRole('button', { name: 'Add' }));
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('You already have five ways to recover access. Remove one to add another.'));
    });

    it('says when the application recovers access through its administrators', () => {
        renderForm(<AccountPage api={api()} me={{ ...ME, recovery: { enabled: false, kinds: [] } }} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(screen.getByText('This application recovers access through its administrators.')).toBeInTheDocument();
    });

    it('changes the password, and tells a locked identifier how long', async () => {
        const a = api({ changePassword: vi.fn().mockRejectedValueOnce(new AccountRefusal('identifier_locked', 1800)).mockResolvedValue(undefined) });
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        await userEvent.type(screen.getByLabelText('Current password'), 'old password!!');
        await userEvent.type(screen.getByLabelText('New password'), 'a new password!');
        await userEvent.type(screen.getAllByLabelText('Confirm password')[0]!, 'a new password!');
        await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 30 minutes');
        await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
        expect(await screen.findByRole('status')).toHaveTextContent('Your password changed.');
    });

    it('lists the apps with access to the account, and takes one\'s access away (ADR-0148 phase 5, D-7)', async () => {
        const a = api();
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(await screen.findByRole('heading', { name: 'Apps with access to your account' })).toBeInTheDocument();
        expect(await screen.findByText('Claude')).toBeInTheDocument();
        vi.mocked(a.consents).mockResolvedValue([]);
        await userEvent.click(screen.getByRole('button', { name: 'Remove access' }));
        expect(a.revokeConsent).toHaveBeenCalledWith('c1');
        expect(await screen.findByText('No app has access to your account.')).toBeInTheDocument();
    });

    it('ends another session, and every one — then hands back to the host', async () => {
        const onSignedOut = vi.fn();
        const a = api();
        renderForm(<AccountPage api={a} me={ME} navigate={vi.fn()} upstreamNotice={null} onSignedOut={onSignedOut} />);
        await screen.findByText('Unknown browser');
        await userEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(a.endSession).toHaveBeenCalledWith('h2');
        await userEvent.click(screen.getByRole('button', { name: 'Close every session' }));
        await waitFor(() => expect(onSignedOut).toHaveBeenCalled());
    });
});

describe('<AccountPage> — linked accounts (ADR-0148 D7)', () => {
    const LINKED_AT = '2026-10-15T12:00:00.000Z';
    const WITH_LINKS: AccountMe = {
        ...ME,
        upstreams: [{ name: 'zarel', label: 'Zarel', linkedAt: LINKED_AT }, { name: 'google', label: 'Google', linkedAt: null }],
    };
    const LINKS_ONLY: AccountMe = { ...WITH_LINKS, password: false, recovery: { enabled: false, kinds: [] } };
    const rowOf = (label: string): HTMLElement => screen.getAllByTestId('linked-account').find((li) => li.textContent?.includes(label) === true)!;
    const PROOF_LABEL = 'Your current password, to link or remove an account';

    it('lists each upstream the application offers, linked since when or not, and links one with the current password', async () => {
        const a = api();
        const navigate = vi.fn();
        renderForm(<AccountPage api={a} me={WITH_LINKS} navigate={navigate} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(screen.getByRole('heading', { name: 'Linked accounts' })).toBeInTheDocument();
        expect(rowOf('Zarel')).toHaveTextContent(`Linked on ${new Date(LINKED_AT).toLocaleDateString('en')}`);
        expect(rowOf('Google')).toHaveTextContent('Not linked');
        expect(within(rowOf('Zarel')).queryByRole('button', { name: 'Link' })).toBeNull();
        const link = within(rowOf('Google')).getByRole('button', { name: 'Link' });
        // The fresh proof first: a session alone never plants a way in.
        expect(link).toBeDisabled();
        await userEvent.type(screen.getByLabelText(PROOF_LABEL), 'my current password');
        await userEvent.click(link);
        expect(a.linkUpstream).toHaveBeenCalledWith('google', 'my current password');
        await waitFor(() => expect(navigate).toHaveBeenCalledWith('https://accounts.id.zarel.local/oidc/auth?client_id=app-acme'));
    });

    it('removes a link with the current password, and lists what the provider then says', async () => {
        const after: AccountMe = { ...WITH_LINKS, upstreams: [{ name: 'zarel', label: 'Zarel', linkedAt: null }, { name: 'google', label: 'Google', linkedAt: null }] };
        const a = api({ me: vi.fn().mockResolvedValue(after) });
        renderForm(<AccountPage api={a} me={WITH_LINKS} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        await userEvent.type(screen.getByLabelText(PROOF_LABEL), 'my current password');
        await userEvent.click(within(rowOf('Zarel')).getByRole('button', { name: 'Remove' }));
        expect(a.unlinkUpstream).toHaveBeenCalledWith('zarel', 'my current password');
        expect(await screen.findByRole('status')).toHaveTextContent('The account was removed.');
        expect(rowOf('Zarel')).toHaveTextContent('Not linked');
    });

    it('a removal that ended this very session hands back to the host', async () => {
        const onSignedOut = vi.fn();
        const a = api({ me: vi.fn().mockRejectedValue(new AccountRefusal('not_signed_in')) });
        renderForm(<AccountPage api={a} me={WITH_LINKS} navigate={vi.fn()} upstreamNotice={null} onSignedOut={onSignedOut} />);
        await userEvent.type(screen.getByLabelText(PROOF_LABEL), 'my current password');
        await userEvent.click(within(rowOf('Zarel')).getByRole('button', { name: 'Remove' }));
        await waitFor(() => expect(onSignedOut).toHaveBeenCalled());
    });

    it.each([
        ['invalid_credentials', 'The current password is not right.'],
        ['identifier_locked', 'Try again in 10 minutes'],
        ['already_linked', 'That account is already linked to a person in this application.'],
        ['upstream_unavailable', 'This way of signing in cannot be reached right now.'],
        ['unavailable', 'Something went wrong.'],
    ])('a %s refusal of a link is said as what it is, and the browser stays', async (code, said) => {
        const navigate = vi.fn();
        renderForm(<AccountPage api={api({ linkUpstream: vi.fn().mockRejectedValue(new AccountRefusal(code, 600)) })} me={WITH_LINKS}
            navigate={navigate} upstreamNotice={null} onSignedOut={vi.fn()} />);
        await userEvent.type(screen.getByLabelText(PROOF_LABEL), 'my current password');
        await userEvent.click(within(rowOf('Google')).getByRole('button', { name: 'Link' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(said);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('a person with no password: no password change, no recovery methods, and the line that says why', () => {
        const { unmount } = renderForm(<AccountPage api={api()} me={LINKS_ONLY} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(screen.getByText('You sign in with a linked account: you have no password in this application.')).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Change your password' })).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Ways to recover access' })).toBeNull();
        expect(screen.queryByLabelText('Current password')).toBeNull();
        expect(screen.queryByLabelText(PROOF_LABEL)).toBeNull();
        unmount();
        // The control: a person with a password sees both sections, and not the line.
        renderForm(<AccountPage api={api()} me={WITH_LINKS} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(screen.getByRole('heading', { name: 'Change your password' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Ways to recover access' })).toBeInTheDocument();
        expect(screen.queryByText('You sign in with a linked account: you have no password in this application.')).toBeNull();
    });

    it('a person with no password confirms it is them through their own link, which the browser follows', async () => {
        const a = api();
        const navigate = vi.fn();
        renderForm(<AccountPage api={a} me={LINKS_ONLY} navigate={navigate} upstreamNotice={null} onSignedOut={vi.fn()} />);
        expect(within(rowOf('Google')).queryByRole('button', { name: 'Confirm with Google' })).toBeNull();
        await userEvent.click(within(rowOf('Zarel')).getByRole('button', { name: 'Confirm with Zarel' }));
        expect(a.reauthUpstream).toHaveBeenCalledWith('zarel');
        await waitFor(() => expect(navigate).toHaveBeenCalledWith('https://accounts.id.zarel.local/oidc/auth?client_id=app-acme&max_age=0'));
    });

    it('a person with no password sends no proof: refused until they confirm, and their only way in is never removed', async () => {
        const a = api({
            linkUpstream: vi.fn().mockRejectedValue(new AccountRefusal('reauth_required')),
            unlinkUpstream: vi.fn().mockRejectedValue(new AccountRefusal('only_way_in')),
        });
        renderForm(<AccountPage api={a} me={LINKS_ONLY} navigate={vi.fn()} upstreamNotice={null} onSignedOut={vi.fn()} />);
        await userEvent.click(within(rowOf('Google')).getByRole('button', { name: 'Link' }));
        expect(a.linkUpstream).toHaveBeenCalledWith('google', null);
        expect(await screen.findByRole('alert')).toHaveTextContent('First confirm it is you with one of your linked accounts.');
        await userEvent.click(within(rowOf('Zarel')).getByRole('button', { name: 'Remove' }));
        expect(a.unlinkUpstream).toHaveBeenCalledWith('zarel', null);
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('It is your only way in: link another account before removing it.'));
    });

    it.each([
        ['linked', 'status', 'The account is linked.'],
        ['reauthenticated', 'status', 'You confirmed it is you.'],
        ['already_linked', 'alert', 'That account is already linked to a person in this application.'],
        ['expired', 'alert', 'That sign-in took too long.'],
        ['rejected', 'alert', 'We couldn\'t verify that sign-in.'],
        ['declined', 'alert', 'The sign-in was cancelled.'],
        ['unavailable', 'alert', 'This way of signing in cannot be reached right now.'],
    ] as const)('back from the upstream with ?upstream=%s, the page says so', (code, role, said) => {
        renderForm(<AccountPage api={api()} me={WITH_LINKS} navigate={vi.fn()} upstreamNotice={code} onSignedOut={vi.fn()} />);
        expect(screen.getByRole(role)).toHaveTextContent(said);
    });

    it('a notice code the provider never sends says nothing, and an application offering no upstream shows no section', () => {
        renderForm(<AccountPage api={api()} me={ME} navigate={vi.fn()} upstreamNotice="constructor" onSignedOut={vi.fn()} />);
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.queryByRole('status')).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Linked accounts' })).toBeNull();
    });
});
