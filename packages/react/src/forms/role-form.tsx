// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <RoleForm>.
 *
 * Drop-in component: composes RoleFormProvider with what the roles route writes (`name` on
 * create, `auto_assign`) and a read-only view of the labels a contract publish resolved.
 * Field validation is provided by the provider's zod resolver; inline error messages render under
 * each input.
 *
 * The component accepts an optional `submitFn` extension
 * point that overrides the default RolesFetcher.update / .create path.
 */
import * as React from 'react';
import { Controller } from 'react-hook-form';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/use-primitives.js';
import { InlineAlert } from '../lib/inline-alert.js';
import { PublishedLabels } from './published-labels.js';
import {
    RoleFormProvider,
    useRoleForm,
    type RoleSubmitFn,
} from './role-form-provider.js';
import type { RoleEdit, LocalizedContent } from './types.js';

export interface RoleFormProps {
    role?: string;
    submitFn?: RoleSubmitFn;
    onSuccess?: (saved: RoleEdit) => void;
    onCancel?: () => void;
}

export function RoleForm(props: RoleFormProps): React.ReactElement {
    return (
        <RoleFormProvider {...props}>
            <RoleFormBody />
        </RoleFormProvider>
    );
}

function RoleFormBody(): React.ReactElement {
    const { t } = useI18n();
    const { Button, Input, Label } = usePrimitives();
    const { form, mode, submit, cancel, isSubmitting, isLoadingInitial, draftRecovery, serverError } = useRoleForm();

    if (isLoadingInitial) {
        return <output aria-live="polite">{t('common.loading' as never) || 'Loading…'}</output>;
    }

    const onSubmit = (e: React.FormEvent): void => {
        e.preventDefault();
        // A refusal is shown below (`serverError`); the rethrow is for a host awaiting `submit()`.
        submit().catch(() => undefined);
    };

    const rawNameError = form.formState.errors.name?.message as string | undefined;
    // Static key references so check-key-coverage sees the Zod-derived
    // messages as live consumers of the catalog entries.
    const nameError = rawNameError === 'roles.validation.namePattern'
        ? t('roles.validation.namePattern')
        : rawNameError;

    const i18nValue = form.watch('i18n') as LocalizedContent | undefined;

    return (
        <form
            onSubmit={onSubmit}
            aria-label={t('roles.form.label' as never) || 'Role form'}
            noValidate
            className="flex flex-col gap-4"
        >
            {draftRecovery.revoked && (
                <DraftRecoveryPanel
                    draft={draftRecovery.draft}
                    onCopy={() => void draftRecovery.copyToClipboard()}
                    onDismiss={() => draftRecovery.clear()}
                />
            )}

            <div data-field="name" className="flex flex-col gap-1.5">
                <Label htmlFor="role-name">{t('roles.field.name' as never) || 'Name'}</Label>
                <Controller
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <Input
                            id="role-name"
                            value={field.value ?? ''}
                            onChange={(e) => field.onChange((e.target as HTMLInputElement).value)}
                            readOnly={mode === 'update'}
                            aria-invalid={Boolean(nameError)}
                            aria-describedby={nameError ? 'role-name-error' : undefined}
                        />
                    )}
                />
                {nameError && (
                    <span id="role-name-error" role="alert" data-field-error className="text-xs text-destructive">
                        {nameError}
                    </span>
                )}
            </div>

            <div data-field="auto_assign" className="flex items-center gap-2">
                <Controller
                    control={form.control}
                    name="auto_assign"
                    render={({ field }) => (
                        <Input
                            id="role-auto-assign"
                            type="checkbox"
                            className="h-4 w-4"
                            checked={field.value === true}
                            onChange={(e) => field.onChange((e.target as HTMLInputElement).checked)}
                        />
                    )}
                />
                <Label htmlFor="role-auto-assign">
                    {t('roles.field.autoAssign' as never) || 'Every person holds this role'}
                </Label>
            </div>

            {/*
              * READ-ONLY, AND THAT IS THE FIX. `contract.roles` has had no `label` or
              * `description` column since spec-047: labels live in `contract."semantics/labels"`
              * and are written by a contract publish, and the route refuses `i18n` by name. This
              * section was an editor whose value no save stored, with a control to add a locale
              * nothing could create. It now shows what the publish resolved, the way `name` above
              * is shown and not edited once the role exists, and the note says where a label is
              * changed. A role being created has no published label, so create mode shows the note
              * alone.
              */}
            <PublishedLabels
                i18n={mode === 'update' ? i18nValue : undefined}
                testIdPrefix="role-form"
                labelText={t('roles.field.label' as never) || 'Label'}
                descriptionText={t('roles.field.description' as never) || 'Description'}
            />

            {serverError && <InlineAlert>{serverError.message}</InlineAlert>}

            <div data-actions className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={cancel} disabled={isSubmitting} data-testid="role-form-cancel">
                    {t('roles.cancel' as never) || 'Cancel'}
                </Button>
                <Button type="submit" disabled={isSubmitting} data-testid="role-form-submit">
                    {isSubmitting
                        ? (t('roles.submitting' as never) || 'Saving…')
                        : (mode === 'create'
                            ? (t('roles.create' as never) || 'Create role')
                            : (t('roles.save' as never) || 'Save changes'))}
                </Button>
            </div>
        </form>
    );
}

interface DraftRecoveryPanelProps {
    readonly draft: RoleEdit | undefined;
    readonly onCopy: () => void;
    readonly onDismiss: () => void;
}

function DraftRecoveryPanel(props: DraftRecoveryPanelProps): React.ReactElement {
    const { t } = useI18n();
    const { Button } = usePrimitives();
    return (
        <aside role="alert" data-testid="role-form-draft-recovery" className="rounded-md border border-destructive/50 bg-destructive/5 p-4 flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{t('roles.draftRecovery.title' as never) || 'Authorisation revoked'}</h3>
            <p className="text-sm">{t('roles.draftRecovery.body' as never) || 'Your edits were not saved. Copy the draft below before navigating away.'}</p>
            <pre data-testid="role-form-draft-recovery-payload" className="overflow-auto rounded bg-muted/50 p-2 text-xs">{JSON.stringify(props.draft, null, 2)}</pre>
            <div className="flex gap-2">
                <Button type="button" onClick={props.onCopy} data-testid="role-form-draft-recovery-copy">
                    {t('roles.draftRecovery.copy' as never) || 'Copy to clipboard'}
                </Button>
                <Button type="button" variant="outline" onClick={props.onDismiss} data-testid="role-form-draft-recovery-dismiss">
                    {t('roles.draftRecovery.dismiss' as never) || 'Dismiss'}
                </Button>
            </div>
        </aside>
    );
}
