// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — reusable Conversation component view model.
//
// Self-contained: the conversation module imports NOTHING from `@zarel-ai/sdk` (the
// host's ConversationFetcher maps wire shapes → these types). This keeps the public
// library decoupled from the SDK wire evolution and makes the purity gate
// (QI-001) trivially hold — no SDK client, no transport, not even SDK types.

/** Tooling/service scope of a conversation. Immutable for the session's lifetime. */
export type ConversationScope = 'runtime' | 'contract';

/** A single rendered turn. */
export interface ConversationTurnView {
    /** Ordering key within the session. Local optimistic/error turns use negative values. */
    turnNumber: number;
    role: 'user' | 'assistant' | 'system';
    content: string;
    /** Optimistic user turn awaiting the send response (local only). */
    pending?: boolean;
    /** Inline error turn (a 4xx surfaced in-thread). */
    error?: boolean;
    /**
     * The `X-Request-Id` of the call this turn reports, present ONLY on an error turn
     * whose text is the generic message — i.e. one that tells the reader nothing they
     * can act on. It is the handle an operator greps by: every runtime response carries
     * it as a header and inside the error envelope, and the request-context middleware
     * logs it for every response ≥ 400.
     *
     * Absent when the failure carried no id (a transport failure never reached a server)
     * and when the server's own words are shown instead — a 4xx says what the CALLER did
     * wrong, so the reader has the answer already and a correlation id is clutter.
     */
    requestId?: string;
}

/** One selectable, use-able assistant service for the selector. */
export interface LlmServiceOption {
    /** Stable identifier; the value sent as the per-turn service override. */
    name: string;
    /** Display label: the one the contract declares for the service, in the reader's language. */
    label: string;
}

/** A reference to a created/resumed conversation. */
export interface ConversationSessionRef {
    sessionKey: string;
    scope: ConversationScope;
}

/**
 * A confirmation the session is waiting on. The contract requires the user's consent before the
 * write it paused runs, and only an explicit decision gives it: a message saying "yes" does not.
 */
export interface PendingConfirmationView {
    /** Addresses the decision. One-shot: a decision clears it, a re-challenge replaces it. */
    id: string;
    /** `action` — a single governed write; `flow` — a workflow paused on a confirmation step. */
    scope: 'action' | 'flow';
    /** What the user is being asked to confirm, as the runtime composed it. */
    prompt?: string;
    /** When the confirmation expires. A decision after it is asked again. */
    expiresAt?: string;
}

/**
 * A person-run external server a call of the turn was refused for, because the person has not
 * connected their account to it (ADR-0152 D4). Nothing was sent to it. The person connects once,
 * on the server's own authorization server, and asks again.
 */
export interface ConnectionRequiredView {
    /** The server's declared namespace: what the connection is started for. */
    namespace: string;
}

/** A decision on a pending confirmation. */
export type ConfirmationDecision = 'confirm' | 'decline';

/** The minimal result the component needs from a send. */
export interface ConversationSendResult {
    success: boolean;
    message: string;
    error?: string;
    /**
     * The number the server kept the person's turn under. The turn the client showed is that row
     * from then on, whatever words each side holds: a decision is shown as the control's label and
     * kept in the server's words for it, and matching them by text rendered it twice.
     */
    turnNumber?: number;
    /**
     * The number the server keeps the reply under, when the turn was answered `202` and its reply
     * read once it settled. The stream may have brought that row in first; the reply is that
     * row, and never shown twice.
     */
    answerTurnNumber?: number;
    /** Present while the session waits on a confirmation after this turn. */
    pendingConfirmation?: PendingConfirmationView;
    /** The servers the person must connect to before a call this turn made can be sent. */
    connectionsRequired?: ConnectionRequiredView[];
    /**
     * Set by a contract-scope send once a turn has staged into the
     * session's pending changeset. Drives the <ChangesetRegion>. Absent for
     * runtime conversation (which has no authoring surface) and for read-only
     * contract turns.
     */
    changesetId?: string;
}

