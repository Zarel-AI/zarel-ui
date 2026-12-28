// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Internal default layout used by drop-in <EntityForm>. NOT exported.
// Renders the catalog's non-hidden fields vertically with a single submit
// row. Spec 013 FR-A06 + D9.

import { usePrimitives } from '../provider/index.js';
import { useEntityContext } from '../context/entity-context.js';
import { useI18n } from '../i18n/use-i18n.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { EntityFormField } from './entity-form-field.js';
import { useEntityFormContext } from './entity-form-context.js';

export interface DefaultFormLayoutProps {
    className?: string;
    /** Offer Save before anything is edited. */
    submitWhenPristine?: boolean;
}

export function DefaultFormLayout({ className, submitWhenPristine }: DefaultFormLayoutProps): React.JSX.Element {
    const { Button } = usePrimitives();
    const { t } = useI18n();
    const formCtx = useEntityFormContext();
    const entityCtx = useEntityContext();

    const onSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
        e.preventDefault();
        void formCtx.submit();
    };

    const isPending = formCtx.isCreating || formCtx.isUpdating;
    const submitDisabled = (!submitWhenPristine && !formCtx.form.formState.isDirty) || isPending;
    const visibleFields = Array.from(entityCtx.fields.values()).filter(
        (f) => !formCtx.hiddenFields.has(f.name),
    );

    return (
        <form onSubmit={onSubmit} className={className} noValidate>
            <div className="flex flex-col gap-4">
                {visibleFields.map((f) => (
                    <EntityFormField key={f.name} name={f.name} />
                ))}
            </div>
            {formCtx.serverError && (
                <div className="mt-4">
                    <InlineAlert>{formCtx.serverError.message}</InlineAlert>
                </div>
            )}
            <div className="mt-4 flex justify-end">
                <Button
                    type="submit"
                    disabled={submitDisabled}
                    aria-disabled={submitDisabled}
                >
                    {isPending ? t('forms.submitting') : t('forms.submit')}
                </Button>
            </div>
        </form>
    );
}
