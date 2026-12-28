// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, vi, type Mock } from 'vitest';
import { takeAuthorizationResponse } from '../authorization-response.js';

const history = (): { replaceState: Mock<History['replaceState']> } => ({ replaceState: vi.fn<History['replaceState']>() });

describe('takeAuthorizationResponse (ADR-0152 D2)', () => {
    it('takes the code, the state and RFC 9207 iss, and removes them from the address', () => {
        const h = history();
        expect(takeAuthorizationResponse({ href: 'https://acme.zarel.local/mcp/connections/bank/callback?code=c1&state=s1&iss=https%3A%2F%2Fas.example' }, h))
            .toEqual({ kind: 'code', code: 'c1', state: 's1', iss: 'https://as.example' });
        expect(h.replaceState).toHaveBeenCalledWith(null, '', '/mcp/connections/bank/callback');
    });

    it('answers an error the authorization server sent, and removes it too', () => {
        const h = history();
        expect(takeAuthorizationResponse({ href: 'https://acme.zarel.local/cb?error=access_denied&state=s' }, h)).toEqual({ kind: 'error', error: 'access_denied' });
        expect(h.replaceState).toHaveBeenCalled();
    });

    it('refuses a code without its state', () => {
        expect(takeAuthorizationResponse({ href: 'https://acme.zarel.local/cb?code=c' }, history())).toEqual({ kind: 'error', error: 'invalid_callback' });
    });

    it('finds nothing on a reload, and leaves the address alone', () => {
        const h = history();
        expect(takeAuthorizationResponse({ href: 'https://acme.zarel.local/cb' }, h)).toEqual({ kind: 'none' });
        expect(h.replaceState).not.toHaveBeenCalled();
    });
});
