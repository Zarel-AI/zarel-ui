// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
/**
 * `<EntityRecordActions>` — Spec 016 / M5 thin convenience wrapper around
 * `<EntityActions>` with a required `recordId`. Provides a narrower API
 * surface signaling "record-scoped only" to consumers.
 */

import { EntityActions, type EntityActionsProps } from './entity-actions.js';

export interface EntityRecordActionsProps extends Omit<EntityActionsProps, 'recordId'> {
    recordId: string | number;
}

export function EntityRecordActions(props: EntityRecordActionsProps): JSX.Element | null {
    if (props.recordId === undefined || props.recordId === null) {
        // Dev-only helpful error per FR-B02.
        throw new Error(
            '<EntityRecordActions> requires a non-null `recordId` prop. Use <EntityActions> for entity-level surfaces.',
        );
    }
    return <EntityActions {...props} />;
}
