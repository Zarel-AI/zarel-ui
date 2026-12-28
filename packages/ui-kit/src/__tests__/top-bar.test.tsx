// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The bar the Desk and an installation's dashboard share: the mark, the theme and language
 * menus always; the health indicator and the pending-decisions bell only when the caller gives
 * them, the bell only when something waits.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TopBar, type TopBarProps } from '../components/top-bar.js';

function props(over: Partial<TopBarProps> = {}): TopBarProps {
    return {
        brand: 'Acme',
        theme: { theme: 'dark', onChange: vi.fn(), labels: { trigger: 'Tema', light: 'Claro', dark: 'Oscuro', system: 'Sistema' } },
        language: { current: 'es', options: [{ code: 'es', label: 'Español' }], onChange: vi.fn(), label: 'Idioma' },
        ...over,
    };
}

describe('TopBar', () => {
    it('wears the mark, the theme menu and the language menu, and no health or bell unasked', () => {
        render(<TopBar {...props()} />);
        expect(screen.getByText('Acme')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Tema' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Idioma' })).toBeTruthy();
        expect(screen.queryByTestId('top-bar-health')).toBeNull();
        expect(screen.queryByTestId('top-bar-pending-decisions')).toBeNull();
    });

    it('says the health in words and carries its status for styling', () => {
        render(<TopBar {...props({ health: { status: 'degraded', label: 'Servicio degradado' } })} />);
        const health = screen.getByRole('status');
        expect(health.getAttribute('data-status')).toBe('degraded');
        expect(health.textContent).toContain('Servicio degradado');
    });

    it('opens the decisions from a bell named with the count, and shows none for zero', async () => {
        const user = userEvent.setup();
        const onOpen = vi.fn();
        const { rerender } = render(<TopBar {...props({ pendingDecisions: { count: 3, label: '3 decisiones pendientes', onOpen } })} />);
        await user.click(screen.getByRole('button', { name: '3 decisiones pendientes' }));
        expect(onOpen).toHaveBeenCalledTimes(1);
        rerender(<TopBar {...props({ pendingDecisions: { count: 0, label: 'Sin decisiones', onOpen } })} />);
        expect(screen.queryByTestId('top-bar-pending-decisions')).toBeNull();
    });

    it('writes 99+ in the badge above 99 and keeps the exact count in the accessible name', () => {
        const onOpen = vi.fn();
        const { rerender } = render(<TopBar {...props({ pendingDecisions: { count: 99, label: '99 decisiones pendientes', onOpen } })} />);
        expect(screen.getByTestId('top-bar-pending-count').textContent).toBe('99');
        rerender(<TopBar {...props({ pendingDecisions: { count: 1234, label: '1234 decisiones pendientes', onOpen } })} />);
        expect(screen.getByTestId('top-bar-pending-count').textContent).toBe('99+');
        expect(screen.getByRole('button', { name: '1234 decisiones pendientes' })).toBeTruthy();
    });

    it('renders the surface\'s notifications and session controls', () => {
        render(<TopBar {...props({ notifications: <span>AVISO</span>, session: <button type="button">Salir</button> })} />);
        expect(screen.getByText('AVISO')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Salir' })).toBeTruthy();
    });
});
