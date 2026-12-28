// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The DISCLOSURE (spec 20260818-injected-constraint-checker).
//
// ADR-0045 §3 says the form is not the enforcement boundary, and this spec does not make it one.
// What it forbids is SILENCE: a rule the client cannot settle has to be stated where a human reads
// a field's rules, or the field reads as validated and is not. That is the defect the whole spec is
// named for, in the half a user actually sees.

import { describe, it, expect } from 'vitest';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { render, screen, type RenderResult } from '../test-helpers.js';
import { FieldInput } from '../../primitives/field-input.js';
import { FieldConstraintProvider } from '../../validation/field-constraint-provider.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { acceptsEverything, defers } from '../validation/constraint-checker-doubles.js';
import type { FieldConstraintChecker } from '../../validation/field-constraint-checker.js';

const field = (constraints?: Record<string, unknown>): FieldToolDefinition => ({
    name: 'tenant_name', type: 'string', required: true, label: 'Workspace', constraints,
} as FieldToolDefinition);

function makeT(locale: 'en' | 'es') {
    return (key: string, vars?: Record<string, string | number>): string => {
        const template = defaultMessages[locale][key];
        if (template === undefined) return key;
        return template.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_m, n: string) => String(vars?.[n] ?? `{${n}}`));
    };
}

function renderField(
    f: FieldToolDefinition,
    checker: FieldConstraintChecker,
    locale: 'en' | 'es' = 'en',
): RenderResult {
    return render(
        <I18nProvider value={{ locale, t: makeT(locale) }}>
            <FieldConstraintProvider value={checker}>
                <FieldInput field={f} value="" onChange={() => {}} />
            </FieldConstraintProvider>
        </I18nProvider>,
    );
}

describe('the field discloses the rules only the server can settle', () => {
    it('NAMES the deferred rule rather than showing a generic badge', () => {
        // `accounts.apps.tenant_name` is one of the 30 shipped fields declaring `unique`. A save can
        // still fail on a name someone else took, and until now the form said nothing.
        renderField(field({ unique: true, min_length: 8 }), defers('unique'));
        expect(screen.getByText('Checked when you save: uniqueness')).toBeInTheDocument();
    });

    it('discloses in the active locale', () => {
        renderField(field({ unique: true }), defers('unique'), 'es');
        expect(screen.getByText('Se verifica al guardar: la unicidad')).toBeInTheDocument();
    });

    it('shows a rule this build has no name for by its key, rather than dropping it', () => {
        renderField(field({ invented_rule: true }), defers('invented_rule'));
        expect(screen.getByText('Checked when you save: invented_rule')).toBeInTheDocument();
    });

    it('is DESCRIBED BY the input, so it is not invisible to assistive tech', () => {
        // `screen.getByText` passes whether or not the paragraph is wired to the input, which is
        // how a disclosure ships silent for the users least able to notice.
        renderField(field({ unique: true }), defers('unique'));
        const input = screen.getByLabelText(/Workspace/);
        const described = (input.getAttribute('aria-describedby') ?? '').split(' ');
        const disclosure = screen.getByText('Checked when you save: uniqueness');
        expect(disclosure.id).not.toBe('');
        expect(described).toContain(disclosure.id);
        // …and the description it already pointed at is still described.
        expect(described.length).toBe(2);
    });

    it('adds nothing to aria-describedby when there is nothing to disclose', () => {
        renderField(field({ min_length: 8 }), acceptsEverything);
        const input = screen.getByLabelText(/Workspace/);
        expect((input.getAttribute('aria-describedby') ?? '').split(' ').length).toBe(1);
    });

    it('says nothing when the injected predicate settled everything', () => {
        renderField(field({ min_length: 8 }), acceptsEverything);
        expect(screen.queryByText(/Checked when you save/)).not.toBeInTheDocument();
    });

    it('discloses EVERY rule when no predicate is injected at all', () => {
        // The fail-loud default. A host that has not wired a checker validates no rule at all, and
        // that is visible on the first screen a developer opens rather than silent.
        render(
            <I18nProvider value={{ locale: 'en', t: makeT('en') }}>
                <FieldInput field={field({ unique: true, min_length: 8 })} value="" onChange={() => {}} />
            </I18nProvider>,
        );
        expect(screen.getByText('Checked when you save: uniqueness, min_length')).toBeInTheDocument();
    });

    it('says nothing about a field that declares no rules', () => {
        render(
            <I18nProvider value={{ locale: 'en', t: makeT('en') }}>
                <FieldInput field={field()} value="" onChange={() => {}} />
            </I18nProvider>,
        );
        expect(screen.queryByText(/Checked when you save/)).not.toBeInTheDocument();
    });

    it('does not replace the field description or its error', () => {
        const withDescription = { ...field({ unique: true }), description: 'Lowercase, 8-24 chars.' };
        render(
            <I18nProvider value={{ locale: 'en', t: makeT('en') }}>
                <FieldConstraintProvider value={defers('unique')}>
                    <FieldInput field={withDescription} value="" onChange={() => {}} error="Too short" />
                </FieldConstraintProvider>
            </I18nProvider>,
        );
        expect(screen.getByText('Too short')).toBeInTheDocument();
        expect(screen.getByText('Checked when you save: uniqueness')).toBeInTheDocument();
    });
});
