// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What a locked identifier is told (ADR-0148 D6): how long, in whole minutes, and that recovering
// access is still possible. Never why, never whose.

import { fill, type AuthMessages } from '../messages.js';

export function lockedMessage(copy: AuthMessages, retryAfterSeconds: number | undefined): string {
    const minutes = Math.max(1, Math.ceil((retryAfterSeconds ?? 900) / 60));
    return fill(copy.identifierLocked, { minutes });
}
