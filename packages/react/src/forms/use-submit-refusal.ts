// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Why the last submit of a declaration form was refused, held for the form to show.
 *
 * The flow, state-machine and role forms submitted with `void ctx.submit()`, and their
 * providers rethrew every refusal that was not a revoked session, so it reached nobody: a refused
 * save — a create on a name already taken is a 409 — looked like a button that did nothing. Each
 * provider now hands the refusal here and still rethrows it, so a host awaiting `submit()` learns it
 * failed; each form shows `serverError` and swallows only its own call's rethrow.
 *
 * Worded as `<EntityForm>` words a refusal: `defaultServerErrorMapper`, then an encoded issue
 * translated in the host's language.
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { translateIssue } from '../i18n/translate-issue.js';
import { defaultServerErrorMapper } from '../server-errors/default-mapper.js';
import type { ServerError } from '../server-errors/types.js';

export interface SubmitRefusal {
    /** Why the last submit was refused, or `null`. */
    readonly serverError: ServerError | null;
    /** Hold `err` as the refusal the form shows. */
    readonly refused: (err: unknown) => void;
    /** Forget it: a new submit, or a cancel. */
    readonly clear: () => void;
}

export function useSubmitRefusal(): SubmitRefusal {
    const { t } = useI18n();
    const [serverError, setServerError] = React.useState<ServerError | null>(null);
    const refused = React.useCallback((err: unknown): void => {
        const mapped = defaultServerErrorMapper(err);
        setServerError({ ...mapped, message: translateIssue(mapped.message, t) ?? mapped.message });
    }, [t]);
    const clear = React.useCallback((): void => setServerError(null), []);
    return React.useMemo(() => ({ serverError, refused, clear }), [serverError, refused, clear]);
}
