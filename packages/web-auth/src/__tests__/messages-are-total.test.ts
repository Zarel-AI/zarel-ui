// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// GATE (ADR-0148 phase 4, QI-008) — the sign-in pages' copy is total in both languages, and says
// "aplicación", never "tenant", and never names the website: a tenant's pages run with no website
// (FR-025). `: AuthMessages` holds each catalogue to the interface at compile time; this holds what
// the type cannot — a key present in one catalogue and missing from the other once either is cast or
// spread, an empty string, and the words a page may not say — at run time, over the catalogues
// as they ship.
//
// The check is a function so it can be proven: the planted catalogues below are what it must find.
// The repository's mutant harness runs the gates of the `lint:arch` chain, not a package's vitest
// suite, so these controls are the proof that the check can go red.

import { DEFAULT_AUTH_MESSAGES_EN, DEFAULT_AUTH_MESSAGES_ES } from '../messages.js';

/** What a page may never say: the platform's word for an application, or the website. */
const FORBIDDEN: ReadonlyArray<{ readonly what: string; readonly pattern: RegExp }> = [
    { what: 'tenant', pattern: /tenant/i },
    { what: 'the website\'s host', pattern: /zarel\.local/i },
    { what: 'the website (es)', pattern: /\bsitio\b/i },
    { what: 'the website (en)', pattern: /\bwebsite\b/i },
];

/** Every defect of a set of catalogues, by language and key; empty when they are total and clean. */
function defectsOf(catalogues: Readonly<Record<string, object>>): string[] {
    const keys = new Set(Object.values(catalogues).flatMap((c) => Object.keys(c)));
    const defects: string[] = [];
    for (const [language, catalogue] of Object.entries(catalogues)) {
        const values = new Map<string, unknown>(Object.entries(catalogue));
        for (const key of [...keys].sort()) {
            if (!values.has(key)) {
                defects.push(`${language}.${key}: missing`);
                continue;
            }
            const value = values.get(key);
            if (typeof value !== 'string' || value.trim() === '') {
                defects.push(`${language}.${key}: not a non-empty string`);
                continue;
            }
            for (const { what, pattern } of FORBIDDEN) {
                if (pattern.test(value)) defects.push(`${language}.${key}: names ${what}`);
            }
        }
    }
    return defects;
}

describe('the sign-in pages\' copy (QI-008)', () => {
    it('every key has a non-empty value in Spanish and in English, and none says "tenant" or names the website', () => {
        expect(defectsOf({ en: DEFAULT_AUTH_MESSAGES_EN, es: DEFAULT_AUTH_MESSAGES_ES })).toEqual([]);
    });

    it('reads every key the interface has: the catalogues are not empty', () => {
        // A census that reads nothing passes anything (the interface had 103 keys when this was written).
        expect(Object.keys(DEFAULT_AUTH_MESSAGES_EN).length).toBeGreaterThan(0);
        expect(Object.keys(DEFAULT_AUTH_MESSAGES_ES).sort()).toEqual(Object.keys(DEFAULT_AUTH_MESSAGES_EN).sort());
    });

    describe('controls: what the check must find', () => {
        const en = { signInHeading: 'Sign in', upstreamContinue: 'Continue with {label}' };
        const es = { signInHeading: 'Iniciar sesión', upstreamContinue: 'Continuar con {label}' };

        it('a clean pair has no defect', () => {
            expect(defectsOf({ en, es })).toEqual([]);
        });

        it('a key missing from one language', () => {
            const { upstreamContinue: _dropped, ...partial } = es;
            expect(defectsOf({ en, es: partial })).toEqual(['es.upstreamContinue: missing']);
        });

        it('an empty or blank value', () => {
            expect(defectsOf({ en, es: { ...es, signInHeading: ' ' } })).toEqual(['es.signInHeading: not a non-empty string']);
        });

        it('"tenant", in any case', () => {
            expect(defectsOf({ en: { ...en, signInHeading: 'Sign in to this Tenant' }, es })).toEqual(['en.signInHeading: names tenant']);
        });

        it('the website, by its host or its name in either language', () => {
            expect(defectsOf({
                en: { ...en, signInHeading: 'Back to zarel.local' },
                es: { ...es, signInHeading: 'Volvé al sitio', upstreamContinue: 'Continuar con el website' },
            })).toEqual(['en.signInHeading: names the website\'s host', 'es.signInHeading: names the website (es)', 'es.upstreamContinue: names the website (en)']);
        });
    });
});
