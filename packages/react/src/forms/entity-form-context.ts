// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal React context backing <EntityFormProvider>. NOT exported from
// the package public surface. Consumers reach the value through the public
// hook `useEntityForm()` (forms/use-entity-form.ts). Spec 013 FR-B03, FR-B07.

import { createContext, useContext } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import type { RefLabel } from '@zarel-ai/sdk';
import type { ServerError } from '../server-errors/types.js';
import type { GovernedFieldChoices } from './governed-field-choices.js';

export interface EntityFormContextValue<TFieldValues extends FieldValues = FieldValues> {
    form: UseFormReturn<TFieldValues>;
    submit: () => Promise<void>;
    isCreating: boolean;
    isUpdating: boolean;
    isLoadingInitial: boolean;
    serverError: ServerError | null;
    readOnlyFields: ReadonlySet<string>;
    hiddenFields: ReadonlySet<string>;
    entity: string;
    mode: 'create' | 'update';
    recordId?: string | number;
    /** Resolved reference labels from the fetched record's `ref_labels`
     *  sidecar (keyed by field name) — lets reference inputs show the current
     *  selection on edit without an extra fetch. Absent on create. */
    refLabels?: Record<string, RefLabel>;
    /**
     * The state-machine-governed fields this update form offers, each with its current value and
     * the transitions the actor may take from it (`governedFieldChoices`). A governed field it does
     * not offer is in `hiddenFields` instead; a create offers none.
     */
    governedChoices: ReadonlyMap<string, GovernedFieldChoices>;
    /** The reason a chosen transition that demands one is sent with (`requires_reason`), as typed so far. */
    transitionReason: string;
    setTransitionReason: (reason: string) => void;
}

export const EntityFormContext = createContext<EntityFormContextValue | null>(null);

export function useEntityFormContext<TFieldValues extends FieldValues = FieldValues>():
    EntityFormContextValue<TFieldValues> {
    const ctx = useContext(EntityFormContext);
    if (!ctx) {
        throw new Error(
            '@zarel-ai/react: useEntityForm / <EntityFormField> must be used within <EntityFormProvider> (or <EntityForm>).',
        );
    }
    return ctx as EntityFormContextValue<TFieldValues>;
}
