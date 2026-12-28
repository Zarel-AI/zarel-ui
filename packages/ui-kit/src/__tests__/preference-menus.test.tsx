// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The theme and language controls the website and the Desk share. Both are menus: the trigger
 * names the control, the current choice is the checked item, and choosing calls back with the
 * choice — never with the current one again, and never with something outside the options.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LanguageMenu, ThemeMenu } from '../components/preference-menus.js';

const LABELS = { trigger: 'Tema', light: 'Claro', dark: 'Oscuro', system: 'Sistema' };

describe('ThemeMenu', () => {
    it('opens light / dark / system in the caller\'s words, the current one checked', async () => {
        const user = userEvent.setup();
        render(<ThemeMenu theme="dark" onChange={vi.fn()} labels={LABELS} />);
        await user.click(screen.getByRole('button', { name: 'Tema' }));
        const items = screen.getAllByRole('menuitemradio');
        expect(items.map((i) => i.textContent)).toEqual(['Claro', 'Oscuro', 'Sistema']);
        expect(items.map((i) => i.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    });

    it('calls back with the theme chosen', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<ThemeMenu theme="dark" onChange={onChange} labels={LABELS} />);
        await user.click(screen.getByRole('button', { name: 'Tema' }));
        await user.click(screen.getByRole('menuitemradio', { name: 'Sistema' }));
        expect(onChange).toHaveBeenCalledWith('system');
    });
});

describe('LanguageMenu', () => {
    const OPTIONS = [{ code: 'en', label: 'English' }, { code: 'es', label: 'Español' }];

    it('shows the CURRENT language on the trigger and lists every language by its own name', async () => {
        const user = userEvent.setup();
        render(<LanguageMenu current="es" options={OPTIONS} onChange={vi.fn()} label="Idioma" />);
        const trigger = screen.getByRole('button', { name: 'Idioma' });
        expect(trigger.textContent).toBe('es');
        await user.click(trigger);
        const items = screen.getAllByRole('menuitemradio');
        expect(items.map((i) => [i.textContent, i.getAttribute('lang'), i.getAttribute('aria-checked')]))
            .toEqual([['English', 'en', 'false'], ['Español', 'es', 'true']]);
    });

    it('calls back with another language, and not with the current one', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<LanguageMenu current="es" options={OPTIONS} onChange={onChange} label="Idioma" />);
        await user.click(screen.getByRole('button', { name: 'Idioma' }));
        await user.click(screen.getByRole('menuitemradio', { name: 'Español' }));
        expect(onChange).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'Idioma' }));
        await user.click(screen.getByRole('menuitemradio', { name: 'English' }));
        expect(onChange).toHaveBeenCalledWith('en');
    });
});