/** One normalized staged change for display (host maps the wire diff). */
export interface ChangesetChange {
    /** `+` added · `~` modified · `-` removed · `other` anything else. */
    kind: 'add' | 'modify' | 'remove' | 'other';
    label: string;
}

/** The view-model the <ChangesetRegion> renders (host-normalized). */
export interface ChangesetView {
    id: string;
    status: 'pending' | 'applied' | 'discarded' | 'stale';
    base: string;
    draftYaml: string;
    delta: ChangesetDelta;
    /** The label of each check the changeset adds or changes: its name, and the text for the people it stops. */
    checkLabels: ReadonlyArray<StagedCheckLabelView>;
}

/** The locales a staged check's label is written in. */
export type CheckLabelLocale = 'en' | 'es';

/** One locale's label of a check: what it is called, and the text for the person it refuses or holds. */
export interface CheckLabelText {
    label: string;
    description: string;
}

/**
 * A staged check's label, in every locale: the platform's words when the assistant staged it,
 * or the person's own. `null` in a locale that has none yet — the rule could not be put into words —
 * which an apply refuses until it is written.
 */
export interface StagedCheckLabelView {
    entity: string;
    check: string;
    labels: Readonly<Record<CheckLabelLocale, CheckLabelText | null>>;
}

/**
 * What an apply of the changeset would change: its changes (an empty list is a changeset that
 * changes nothing), or why they could not be read — never an empty list standing in for that.
 */
export type ChangesetDelta =
    | { kind: 'changes'; changes: ReadonlyArray<ChangesetChange> }
    | { kind: 'unavailable'; message: string };

/** The outcome of an out-of-band apply (host maps wire → this union). */
export type ApplyOutcome =
    | { kind: 'applied'; appliedVersion: number }
    // The changeset changes a section someone must approve: nothing of it is live, and it waits for
    // them as the publication `publicationId`.
    | { kind: 'proposed'; publicationId: string }
    | { kind: 'stale'; reseededChangesetId?: string; base?: string; message: string }
    // The changeset is no longer actionable (already applied/discarded elsewhere,
    // e.g. a 409 invalid_status) → the region clears rather than pinning a
    // permanently-failing apply.
    | { kind: 'gone' }
    | { kind: 'rejected'; message: string };

/**
 * How asking for a dry run of the changeset ended (host maps wire → this union): a replay
 * started as the report `reportId`, or the refusal its apply would have answered — a moved base
 * re-stages exactly as an apply's does.
 */
export type DryRunStartOutcome =
    | { kind: 'started'; reportId: string }
    | Extract<ApplyOutcome, { kind: 'stale' | 'gone' | 'rejected' }>;

/**
 * A dry run's report as the <ChangesetRegion> shows it (host-normalized): what replaying the
 * changeset over past traffic would have changed, or where the replay stands.
 */
export type DryRunView =
    | { status: 'running'; processed: number; total: number | null }
    | {
        status: 'completed';
        /** Past conversations replayed. */
        sessionsEvaluated: number;
        /** Outcomes the changeset would have changed — allowed to refused or held, and back. */
        outcomesChanged: number;
        /** Outcomes that stay as they were, re-judged or judged by no rule the changeset touches. */
        outcomesUnchanged: number;
        /**
         * Past conversations the replay could not judge at all — none of the counts above holds
         * them, so a report with no changed outcome is not a clean one while this is not zero.
         */
        notJudged: number;
        /** Past writes the replay could not judge again. */
        writesNotReplayed: number;
        /** Approvals a month the changeset would add. */
        additionalApprovalsPerMonth: number;
    }
    | { status: 'failed'; message: string }
    | { status: 'cancelled' };

/** Provider status discriminant driving the composer/UI. */
export type ConversationStatus =
    | 'loading'
    | 'no-permission'
    | 'ready'
    | 'sending'
    | 'error';
