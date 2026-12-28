// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * How many people hold a role and what it may do, under the role's name in the list and in the detail.
 * Each part is shown only once its read answered: a role is still listed when a count is unknown.
 * What it may do reads in the contract's words: the entity by its label, each action as a verb in the
 * reader's language ("Activos: crear, ver, modificar").
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { actionLabel, grantTargetLabel } from '../context/contract-wording.js';
import { useContractWording } from '../context/use-contract-wording.js';
import type { RoleAccess } from './role-access.js';

export function RoleAccessSummary({ role, access }: { readonly role: string; readonly access: RoleAccess }): React.ReactElement {
    const { t } = useI18n();
    const wording = useContractWording();
    const holders = access.holders(role);
    const summary = access.summary(role);
    return (
        <div data-testid={`role-access-${role}`} className="flex flex-col gap-2 text-sm">
            {holders !== undefined && (
                <p data-testid={`role-holders-${role}`} className="text-muted-foreground">
                    {holders === 1 ? t('roles.holders.one') : t('roles.holders.other', { count: holders })}
                </p>
            )}
            {summary !== undefined && (
                <div data-testid={`role-summary-${role}`} className="flex flex-col gap-1">
                    <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t('roles.summary.label')}</span>
                    {summary.length === 0 ? (
                        <p>{t('roles.summary.none')}</p>
                    ) : (
                        <ul className="flex flex-col gap-0.5">
                            {summary.map((row) => (
                                <li key={row.on}>
                                    {t('roles.summary.row', {
                                        on: grantTargetLabel(t, wording, row.on),
                                        actions: row.actions.map((a) => actionLabel(t, a)).join(', '),
                                    })}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
