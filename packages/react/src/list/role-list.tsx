// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * <RoleList>.
 *
 * Lists all roles in the active contract. Labels render in the active
 * locale via a simple resolution chain (active locale → 'en' → name).
 * "+ New" calls back to the host for routing — the library does not
 * mount RoleForm itself, keeping the list strictly read-only.
 */
import * as React from 'react';
import { thrownTextOf } from '@zarel-ai/sdk/errors';
import { useQuery } from '@tanstack/react-query';
import { useI18n } from '../i18n/use-i18n';
import { usePrimitives } from '../provider/use-primitives';
import { requireDefaultRolesFetcher } from '../fetchers/roles-fetcher';
import { isOk, type Role } from '../fetchers/schemas';
import { ResourceLoadError } from '../forms/resource-load-error';
import { resolveLabel } from '../i18n/locale-resolution';

export interface RoleListProps {
    onSelect?: (roleName: string) => void;
    onCreate?: () => void;
    /**
     * Optional host-supplied override for the load-error message. Returns a
     * string to render in place of the default error text, or `undefined` to
     * fall back to the default. Lets the host recognise deployment-specific
     * failures (e.g. the proxy's contract-plane-unavailable signal) without this
     * generic component depending on the host's plane-error seam (DI, not a
     * duplicated wire code).
     */
    resolveErrorMessage?: (error: unknown) => string | undefined;
}

export function RoleList(props: RoleListProps): React.ReactElement {
    const { t, locale } = useI18n();
    const { Button } = usePrimitives();

    // The query is always enabled — the dashboard-registered fetcher is set
    // by an effect that may fire after this component first mounts, so gating
    // on a render-time fetcher value would trap us in a not-configured state
    // even after setup completes. queryFn throws if the fetcher is still
    // missing at execution time; that error surfaces via query.error.
    const rolesQuery = useQuery({
        queryKey: ['@zarel-ai/react', 'roles', 'list'] as const,
        queryFn: () => requireDefaultRolesFetcher().list(),
    });

    if (rolesQuery.error) {
        const msg = thrownTextOf(rolesQuery.error);
        const override = props.resolveErrorMessage?.(rolesQuery.error);
        return (
            <p data-testid="role-list-not-configured" role="alert">
                {override ?? (t(msg as never) || msg)}
            </p>
        );
    }

    if (rolesQuery.isPending) {
        return <output aria-live="polite" data-testid="role-list-loading">{t('common.loading' as never) || 'Loading…'}</output>;
    }

    // FR-002 / FR-004 — narrow on Result; render fallback on parse failure.
    const result = rolesQuery.data;
    if (!result || !isOk(result)) {
        return (
            <ResourceLoadError
                family="roles"
                responseKind="list"
                onRetry={() => void rolesQuery.refetch()}
                issues={result && !isOk(result) ? result.error.issues : undefined}
            />
        );
    }
    const items: ReadonlyArray<Role> = result.value;

    return (
        <section aria-label={t('roles.list.label' as never) || 'Roles'} data-testid="role-list">
            <header>
                <h2>{t('roles.list.heading' as never) || 'Roles'}</h2>
                {props.onCreate && (
                    <Button type="button" onClick={props.onCreate} data-testid="role-list-new">
                        {t('roles.new' as never) || '+ New role'}
                    </Button>
                )}
            </header>
            {items.length === 0 ? (
                <p data-testid="role-list-empty">{t('roles.list.empty' as never) || 'No roles declared yet.'}</p>
            ) : (
                <ul data-testid="role-list-items">
                    {items.map((role) => {
                        const label = resolveLabel(role.i18n, locale, role.name);
                        return (
                            <li key={role.name} data-testid={`role-list-item-${role.name}`}>
                                <button
                                    type="button"
                                    onClick={() => props.onSelect?.(role.name)}
                                    data-role-name={role.name}
                                >
                                    <strong>{label}</strong>
                                    {label !== role.name && <code>{role.name}</code>}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
