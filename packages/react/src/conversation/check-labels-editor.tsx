// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What a staged rule says to the people it stops. The platform writes each staged check's
// label — its name, and the text for the person it refuses or holds, which a confirmation's pause
// shows — in every locale, from the rule; the person reads it here before applying, and can rewrite it. A rule the
// platform could not put into words has none, which an apply refuses until it is written here.

import { useCallback, useEffect, useState } from 'react';
import { usePrimitives } from '../provider/index.js';
import { useI18n, type LibraryI18n } from '../i18n/use-i18n.js';
import type { CheckLabelLocale, CheckLabelText, StagedCheckLabelView } from './types.js';

const LOCALES: readonly CheckLabelLocale[] = ['en', 'es'];

/** The name each locale is shown by, in the reader's language: a `t` call per key, as the key census reads them. */
const LANGUAGE: Readonly<Record<CheckLabelLocale, (t: LibraryI18n['t']) => string>> = {
    en: (t) => t('conversation.changeset.language.en'),
    es: (t) => t('conversation.changeset.language.es'),
};

type Drafts = Readonly<Record<CheckLabelLocale, CheckLabelText>>;

const draftsOf = (staged: StagedCheckLabelView): Drafts => ({
    en: staged.labels.en ?? { label: '', description: '' },
    es: staged.labels.es ?? { label: '', description: '' },
});

/** Whether every locale has both texts written: what the server's apply requires. */
const complete = (drafts: Drafts): boolean =>
    LOCALES.every((locale) => drafts[locale].label.trim().length > 0 && drafts[locale].description.trim().length > 0);

/** Whether the words in a form are the ones the changeset holds. */
const sameAs = (drafts: Drafts, staged: StagedCheckLabelView): boolean =>
    LOCALES.every((locale) => {
        const held = staged.labels[locale];
        return held !== null && held.label === drafts[locale].label && held.description === drafts[locale].description;
    });

/**
 * A form's identity: its check, and the label it was opened from. A turn that relabels the check, or a
 * read after a save, hands a label of its own, so the form starts again from it rather than keep the
 * words it held — which could describe a rule the changeset no longer holds.
 */
const formKey = (staged: StagedCheckLabelView): string => `${staged.entity}.${staged.check}:${JSON.stringify(staged.labels)}`;

/** Whether a staged check is missing its label in some locale. */
export function isUnlabelled(staged: StagedCheckLabelView): boolean {
    return LOCALES.some((locale) => staged.labels[locale] === null);
}

export interface CheckLabelsEditorProps {
    readonly checkLabels: ReadonlyArray<StagedCheckLabelView>;
    /** Write one check's label in every locale; resolves `false` when the write was refused or failed. */
    readonly onSave: (entity: string, check: string, labels: Drafts) => Promise<boolean>;
    readonly disabled: boolean;
    /** Whether some form holds words the changeset does not: an apply would publish the others. */
    readonly onUnsavedChange: (unsaved: boolean) => void;
}

export function CheckLabelsEditor({ checkLabels, onSave, disabled, onUnsavedChange }: CheckLabelsEditorProps): React.JSX.Element | null {
    const { t } = useI18n();
    const [unsaved, setUnsaved] = useState<ReadonlySet<string>>(new Set());
    const onFormUnsaved = useCallback((key: string, isUnsaved: boolean): void => {
        setUnsaved((current) => {
            if (current.has(key) === isUnsaved) return current;
            const next = new Set(current);
            if (isUnsaved) next.add(key);
            else next.delete(key);
            return next;
        });
    }, []);
    // Only the forms on screen count: one a turn replaced took its unsaved words with it.
    const shown = new Set(checkLabels.map(formKey));
    const anyUnsaved = [...unsaved].some((key) => shown.has(key));
    useEffect(() => {
        onUnsavedChange(anyUnsaved);
    }, [anyUnsaved, onUnsavedChange]);
    if (checkLabels.length === 0) return null;
    return (
        <div className="flex flex-col gap-2" data-testid="changeset-check-labels">
            <span className="text-xs font-semibold text-foreground">{t('conversation.changeset.labelsTitle')}</span>
            <p className="text-xs text-muted-foreground">{t('conversation.changeset.labelsHint')}</p>
            {checkLabels.map((staged) => (
                <CheckLabelForm key={formKey(staged)} formId={formKey(staged)} staged={staged} onSave={onSave} onUnsaved={onFormUnsaved} disabled={disabled} />
            ))}
        </div>
    );
}

