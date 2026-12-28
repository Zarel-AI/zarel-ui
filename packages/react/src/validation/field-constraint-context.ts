// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The context carrying the injected constraint predicate. The provider lives in
// `field-constraint-provider.tsx`; the reader in `use-field-constraint-checker.ts`. No other file
// calls useContext on it directly — same discipline as I18nContext.

import { createContext } from 'react';
import type { FieldConstraintChecker } from './field-constraint-checker.js';

export const FieldConstraintContext = createContext<FieldConstraintChecker | null>(null);
