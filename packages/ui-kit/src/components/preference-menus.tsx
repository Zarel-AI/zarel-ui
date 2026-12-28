// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import { Globe, Monitor, Moon, Sun } from 'lucide-react';
import { Button } from './button.js';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from './dropdown-menu.js';

// The theme and language controls every Zarel header wears — the website's and the Desk's — so
// the two look alike and mean the same thing: each is a compact trigger that opens the choices,
// with the current one marked. They are presentational. The caller owns the state (the website
// keeps its theme in ThemeProvider and its language in the URL; the Desk keeps both in its own
// preferences) and the words, since each surface speaks its reader's language.

export type ThemeChoice = 'light' | 'dark' | 'system';

const THEMES: readonly ThemeChoice[] = ['light', 'dark', 'system'];
const THEME_ICONS: Record<ThemeChoice, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

export interface ThemeMenuLabels {
    /** The trigger's accessible name, e.g. "Theme". */
    readonly trigger: string;
    readonly light: string;
    readonly dark: string;
    readonly system: string;
}

export interface ThemeMenuProps {
    readonly theme: ThemeChoice;
    readonly onChange: (theme: ThemeChoice) => void;
    readonly labels: ThemeMenuLabels;
}

/** An icon trigger (sun in light, moon in dark) that opens light / dark / system. */
export function ThemeMenu({ theme, onChange, labels }: ThemeMenuProps): React.JSX.Element {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={labels.trigger} className="h-9 w-9">
                    <Sun className="h-[1.1rem] w-[1.1rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-[1.1rem] w-[1.1rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={(value) => {
                        const next = THEMES.find((t) => t === value);
                        if (next !== undefined) onChange(next);
                    }}
                >
                    {THEMES.map((t) => {
                        const Icon = THEME_ICONS[t];
                        return (
                            <DropdownMenuRadioItem key={t} value={t}>
                                <Icon className="mr-2 h-4 w-4" />
                                {labels[t]}
                            </DropdownMenuRadioItem>
                        );
                    })}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export interface LanguageOption {
    readonly code: string;
    /** The language's name in itself ("English", "Español"), so a reader finds their own. */
    readonly label: string;
}

export interface LanguageMenuProps {
    /** The language the page is in now. The trigger shows it, never the one a click would pick. */
    readonly current: string;
    readonly options: readonly LanguageOption[];
    readonly onChange: (code: string) => void;
    /** The trigger's accessible name, e.g. "Language". */
    readonly label: string;
}

/** A globe and the current language's code, opening every language by its own name. */
export function LanguageMenu({ current, options, onChange, label }: LanguageMenuProps): React.JSX.Element {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    aria-label={label}
                    className="h-9 gap-1.5 px-2 text-xs font-medium uppercase text-muted-foreground hover:text-foreground"
                >
                    <Globe className="h-4 w-4" />
                    {current}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    value={current}
                    onValueChange={(value) => {
                        if (value !== current && options.some((o) => o.code === value)) onChange(value);
                    }}
                >
                    {options.map((o) => (
                        <DropdownMenuRadioItem key={o.code} value={o.code} lang={o.code}>
                            {o.label}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
