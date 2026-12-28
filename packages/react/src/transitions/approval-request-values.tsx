// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import * as React from 'react';
import type { ApprovalRequestItem, RefLabel } from '@zarel-ai/sdk';
import { FieldDisplay } from '../primitives/field-display.js';
import { useEntityRecord } from '../records/use-entity-record.js';
import type { ContractWording } from '../context/contract-wording.js';

/**
 * WHAT THE RECORD A REQUEST IS ABOUT HOLDS, so a decider sees the order and not only its number:
 * "Posición: Acme · Unidades: 100 · Precio de disparo: 45,00 €". The fields are the entity's
 * summary fields (`ContractWording.summaryFields`), each by its label and shown as the record shows
 * it elsewhere (`FieldDisplay`, a reference by its `ref_labels` label).
 *
 * The record is read through the records fetcher, as the reader: a decider who may not read it is
 * refused, and then this shows nothing, as the request's own `current_state` is withheld from them.
 * A held create and a role assignment have no record, and show nothing.
 */
export function ApprovalRequestValues(props: {
    readonly request: ApprovalRequestItem;
    readonly wording: ContractWording;
}): React.JSX.Element | null {
    const { request, wording } = props;
    const subject = (request.kind !== 'transition' && request.kind !== 'write') || request.record_id === undefined
        ? undefined
        : { entity: request.entity_name, recordId: request.record_id };
    const fields = subject === undefined ? [] : wording.summaryFields(subject.entity);
    const record = useEntityRecord(subject?.entity ?? '', subject?.recordId ?? '', {
        enabled: subject !== undefined && fields.length > 0,
    });
    if (subject === undefined || fields.length === 0 || record.data === undefined) return null;

    const data = record.data;
    const valueOf = (name: string): unknown => (Object.prototype.hasOwnProperty.call(data, name) ? data[name] : undefined);
    const labelOf = (name: string): RefLabel | undefined =>
        (data.ref_labels !== undefined && Object.prototype.hasOwnProperty.call(data.ref_labels, name) ? data.ref_labels[name] : undefined);

    return (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground" data-testid={`request-values-${request.approval_request_id}`}>
            {fields.map((field) => {
                const displayLabel = labelOf(field.name);
                return (
                    <span key={field.name}>
                        {wording.fieldLabel(subject.entity, field.name)}:{' '}
                        <FieldDisplay field={field} value={valueOf(field.name)} {...(displayLabel !== undefined ? { displayLabel } : {})} />
                    </span>
                );
            })}
        </span>
    );
}
