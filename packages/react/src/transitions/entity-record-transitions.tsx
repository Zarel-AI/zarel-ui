// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { JSX } from 'react';
/**
 * Public `<EntityRecordTransitions>` — convenience that walks the entity's
 * transition tools (per the user-filtered catalog) and renders one
 * `<FieldTransitions>` block per state-machine field.
 *
 * Renders nothing when no transitions are visible to the user for
 * this entity (silent absence per FR-A03).
 */

import { useEntityContext } from '../context/entity-context.js';
import { FieldTransitions } from './field-transitions.js';

export interface EntityRecordTransitionsProps {
    entity: string;
    recordId: number;
    onApprovalRequested?: (result: unknown) => void;
    onTransitioned?: () => void;
}

export function EntityRecordTransitions(props: EntityRecordTransitionsProps): JSX.Element | null {
    const ctx = useEntityContext();
    const tools = ctx.transitionTools;
    if (tools.length === 0) return null;

    return (
        <div className="flex flex-col gap-3">
            {tools.map((tool) => (
                <FieldTransitions
                    key={tool.field_name}
                    entity={props.entity}
                    recordId={props.recordId}
                    field={tool.field_name}
                    {...(props.onApprovalRequested ? { onApprovalRequested: props.onApprovalRequested } : {})}
                    {...(props.onTransitioned ? { onTransitioned: props.onTransitioned } : {})}
                />
            ))}
        </div>
    );
}
