// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Default `ServerErrorMapper` implementation. Spec 013 FR-E04.
//
// Branches:
//   0. ZarelAPIError + code='unique_violation' + field set → serverViolation(field, 'unique'):
//      the rule, rendered in the host's language
//   1. ZarelAPIError + code='validation_error' + field set → { field, message }
//   2. ZarelAPIError (any other code, or no field)         → { message }
//   3. any other Error                                     → { message }
//   4. anything else                                       → { message: String(err) }

import { thrownTextOf } from '@zarel-ai/sdk/errors';
import type { ServerError, ServerErrorMapper } from './types.js';
import { serverViolation } from './violation.js';

// Namespace import (vs. named import) so rollup CJS-interop can resolve the
// ZarelAPIError constructor at bundle time when the SDK ships as CommonJS.
// The instanceof check still works correctly at runtime.
type ZarelApiErrorLike = Error & {
    readonly name: string;
    readonly code?: string;
    readonly field?: string;
};

function isZarelApiErrorLike(err: unknown): err is ZarelApiErrorLike {
    return err instanceof Error && err.name === 'ZarelAPIError';
}

export const defaultServerErrorMapper: ServerErrorMapper = (err: unknown): ServerError => {
    if (isZarelApiErrorLike(err)) {
        if (err.code === 'unique_violation' && err.field) {
            return serverViolation(err.field, 'unique');
        }
        if (err.code === 'validation_error' && err.field) {
            return { field: err.field, message: thrownTextOf(err) };
        }
        return { message: thrownTextOf(err) };
    }
    if (err instanceof Error) {
        return { message: thrownTextOf(err) };
    }
    return { message: String(err) };
};
