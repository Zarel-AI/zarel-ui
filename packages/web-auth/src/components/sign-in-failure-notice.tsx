// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import type { SignInFailure } from '../oidc-client.js';
import type { AuthMessages } from '../messages.js';

export interface SignInFailureNoticeProps {
    /** Why the last sign-in this tab came back from did not complete (`OidcClient.signInFailure()`). */
    readonly failure: SignInFailure | null;
    readonly messages: Pick<AuthMessages, 'signInFailed' | 'signInUnavailable'>;
    readonly className?: string;
}

/**
 * What a surface says when a sign-in came back without completing — so a person who typed their
 * password is never left signed out (or anonymous) with nothing said. A fault reads as unavailable,
 * never as a refusal.
 */
export function SignInFailureNotice({ failure, messages, className }: SignInFailureNoticeProps): React.JSX.Element | null {
    if (failure === null) return null;
    return (
        <p role="alert" className={className ?? 'text-sm text-destructive'}>
            {failure === 'unavailable' ? messages.signInUnavailable : messages.signInFailed}
        </p>
    );
}
