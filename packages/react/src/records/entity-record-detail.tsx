// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Read-only Name:Value detail surface. Spec 013 FR-C01..FR-C08, US3.

import { useContext, useMemo } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { EntityContext, useEntityContext } from '../context/entity-context.js';
import { EntityProvider } from '../context/entity-provider.js';
import { FieldDisplay } from '../primitives/field-display.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { InlineSkeleton } from '../lib/inline-skeleton.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useEntityRecord } from './use-entity-record.js';

export interface EntityRecordDetailProps {
    entity: string;
    recordId: string | number;
    hiddenFields?: string[];
    className?: string;
}

function EntityRecordDetailBody(props: EntityRecordDetailProps): React.JSX.Element {
    const ctx = useEntityContext();
    const { t } = useI18n();
    const hidden = useMemo(() => new Set(props.hiddenFields ?? []), [props.hiddenFields]);

    const recordQuery = useEntityRecord(props.entity, props.recordId);

    if (ctx.loading || recordQuery.isPending) {
        return <InlineSkeleton count={Math.max(3, ctx.fields.size)} className={props.className} />;
    }
    if (ctx.error) {
        return <InlineAlert className={props.className}>{thrownTextOf(ctx.error)}</InlineAlert>;
    }
    if (ctx.fields.size === 0) {
        return (
            <InlineAlert className={props.className}>
                {t('forms.entityNotFound', { entity: props.entity })}
            </InlineAlert>
        );
    }
    if (recordQuery.isError) {
        const msg = recordQuery.error instanceof Error
            ? thrownTextOf(recordQuery.error)
            : String(recordQuery.error);
        return <InlineAlert className={props.className}>{msg}</InlineAlert>;
    }

    const recordData = (recordQuery.data ?? {}) as Record<string, unknown>;
    const visibleFields = Array.from(ctx.fields.values()).filter((f) => !hidden.has(f.name));

    return (
        <dl className={props.className}>
            {visibleFields.map((field) => (
                <div key={field.name} className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2 border-b last:border-b-0">
                    <dt className="text-sm font-medium text-muted-foreground">
                        {field.label ?? field.name}
                    </dt>
                    <dd className="text-sm sm:col-span-2">
                        <FieldDisplay field={field} value={(Object.prototype.hasOwnProperty.call(recordData, field.name) ? recordData[field.name] : undefined)} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export function EntityRecordDetail(props: EntityRecordDetailProps): React.JSX.Element {
    const outerEntityCtx = useContext(EntityContext);
    if (!outerEntityCtx || outerEntityCtx.entity !== props.entity) {
        return (
            <EntityProvider entity={props.entity}>
                <EntityRecordDetailBody {...props} />
            </EntityProvider>
        );
    }
    return <EntityRecordDetailBody {...props} />;
}
