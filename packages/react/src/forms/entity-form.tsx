// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Drop-in <EntityForm> — composes <EntityFormProvider> + <DefaultFormLayout>.
// The 90% case: one line of JSX produces a working create or update form.
// Spec 013 FR-A01, FR-A13, FR-A14, FR-A16.

import { useContext } from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { EntityContext, useEntityContext } from '../context/entity-context.js';
import { EntityProvider } from '../context/entity-provider.js';
import { verbRequiresNamedAction } from '../context/use-entity-permitted-actions.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { InlineSkeleton } from '../lib/inline-skeleton.js';
import { useI18n } from '../i18n/use-i18n.js';
import { EntityFormProvider } from './entity-form-provider.js';
import type { EntityFormProviderProps } from './entity-form-provider.js';
import { DefaultFormLayout } from './default-form-layout.js';

export interface EntityFormProps extends Omit<EntityFormProviderProps, 'children'> {
    className?: string;
    /** Offer Save before anything is edited, for a write nothing has to be typed for. */
    submitWhenPristine?: boolean;
}

// Renders the catalog status (loading / error / not-found) or delegates to
// the form body when the catalog has the entity. Must be inside an
// <EntityProvider>.
function EntityFormBody(props: EntityFormProps): React.JSX.Element {
    const ctx = useEntityContext();
    const { t } = useI18n();
    if (ctx.loading) {
        return <InlineSkeleton count={3} />;
    }
    if (ctx.error) {
        return <InlineAlert>{thrownTextOf(ctx.error)}</InlineAlert>;
    }
    if (ctx.fields.size === 0) {
        return <InlineAlert>{t('forms.entityNotFound', { entity: props.entity })}</InlineAlert>;
    }
    // The default submit writes through the bare `/runtime/records` surface, which refuses
    // a verb carrying a named action `action_required`. Say so instead of offering a Save that
    // cannot succeed. A caller-supplied `submitFn` owns its own mutation — it may dispatch the
    // action — so the form is theirs to render.
    if (props.submitFn === undefined && verbRequiresNamedAction(ctx.actions, props.mode)) {
        return <InlineAlert>{t('forms.verbRequiresNamedAction', { entity: props.entity })}</InlineAlert>;
    }
    const { submitWhenPristine, ...provider } = props;
    return (
        <EntityFormProvider {...provider}>
            <DefaultFormLayout className={props.className} submitWhenPristine={submitWhenPristine} />
        </EntityFormProvider>
    );
}

export function EntityForm(props: EntityFormProps): React.JSX.Element {
    // Hooks must run unconditionally (rules-of-hooks). Read outer context first.
    const outerEntityCtx = useContext(EntityContext);
    const { t } = useI18n();

    // FR-A14: mode='update' requires either recordId or initialValues.
    if (props.mode === 'update' && props.recordId === undefined && props.initialValues === undefined) {
        return (
            <InlineAlert>
                {t('forms.updateModeRequiresId')}
            </InlineAlert>
        );
    }

    if (!outerEntityCtx || outerEntityCtx.entity !== props.entity) {
        return (
            <EntityProvider entity={props.entity}>
                <EntityFormBody {...props} />
            </EntityProvider>
        );
    }
    return <EntityFormBody {...props} />;
}
