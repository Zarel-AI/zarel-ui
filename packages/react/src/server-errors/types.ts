// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Public types for server-error mapping. Spec 013 FR-E05.

export interface ServerError {
    /**
     * The field this error pertains to, if known. When set AND the field
     * exists in the form's catalog AND is not in `hiddenFields`, the form
     * dispatches it via `form.setError(field, { type: 'server', message })`.
     * Otherwise the message renders in a top-of-form alert.
     */
    field?: string;

    /** Human-readable error message shown to the user. */
    message: string;
}

/**
 * Maps an arbitrary thrown value (typically a `ZarelAPIError` from `@zarel-ai/sdk`,
 * but consumers may receive custom error shapes) into a `ServerError`. The
 * default mapper (`defaultServerErrorMapper`) handles `ZarelAPIError`. Custom
 * mappers passed via the `<EntityForm onServerError={...}>` prop replace the
 * default end-to-end (no merge — the consumer is fully responsible).
 */
export type ServerErrorMapper = (err: unknown) => ServerError;
