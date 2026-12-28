// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <RoleDetail>.
 *
 * Composes RoleForm + a "Referenced by" panel that lists policies,
 * transitions, and flow steps that name this role. References come from
 * RoleEdit.referencedBy (populated server-side or by a follow-up fetch
 * that the host wires through onSaved callbacks).
 *
 * Delete is gated when references exist; the panel just refuses
 * with a helpful message — actual delete API call is the host's
 * responsibility via the onDelete callback.
 */
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useI18n } from '../i18n/use-i18n.js';
import { usePrimitives } from '../provider/use-primitives.js';
import { RoleForm } from '../forms/role-form.js';
import { requireDefaultRolesFetcher } from '../fetchers/roles-fetcher.js';
import type { RoleEdit, RoleReference } from '../forms/types.js';
import { resolveLabel } from '../i18n/locale-resolution.js';
import { useRoleAccess } from './role-access.js';
import { RoleAccessSummary } from './role-access-summary.js';
import { RoleTitle } from './role-title.js';

export interface RoleDetailProps {
    role: string;
    onDelete?: (roleName: string) => void;
    onSaved?: (saved: RoleEdit) => void;
}

export function RoleDetail(props: RoleDetailProps): React.ReactElement {
    const { t, locale } = useI18n();
    const { Button } = usePrimitives();
    const access = useRoleAccess();

    // See role-list.tsx for the timing rationale: always-enabled query, let
    // queryFn throw if the fetcher hasn't been registered yet.
    const detailQuery = useQuery({
        queryKey: ['@zarel-ai/react', 'roles', props.role, 'detail'] as const,
        queryFn: () => requireDefaultRolesFetcher().get(props.role),
    });

    // FR-002 — Result<Role, ParseError>. referencedBy is a server-derived
    // field preserved by `.passthrough()` but not typed by the schema.
    const okValue = detailQuery.data && detailQuery.data.ok ? detailQuery.data.value : undefined;
    const references: ReadonlyArray<RoleReference> =
        ((okValue as { referencedBy?: ReadonlyArray<RoleReference> } | undefined)?.referencedBy) ?? [];
    const canDelete = references.length === 0;

    return (
        <article data-testid={`role-detail-${props.role}`} aria-label={t('roles.detail.label' as never) || 'Role detail'} className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold" data-testid="role-detail-title">
                <RoleTitle label={resolveLabel(okValue?.i18n, locale, props.role)} name={props.role} />
            </h2>
            <RoleAccessSummary role={props.role} access={access} />
            <RoleForm role={props.role} onSuccess={props.onSaved} />

            <section aria-label={t('roles.detail.referencedBy' as never) || 'Referenced by'} data-testid="role-detail-references">
                <h3 className="font-medium">{t('roles.detail.referencedByHeading' as never) || 'Referenced by'}</h3>
                {references.length === 0 ? (
                    <p data-testid="role-detail-no-references">
                        {t('roles.detail.noReferences' as never) || 'No references — this role can be deleted safely.'}
                    </p>
                ) : (
                    <ul data-testid="role-detail-reference-list" className="flex flex-col gap-1">
                        {references.map((ref, i) => (
                            <li key={`${ref.kind}-${ref.identifier}-${i}`} className="flex items-baseline gap-2">
                                <code className="text-xs text-muted-foreground">{ref.kind}</code>
                                <a href={ref.path} className="underline">{ref.identifier}</a>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {props.onDelete && (
                <div data-actions data-testid="role-detail-delete-block">
                    <Button
                        type="button"
                        onClick={() => canDelete && props.onDelete?.(props.role)}
                        disabled={!canDelete}
                        data-testid="role-detail-delete"
                    >
                        {t('roles.delete' as never) || 'Delete role'}
                    </Button>
                    {!canDelete && (
                        <span role="alert" data-testid="role-detail-delete-refused">
                            {t('roles.deleteRefused' as never) || 'Cannot delete — role is referenced. Remove references first.'}
                        </span>
                    )}
                </div>
            )}
        </article>
    );
}
