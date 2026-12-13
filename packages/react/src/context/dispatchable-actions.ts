// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { UserToolCatalog, UserVisibleActionTool } from '@zarel-ai/sdk';

/**
 * THE ACTIONS THIS USER MAY DISPATCH BY NAME — and the fallback that keeps a published client
 * working against a server that predates the field.
 *
 * `dispatchable_actions` is every GRANTED action, exposure irrelevant, which is what an action
 * button needs: an unexposed action has no MCP tool and is still dispatchable, and the bare
 * `/runtime/records` surface answers `action_required` for a verb carrying a named action — so a
 * missing button leaves that verb with no path at all.
 *
 * `actions` IS THE FALLBACK, NOT A SYNONYM. This package and `runtime-api` version independently,
 * so a consumer can hold a new `@zarel-ai/react` against an older binary whose catalogue carries
 * only `actions` — which, on that binary, meant every granted action. Reading the new field alone
 * would render zero buttons there: the same regression this change repairs, arriving by version
 * skew instead. On a current server `actions` is the narrower TOOL surface and is never reached,
 * because `dispatchable_actions` is present whenever it is.
 *
 * NOT for a stale CACHE, which an earlier draft of this comment claimed: the same change bumped
 * `CATALOG_SHAPE_VERSION` in the ETag, so an older `If-None-Match` no longer matches and the
 * server answers 200 with the new body. Version skew between the two packages is the whole
 * reason, and it is enough of one.
 */
export function dispatchableActionsOf(catalog: UserToolCatalog): ReadonlyArray<UserVisibleActionTool> {
    return catalog.dispatchable_actions ?? catalog.actions ?? [];
}
