// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { UserVisibleAction } from '@zarel-ai/sdk';
import { useEntityContext } from './entity-context.js';

export type EntityVerb = UserVisibleAction['action'];

export interface EntityPermittedActions {
    /**
     * True once the user catalog has resolved for this entity (i.e. not
     * loading). Affordances should treat `ready === false` as "unknown", not
     * "denied" — a transient empty context during catalog load must never read
     * as a permanent denial.
     */
    readonly ready: boolean;
    /**
     * True iff the current user is authorized for `verb` on this entity, per the
     * contract-derived user tool-catalog (server-projected per-user in
     * `filterToolCatalogForUser`). Returns false while the catalog is still
     * loading so callers can hide/disable an action until permission is known.
     */
    can(verb: EntityVerb): boolean;
    /**
     * True iff `verb` carries a named action, so the generic record write — the bare
     * `/runtime/records` surface `<EntityForm>`'s default submit uses — is refused
     * `action_required`, and the verb is performed by dispatching one of the entity's
     * `actionTools` instead. Read off the catalogue's `requires_named_action`, which the
     * server derives from the candidate set its write floor resolves. False while loading, and
     * for a verb the user may not perform at all — ask `can` for that.
     */
    requiresNamedAction(verb: EntityVerb): boolean;
}

/**
 * Read the current entity's per-user permitted CRUD verbs from `EntityContext`.
 * The source is the user tool-catalog, where each entity's `actions[]` is
 * already filtered to the verbs the user's roles authorize — so gating UI on
 * `can(verb)` is contract-driven and entity-agnostic (no hardcoded entity or
 * role names). Must be used under an `<EntityProvider>`.
 */
export function useEntityPermittedActions(): EntityPermittedActions {
    const ctx = useEntityContext();
    const ready = !ctx.loading;
    const allowed = new Set<EntityVerb>(ctx.actions.map((a) => a.action));
    return {
        ready,
        can: (verb: EntityVerb): boolean => ready && allowed.has(verb),
        requiresNamedAction: (verb: EntityVerb): boolean => ready && verbRequiresNamedAction(ctx.actions, verb),
    };
}

/**
 * Does the catalogue say `verb`'s generic record write is refused `action_required`? The
 * one reading of `requires_named_action` the hook, `<EntityForm>` and `<EntityFormProvider>`'s
 * default submit share.
 */
export function verbRequiresNamedAction(actions: ReadonlyArray<UserVisibleAction>, verb: EntityVerb): boolean {
    return actions.some((a) => a.action === verb && a.requires_named_action === true);
}
