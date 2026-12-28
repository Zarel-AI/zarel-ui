// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The declarations name the English catalog (`LibraryMessageKey` is `keyof typeof` it), so the file they import
// ships beside them: a customer's `nodenext` resolves `./messages.en.json` to a file, never to a `.json.d.ts`.
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

for (const name of ['messages.en.json', 'messages.es.json']) {
    copyFileSync(fileURLToPath(new URL(`../src/i18n/${name}`, import.meta.url)), fileURLToPath(new URL(`../dist/i18n/${name}`, import.meta.url)));
}
