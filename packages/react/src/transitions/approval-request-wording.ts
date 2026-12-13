// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import type { FieldToolDefinition, UserToolCatalog } from '@zarel-ai/sdk';
import { useUserToolCatalog } from '../context/use-user-tool-catalog';

/**
 * WHAT A REQUEST'S NAMES READ AS. A request names its entity, its field, its states and the roles
 * that decide it by their declared names (`stop_orders`, `status`, `requested`, `back_office`). The
 * user's catalog carries each one's label in the reader's language, so the queue, the detail page
 * and the decision dialog show "Órdenes Stop-Loss", "Estado", "Solicitada" and "Back Office" from
 * here. A name the catalog does not label, or a catalog not loaded, reads as the name itself.
 */
export interface RequestWording {
    entityLabel(entity: string): string;
    fieldLabel(entity: string, field: string): string;
    stateLabel(entity: string, field: string, state: string): string;
    roleLabel(role: string): string;
    /**
     * The fields that say what a record of `entity` is: the ones a create must give, minus a field a
     * state machine governs and a computed one. For a stop-loss order, its position, units and
     * trigger price.
     */
    summaryFields(entity: string): readonly FieldToolDefinition[];
}

/** The declared names, unlabelled: what a request reads as with no catalog. */
export const NAMES_ONLY: RequestWording = {
    entityLabel: (entity) => entity,
    fieldLabel: (_entity, field) => field,
    stateLabel: (_entity, _field, state) => state,
    roleLabel: (role) => role,
    summaryFields: () => [],
};

/** `catalog`'s labels for a request's names, each falling back to the name. */
export function wordingOf(catalog: UserToolCatalog | undefined): RequestWording {
    if (catalog === undefined) return NAMES_ONLY;
    const entityOf = (name: string): UserToolCatalog['entities'][number] | undefined =>
        catalog.entities.find((e) => e.entity_name === name);
    const fieldOf = (entity: string, field: string): FieldToolDefinition | undefined =>
        entityOf(entity)?.fields.find((f) => f.name === field);
    return {
        entityLabel: (entity) => entityOf(entity)?.entity_label || entity,
        fieldLabel: (entity, field) => fieldOf(entity, field)?.label || field,
        stateLabel: (entity, field, state): string => {
            const values = fieldOf(entity, field)?.values;
            const label = values !== undefined && Object.prototype.hasOwnProperty.call(values, state) ? values[state] : undefined;
            return label || state;
        },
        roleLabel: (role) => catalog.roles.find((r) => r.name === role)?.label || role,
        summaryFields: (entity) => (entityOf(entity)?.fields ?? [])
            .filter((f) => f.required && f.governed === undefined && f.compute === undefined),
    };
}

/** The wording of the user's catalog, read through the shared catalog query. */
export function useRequestWording(): RequestWording {
    const { catalog } = useUserToolCatalog();
    return React.useMemo(() => wordingOf(catalog), [catalog]);
}
