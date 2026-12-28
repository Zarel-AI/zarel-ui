// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The labels a contract publish resolved for one element, read-only.
 *
 * <RoleForm> and <FlowForm> edit elements whose routes cannot write labels: a label
 * lives in `contract."semantics/labels"` and is written by a contract publish. So each form shows
 * what the publish resolved, beside a note saying where a label is changed, and every control
 * names that note in `aria-describedby`, so a screen reader announces the reason with the field.
 *
 * `i18n` is `undefined` for an element being created: nothing has been published for it, so the
 * note renders alone. Only the locales the publish carries render. `localesToRender` also adds the
 * active UI locale, so that an editor can start a label there; read-only, that locale would be an
 * empty box claiming the published label is blank.
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { localizedField } from '../i18n/locale-resolution.js';
import { LocaleFieldset } from './locale-fieldset.js';
import type { LocalizedContent } from './types.js';

export interface PublishedLabelsProps {
    readonly i18n: LocalizedContent | undefined;
    /** Used to derive the note's id and every data-testid; e.g. 'role-form'. */
    readonly testIdPrefix: string;
    readonly labelText: string;
    readonly descriptionText: string;
}

export function PublishedLabels(props: PublishedLabelsProps): React.ReactElement {
    const { t, locale } = useI18n();
    const noteId = `${props.testIdPrefix}-labels-note`;
    const locales = Object.keys(props.i18n ?? {});
    let dn: Intl.DisplayNames | undefined;
    if (locales.length > 0) {
        try { dn = new Intl.DisplayNames([locale], { type: 'language' }); } catch { dn = undefined; }
    }

    return (
        <>
            <p id={noteId} data-testid={noteId} className="text-xs text-muted-foreground">
                {t('common.labelsSetByPublish') || 'Labels and descriptions come from the published contract.'}
            </p>
            {locales.map((loc) => (
                <LocaleFieldset
                    key={loc}
                    readOnly
                    describedBy={noteId}
                    locale={loc}
                    displayName={dn?.of(loc) ?? loc}
                    label={localizedField(props.i18n, loc, 'label')}
                    description={localizedField(props.i18n, loc, 'description')}
                    testIdPrefix={props.testIdPrefix}
                    labelText={props.labelText}
                    descriptionText={props.descriptionText}
                />
            ))}
        </>
    );
}
