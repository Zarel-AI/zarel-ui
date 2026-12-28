// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Generic <LocaleFieldset> for one locale's label +
 * description inside a form. Replaces the hardcoded
 * "English labels" / "Spanish labels" fieldsets in flow-form.
 *
 * Caller supplies the locale code, the resolved display name (typically
 * via Intl.DisplayNames in the active UI locale), the current
 * field values, and either both change handlers or `readOnly`. This
 * component owns no state.
 *
 * `readOnly` is for a form whose route cannot write labels. A label lives in
 * `contract."semantics/labels"` and is written by a contract publish, so such a form shows what the
 * publish resolved rather than an editor whose value no save stores. The props are a union so an
 * editor cannot be half-wired, and a read-only fieldset cannot be handed a handler it never calls.
 */
import * as React from 'react';
import { usePrimitives } from '../provider/use-primitives.js';

interface LocaleFieldsetBaseProps {
    readonly locale: string;
    readonly displayName: string;
    readonly label: string;
    readonly description: string;
    /** Used to derive the input IDs and the data-testid; e.g. 'flow-form'. */
    readonly testIdPrefix: string;
    /** Optional caller hook for translated section/field labels. */
    readonly labelText?: string;
    readonly descriptionText?: string;
    /** The id of an element that explains both controls, e.g. why they are read-only. */
    readonly describedBy?: string;
}

interface EditableLocaleFieldsetProps extends LocaleFieldsetBaseProps {
    readonly readOnly?: false;
    readonly onLabelChange: (next: string) => void;
    readonly onDescriptionChange: (next: string) => void;
}

interface ReadOnlyLocaleFieldsetProps extends LocaleFieldsetBaseProps {
    readonly readOnly: true;
    readonly onLabelChange?: never;
    readonly onDescriptionChange?: never;
}

export type LocaleFieldsetProps = EditableLocaleFieldsetProps | ReadOnlyLocaleFieldsetProps;

export function LocaleFieldset(props: LocaleFieldsetProps): React.ReactElement {
    const { Input, Label, Textarea } = usePrimitives();
    const labelId = `${props.testIdPrefix}-${props.locale}-label`;
    const descriptionId = `${props.testIdPrefix}-${props.locale}-description`;
    const { onLabelChange, onDescriptionChange } = props;

    return (
        <fieldset
            data-testid={`${props.testIdPrefix}-locale-${props.locale}`}
            data-locale={props.locale}
            className="flex flex-col gap-2 rounded-md border p-3"
        >
            <legend className="px-1 text-sm font-medium">
                {props.displayName} <span className="opacity-50 text-xs">({props.locale})</span>
            </legend>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={labelId}>{props.labelText ?? 'Label'}</Label>
                <Input
                    id={labelId}
                    value={props.label}
                    readOnly={props.readOnly}
                    aria-describedby={props.describedBy}
                    onChange={onLabelChange === undefined
                        ? undefined
                        : (e): void => onLabelChange((e.target as HTMLInputElement).value)}
                />
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor={descriptionId}>{props.descriptionText ?? 'Description'}</Label>
                <Textarea
                    id={descriptionId}
                    value={props.description}
                    readOnly={props.readOnly}
                    aria-describedby={props.describedBy}
                    onChange={onDescriptionChange === undefined
                        ? undefined
                        : (e): void => onDescriptionChange((e.target as HTMLTextAreaElement).value)}
                />
            </div>
        </fieldset>
    );
}
