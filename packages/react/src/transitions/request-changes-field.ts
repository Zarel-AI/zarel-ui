// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { ApprovalRequestItem } from '@zarel-ai/sdk';

/** The one field of one record a reader looks at. */
export interface FieldOfRecord {
    readonly entity: string;
    readonly recordId: number;
    readonly field: string;
}

/**
 * Whether a pending request is about to change `subject`'s field, as the request itself says it.
 *
 * A transition asked for as such names its field (`field_name`). A transition a guard HELD is a request of
 * kind `write`, and says what it changes in `params` — "the write's fields, as the run will write them once
 * approved" — so it changes the field when it is an `update` of this record whose `params` hold the field.
 * A write of another field of the record, of another record, a `create` (no record yet) or a `delete` (no
 * fields) changes nothing the reader is looking at, and is not its notice.
 */
export function requestChangesField(request: ApprovalRequestItem, subject: FieldOfRecord): boolean {
    if (request.kind === 'transition') {
        return request.entity_name === subject.entity && request.record_id === subject.recordId && request.field_name === subject.field;
    }
    if (request.kind === 'write') {
        return request.entity_name === subject.entity && request.verb === 'update' && request.record_id === subject.recordId
            && Object.prototype.hasOwnProperty.call(request.params, subject.field);
    }
    return false;
}