function CheckLabelForm({ formId, staged, onSave, onUnsaved, disabled }: {
    readonly formId: string;
    readonly staged: StagedCheckLabelView;
    readonly onSave: CheckLabelsEditorProps['onSave'];
    readonly onUnsaved: (key: string, unsaved: boolean) => void;
    readonly disabled: boolean;
}): React.JSX.Element {
    const { Button, Input, Label, Textarea } = usePrimitives();
    const { t } = useI18n();
    const [drafts, setDrafts] = useState<Drafts>(() => draftsOf(staged));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const id = `check-label-${staged.entity}-${staged.check}`;
    // A rule with no label opens on empty fields, which are no edit: its missing label already holds
    // Apply. Any other form is unsaved once its words differ from the changeset's.
    const typed = LOCALES.some((locale) => drafts[locale].label !== '' || drafts[locale].description !== '');
    const isUnsaved = isUnlabelled(staged) ? typed : !sameAs(drafts, staged);
    useEffect(() => {
        onUnsaved(formId, isUnsaved);
    }, [formId, isUnsaved, onUnsaved]);
    useEffect(() => (): void => onUnsaved(formId, false), [formId, onUnsaved]);

    const edit = (locale: CheckLabelLocale, key: keyof CheckLabelText, value: string): void => {
        setDrafts((current) => ({ ...current, [locale]: { ...current[locale], [key]: value } }));
    };

    const save = async (): Promise<void> => {
        if (!complete(drafts)) {
            setError(t('conversation.changeset.labelsRequired'));
            return;
        }
        setSaving(true);
        setError(null);
        const saved = await onSave(staged.entity, staged.check, drafts);
        setSaving(false);
        if (!saved) setError(t('conversation.changeset.labelsSaveFailed'));
    };

    return (
        <div className="flex flex-col gap-1 rounded border border-border p-2" data-testid="changeset-check-label" data-check={`${staged.entity}.${staged.check}`}>
            <span className="font-mono text-xs text-foreground">{staged.entity}.{staged.check}</span>
            {isUnlabelled(staged) ? (
                <p className="text-xs text-destructive" role="alert" data-testid="changeset-check-label-missing">
                    {t('conversation.changeset.labelsMissing')}
                </p>
            ) : null}
            {LOCALES.map((locale) => {
                const language = LANGUAGE[locale](t);
                return (
                    <div key={locale} className="flex flex-col gap-1">
                        <Label htmlFor={`${id}-${locale}-label`} className="text-xs">{t('conversation.changeset.labelName', { language })}</Label>
                        <Input
                            id={`${id}-${locale}-label`}
                            value={drafts[locale].label}
                            onChange={(e) => edit(locale, 'label', e.target.value)}
                            disabled={disabled || saving}
                            data-testid={`changeset-check-label-${locale}-label`}
                        />
                        <Label htmlFor={`${id}-${locale}-description`} className="text-xs">{t('conversation.changeset.labelText', { language })}</Label>
                        <Textarea
                            id={`${id}-${locale}-description`}
                            value={drafts[locale].description}
                            onChange={(e) => edit(locale, 'description', e.target.value)}
                            disabled={disabled || saving}
                            rows={2}
                            data-testid={`changeset-check-label-${locale}-description`}
                        />
                    </div>
                );
            })}
            {error ? (
                <p className="text-xs text-destructive" role="alert" data-testid="changeset-check-label-error">{error}</p>
            ) : null}
            <div className="flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={() => void save()} disabled={disabled || saving} data-testid="changeset-check-label-save">
                    {saving ? t('conversation.changeset.labelsSaving') : t('conversation.changeset.labelsSave')}
                </Button>
            </div>
        </div>
    );
}
