// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — bundled fallback catalogs. Hosts import this and merge their
// own catalogs on top under host-wins precedence (FR-013a).

import en from './messages.en.json' with { type: 'json' };
import es from './messages.es.json' with { type: 'json' };
import type { I18nMessages } from './i18n-context.js';

export const defaultMessages: Readonly<Record<'en' | 'es', I18nMessages>> = {
    en: en as I18nMessages,
    es: es as I18nMessages,
};
