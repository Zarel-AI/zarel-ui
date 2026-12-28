// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * THE BUTTONS READ THE DISPATCHABLE LIST, NOT THE TOOL SURFACE.
 *
 * `catalog.actions` is what `mcp-server` registers as an MCP alias: exposed actions only.
 * `catalog.dispatchable_actions` is every action the actor may dispatch BY NAME. An UNEXPOSED
 * action appears only in the second, and it still has to have a button — the bare
 * `/runtime/records` surface sets `enforceNamedActionRouting`, so a verb carrying a named action
 * answers `action_required` there. No button and no generic path is a verb with no path at all.
 *
 * THIS SUITE EXISTS BECAUSE THAT REGRESSION SHIPPED ONCE. The shared harness assigned one array
 * to both fields, so every other clause was byte-identical under either read and a revert to
 * `catalog.actions` passed them all.
 */
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EntityActions } from '../../index.js';
import {
    RenderEnv,
    buildCatalogWithActions,
    installMockFetcher,
    uninstallMockFetcher,
    makeAction,
} from './test-helpers.js';

describe('<EntityActions> reads the dispatchable list', () => {
    beforeEach(() => { installMockFetcher(); });
    afterEach(() => { uninstallMockFetcher(); });

    it('renders a button for an action that is dispatchable but NOT exposed', () => {
        const dispatchable = [makeAction({ name: 'archive_order', entity: 'orders', verb: 'create' }), makeAction({ name: 'escalate_order', entity: 'orders', verb: 'list' })];
        // The tool surface carries only the exposed one — this is the shape a real catalogue has
        // when a tenant declares `expose_as_mcp_tool: false` on `archive_order`.
        const exposedOnly = [makeAction({ name: 'escalate_order', entity: 'orders', verb: 'list' })];
        render(
            <RenderEnv catalog={buildCatalogWithActions(dispatchable, 'orders', exposedOnly)}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );

        expect(screen.getByTestId('entity-action-button-archive_order')).toBeTruthy();
        expect(screen.getByTestId('entity-action-button-escalate_order')).toBeTruthy();
    });

    it('falls back to `actions` against a server that predates the field', () => {
        // VERSION SKEW, not a synonym. This package and `runtime-api` version independently, so a
        // consumer can hold a new `@zarel-ai/react` against an older binary whose catalogue
        // carries only `actions` — which meant every granted action there. Reading the new field
        // alone renders zero buttons: the same regression, arriving by skew. NOT a stale cache —
        // the same change bumped `CATALOG_SHAPE_VERSION`, so a pre-change `If-None-Match` no longer
        // matches and the server answers 200 with the new body.
        const catalog = buildCatalogWithActions([makeAction({ name: 'archive_order', entity: 'orders', verb: 'create' })]);
        const asOldServer = { ...catalog, dispatchable_actions: undefined };
        render(
            <RenderEnv catalog={asOldServer}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );

        expect(screen.getByTestId('entity-action-button-archive_order')).toBeTruthy();
    });

    it('renders NOTHING when only the tool surface is populated', () => {
        // THE MIRROR, and its shape is deliberately one the SERVER CANNOT PRODUCE: `actions` is a
        // subset of `dispatchable_actions` there, and each field is omitted rather than emitted
        // empty. It is here to discriminate WHICH FIELD the provider reads — reading
        // `catalog.actions` renders a button — and it says so rather than implying it observes a
        // server-side property.
        render(
            <RenderEnv catalog={buildCatalogWithActions([], 'orders', [makeAction({ name: 'escalate_order', entity: 'orders', verb: 'list' })])}>
                <EntityActions entity="orders" />
            </RenderEnv>,
        );

        expect(screen.queryByTestId('entity-action-button-escalate_order')).toBeNull();
    });
});
