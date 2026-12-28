// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Mounts the injected constraint predicate for the subtree (spec
// 20260818-injected-constraint-checker). Pure context provider — no DOM effects, mirroring
// <PrimitivesProvider> and <I18nProvider>.
//
// A host supplies `checkFieldConstraints` from `@zarel-ai/contract-model/field-types`; the assignment is
// what proves the registry's answer shape matches this package's port.

import type { ReactNode, JSX } from 'react';
import { FieldConstraintContext } from './field-constraint-context.js';
import type { FieldConstraintChecker } from './field-constraint-checker.js';

/** @public */
export interface FieldConstraintProviderProps {
    value: FieldConstraintChecker;
    children: ReactNode;
}

export function FieldConstraintProvider({ value, children }: FieldConstraintProviderProps): JSX.Element {
    return <FieldConstraintContext.Provider value={value}>{children}</FieldConstraintContext.Provider>;
}
