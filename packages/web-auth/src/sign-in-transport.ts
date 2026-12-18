// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What the sign-in forms (<Login>, <Register>, <RedeemCode>, <UpstreamChoices>) call — the transport
// of the page they are rendered on (ADR-0148 D6, D7). The package ships none: a tenant's sign-in
// pages implement it over their identity provider's interaction API, and each call that succeeds has
// already moved the browser on — to the application, or to an upstream identity provider — so a form
// has nothing to do with a token.

export interface SignInInput {
    readonly identifier: string;
    readonly password: string;
}

export interface RegisterInput {
    readonly fields: Record<string, unknown>;
    readonly password: string;
    readonly passwordConfirmation: string;
}

export interface RedeemInput {
    readonly name: string;
    readonly code: string;
    readonly password: string;
    readonly passwordConfirmation: string;
}

/** A renderable `users` field of the tenant's registration form. */
export interface RegistrationFieldDef {
    readonly name: string;
    /** What the form shows for the field: its contract label in the page's locale. */
    readonly label: string;
    readonly type: string;
    readonly required: boolean;
    readonly is_unique: boolean;
    readonly enum_options?: ReadonlyArray<string>;
}

/** A registration through an upstream identity provider: the tenant's fields and no password. */
export interface UpstreamRegisterInput {
    readonly fields: Record<string, unknown>;
}

/** An invitation redeemed by linking an upstream identity instead of choosing a password. */
export interface UpstreamRedeemInput {
    readonly name: string;
    readonly code: string;
    /** The upstream's name, as `UpstreamOption.name`. */
    readonly upstream: string;
}

/** What an upstream is (ADR-0148 D7): a preset of the contract's, a generic issuer, or the installation's Zarel. */
export type UpstreamKind = 'google' | 'microsoft' | 'oidc' | 'zarel';

/** An upstream identity provider a person may sign in through, named in the page's language. */
export interface UpstreamOption {
    readonly name: string;
    readonly label: string;
    /** What it is, which picks the mark its button carries; absent, it carries none. */
    readonly kind?: UpstreamKind;
}

/** What an upstream reported that a registration may prefill — never kept by the provider. */
export interface UpstreamPrefill {
    readonly email?: string;
    readonly preferredUsername?: string;
}

/** A recovery code redeemed: the person names themself by what they sign in with. */
export interface RecoverRedeemInput {
    readonly identifier: string;
    readonly code: string;
    readonly password: string;
    readonly passwordConfirmation: string;
}

export interface SignInTransport {
    signIn(input: SignInInput): Promise<void>;
    register(input: RegisterInput): Promise<void>;
    redeem(input: RedeemInput): Promise<void>;
    /** Asks for a recovery code. Resolves alike whoever the identifier names — it reveals nothing. */
    recover(identifier: string): Promise<void>;
    recoverRedeem(input: RecoverRedeemInput): Promise<void>;
    /** Starts signing in through the upstream `name`: on success the browser is on its way there. */
    upstream(name: string): Promise<void>;
    /** Registers the person an upstream sent back, with no password: the record and its link together. */
    registerWithUpstream(input: UpstreamRegisterInput): Promise<void>;
    /** Checks an invitation, then starts linking it to an upstream identity: the browser goes there. */
    redeemWithUpstream(input: UpstreamRedeemInput): Promise<void>;
}

/**
 * A refusal the page can say something about. `code` is stable: `invalid_credentials`,
 * `invalid_password`, `passwords_differ`, `registration_disabled`, `name_taken`, `invalid_fields`,
 * `invalid_code`, `expired` (the sign-in itself is over), `identifier_locked` (too many attempts;
 * `retryAfterSeconds` says how long), `recovery_disabled`, `upstream_unavailable` (that upstream is
 * not offered here, or cannot be reached now), `reset_needs_password` (a code that replaces a
 * password is redeemed only with a new one), `already_linked` (the upstream identity is already
 * someone's in this application). Any other failure — the service down, an
 * answer it does not recognise — is `unavailable`, and never reads as a refusal of the person.
 */
export class SignInRefusal extends Error {
    constructor(
        public readonly code: string,
        /** The field a refusal is about, when the server names one. */
        public readonly field?: string,
        /** On `identifier_locked`: seconds until the identifier may try again. */
        public readonly retryAfterSeconds?: number,
    ) {
        super('The sign-in service refused');
        this.name = 'SignInRefusal';
    }
}
