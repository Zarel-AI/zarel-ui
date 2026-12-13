// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What the account page asks of the tenant's identity provider (ADR-0148 D6) — the contract a host
// implements over `/account/api` (the sign-in pages do, on the identity host). A refusal is an
// `AccountRefusal` with the server's stable code; anything else — the service down, an answer not
// recognised — is `unavailable`, never a refusal of the person.

/** An upstream the application offers, and when this person linked it (null: not linked). */
export interface AccountUpstream {
    readonly name: string;
    readonly label: string;
    /** An ISO 8601 instant, or null. */
    readonly linkedAt: string | null;
}

export interface AccountMe {
    readonly name: string;
    readonly locale: 'es' | 'en';
    /** The language the person declared to their identity; '' when none. */
    readonly language: '' | 'es' | 'en';
    /**
     * Whether the person holds a password. One who signs in through linked accounts
     * alone is offered no password change and no recovery method.
     */
    readonly password: boolean;
    readonly upstreams: readonly AccountUpstream[];
    readonly recovery: { readonly enabled: boolean; readonly kinds: readonly string[] };
    readonly returnTo: string | null;
    readonly branding: { readonly displayName: string; readonly logoUrl: string | null; readonly accentColor: string | null };
}

export interface AccountMethod {
    readonly id: number;
    readonly kind: string;
    readonly hint: string;
    readonly verified: boolean;
}

export interface AccountSessionView {
    readonly id: string;
    readonly current: boolean;
    readonly userAgent: string | null;
    readonly signedInAt: string | null;
    readonly lastUsedAt: string | null;
}

/** A client (an MCP client, say) the person allowed to act as them in this application. */
export interface AccountConsent {
    /** Its handle on this page. */
    readonly id: string;
    /** What the person saw when they allowed it. */
    readonly clientName: string;
    readonly grantedAt: string;
}

export interface AccountApi {
    me(): Promise<AccountMe>;
    methods(): Promise<readonly AccountMethod[]>;
    /** Adding a way to recover the account asks the current password, as changing it does. */
    addMethod(kind: string, address: string, currentPassword: string): Promise<AccountMethod>;
    verifyMethod(id: number, code: string): Promise<void>;
    resendCode(id: number): Promise<void>;
    /** Removing a way to recover the account asks the current password too: it is a way in. */
    removeMethod(id: number, currentPassword: string): Promise<void>;
    changePassword(currentPassword: string, password: string, passwordConfirmation: string): Promise<void>;
    /** Declares the language the person is addressed in wherever the application reaches them; '' withdraws it. */
    setLanguage(language: '' | 'es' | 'en'): Promise<void>;
    sessions(): Promise<readonly AccountSessionView[]>;
    endSession(id: string): Promise<void>;
    endAllSessions(): Promise<void>;
    /** The clients the person allowed to act as them. */
    consents(): Promise<readonly AccountConsent[]>;
    /** Takes a client's access away: its consent and every grant it rested on. */
    revokeConsent(id: string): Promise<void>;
    /**
     * Starts linking the upstream `name`, with a fresh proof: the current password for a person who
     * holds one, `null` for one who reauthenticated through their own link moments ago. Resolves to
     * the upstream's authorization request — an absolute `https:` URL the host has already vetted —
     * which the page navigates to; the upstream sends the person back to the account page.
     */
    linkUpstream(name: string, currentPassword: string | null): Promise<string>;
    /** For a person with no password: a fresh sign-in through their own link `name`. Resolves as `linkUpstream`. */
    reauthUpstream(name: string): Promise<string>;
    /** Removes the link to `name`, with the same fresh proof as `linkUpstream`; never the only way in. */
    unlinkUpstream(name: string, currentPassword: string | null): Promise<void>;
}

/**
 * A refusal the account page can say something about: `not_signed_in`, `invalid_code`, … and, for
 * linked accounts, `only_way_in`, `reauth_required`, `already_linked`, `upstream_unavailable`.
 */
export class AccountRefusal extends Error {
    constructor(public readonly code: string, public readonly retryAfterSeconds?: number) {
        super('The account service refused');
        this.name = 'AccountRefusal';
    }
}
