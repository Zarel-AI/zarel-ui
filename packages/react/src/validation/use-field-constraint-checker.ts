// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The only allowed reader of FieldConstraintContext.
//
// Unlike `usePrimitives`, a missing provider is NOT an error: the library has to keep working for a
// host that has not injected a predicate. What it must not do is pretend the rules were checked —
// so the fallback is `deferAllConstraints`, which reports every declared rule as deferred and puts
// the disclosure on the field. The absence is visible on screen instead of silent.

import { useContext } from 'react';
import { FieldConstraintContext } from './field-constraint-context.js';
import { deferAllConstraints, type FieldConstraintChecker } from './field-constraint-checker.js';

export function useFieldConstraintChecker(): FieldConstraintChecker {
    return useContext(FieldConstraintContext) ?? deferAllConstraints;
}
