// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Public types extracted from entity-form-provider.tsx to keep that file
// under the 300-line cap. Spec-040 mandatory extraction (plan §Mandatory
// size-cap extraction).

import type { RecordResponse } from '@zarel-ai/sdk';

/**
 * Context passed to a caller-supplied {@link SubmitFn}.
 *
 * The single-object-argument shape is extensible — future
 * MINOR releases of @zarel-ai/react MAY add optional fields without breaking
 * adopters.
 *
 * @public
 */
export interface SubmitFnContext {
    /** The entity name this form targets (matches EntityFormProvider's `entity` prop). */
    entity: string;
    /** Whether the form is creating or updating. */
    mode: 'create' | 'update';
    /** Present when mode === 'update'; the record being patched. */
    recordId?: string | number;
    /**
     * The composed payload — for create, all non-hidden / non-readOnly /
     * non-computed field values; for update, only dirty fields. Same shape the
     * default useCreateRecord / useUpdateRecord hooks would have received.
     */
    payload: Record<string, unknown>;
}

/**
 * Optional mutation override for `EntityFormProvider` / `<EntityForm>`.
 *
 * When supplied, the form invokes this function instead of the default
 * `useCreateRecord` / `useUpdateRecord` hooks. The caller is fully responsible
 * for the actual mutation (HTTP, server action, IPC, anything that returns a
 * Promise resolving to a RecordResponse) and for any cache invalidation that
 * bypassing the package's default mutation hooks may require.
 *
 * @public
 */
export type SubmitFn = (ctx: SubmitFnContext) => Promise<RecordResponse>;
