// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';
import { I18nProvider } from '../../../i18n/i18n-provider.js';

const dueField: FieldToolDefinition = {
    name: 'due_date',
    type: 'date',
    required: false,
    label: 'Due',
};

const occurredField: FieldToolDefinition = {
    name: 'occurred_at',
    type: 'datetime',
    required: false,
    label: 'Occurred',
};

function renderWithI18n(node: ReactNode, timeZone?: string): ReturnType<typeof render> {
    return render(
        <I18nProvider value={{ locale: 'en', timeZone, t: (k) => k }}>{node}</I18nProvider>,
    );
}

describe('FieldDisplay — date (covers spec scenario 2)', () => {
    it('renders the ISO string formatted by locale', () => {
        const { container } = render(
            <FieldDisplay field={dueField} value="2026-04-01T00:00:00Z" />,
        );
        // The output should not be the bare ISO string
        expect(container.textContent).not.toContain('2026-04-01T00:00:00Z');
        // It should contain "2026" since dateStyle: 'medium' includes the year
        expect(container.textContent).toContain('2026');
    });

    it('renders the formatted string for a Date instance', () => {
        const { container } = render(
            <FieldDisplay field={dueField} value={new Date('2026-04-01T00:00:00Z')} />,
        );
        expect(container.textContent).toContain('2026');
    });

    it('renders an em-dash for null/undefined/empty/invalid', () => {
        const { container, rerender } = render(<FieldDisplay field={dueField} value={null} />);
        expect(container.textContent).toContain('—');
        rerender(<FieldDisplay field={dueField} value="not-a-date" />);
        expect(container.textContent).toContain('—');
    });

    it('preserves the calendar day for a date-only value regardless of viewer tz', () => {
        // Midnight-UTC formatted in a negative-offset zone must NOT roll back a day.
        const { container } = renderWithI18n(
            <FieldDisplay field={dueField} value="2026-04-01" />,
            'America/Argentina/Buenos_Aires',
        );
        expect(container.textContent).toContain('2026');
        expect(container.textContent).not.toContain('Mar');
    });
});

describe('FieldDisplay — datetime (NG-003 / QI-009 display half)', () => {
    it('routes datetime to the real renderer (not the raw ISO degraded fallback)', () => {
        const { container } = renderWithI18n(
            <FieldDisplay field={occurredField} value="2026-04-01T15:30:00Z" />,
            'UTC',
        );
        expect(container.textContent).not.toContain('2026-04-01T15:30:00Z');
        expect(container.textContent).toContain('2026');
        // A time-of-day component is present (short time carries a `:` separator).
        expect(container.textContent).toMatch(/\d:\d\d/);
    });

    it('renders the instant in the injected timezone (DI, not ambient)', () => {
        const utc = renderWithI18n(
            <FieldDisplay field={occurredField} value="2026-04-01T15:30:00Z" />,
            'UTC',
        ).container.textContent;
        const ny = renderWithI18n(
            <FieldDisplay field={occurredField} value="2026-04-01T15:30:00Z" />,
            'America/New_York',
        ).container.textContent;
        // Same instant, two zones → different rendered wall-clock time.
        expect(utc).not.toEqual(ny);
    });
});
