// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — orchestrates the conversation: lazy service list, explicit
// scope-pinned session (create-on-first-send or resume), request/response send
// with error→inline-turn mapping, and the ADR-0104 turn-level SSE liveness leg
// (subscribe → full-session refetch + reconcile; never polling). No react-query,
// no EntityProvider — conversation is not entity-scoped and keeps its own simple state.

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { usePreferences } from '../preferences/use-preferences.js';
import { getDefaultConversationFetcher, requireDefaultConversationFetcher, type ConversationFetcher } from './conversation-fetcher.js';
import { ConversationContext, type ConversationContextValue } from './conversation-context.js';
import { keptAs, reconcileTurns } from './reconcile-turns.js';
import type {
    ConfirmationDecision, ConnectionRequiredView, ConversationScope, ConversationSendResult, ConversationStatus, ConversationTurnView,
    LlmServiceOption, PendingConfirmationView,
} from './types.js';

/**
 * Where a connection's consent page may send the browser: an `https:` URL, and nothing else. The
 * URL is the runtime's answer, built from a third party's published metadata, so the one address
 * this component navigates to is held to a scheme no script can ride.
 */
function consentUrlOf(raw: string): string | undefined {
    try {
        return new URL(raw).protocol === 'https:' ? raw : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Acquire the registered fetcher, tolerating the cold-start race where a sibling
 * provider registers it later in the SAME synchronous passive-effect flush (React
 * runs child effects before parent effects). Yielding a few microtasks lets that
 * registration land — timer-free, so it is not a poll. Throws the canonical
 * `conversation.fetcherNotConfigured` only if it is genuinely never registered.
 */
async function acquireFetcher(): Promise<ConversationFetcher> {
    for (let i = 0; i < 5; i++) {
        const f = getDefaultConversationFetcher();
        if (f) return f;
        await Promise.resolve();
    }
    return requireDefaultConversationFetcher();
}

export interface ConversationProviderProps {
    scope: ConversationScope;
    /** Resume an existing conversation. Omit ⇒ create on first send. */
    sessionKey?: string;
    /** Fired once a session is created on first send. */
    onSessionCreated?: (sessionKey: string) => void;
    /**
     * Fired when the session a caller asked to resume is gone for this reader — retired, erased, or another
     * person's (an opaque 404). The conversation then starts empty and opens a new session on its first send;
     * a caller that kept the key forgets it here.
     */
    onSessionGone?: (sessionKey: string) => void;
    /**
     * Seed the changeset region from a recovered handle (reload). The
     * region fetches it on mount; if it is gone it self-clears. Opt-in.
     */
    initialChangesetId?: string;
    /**
     * Fired whenever the active changeset id changes (staged / re-seeded
     * / cleared). The host persists it (e.g. sessionStorage) for reload recovery.
     */
    onChangesetChange?: (changesetId: string | null) => void;
    children: ReactNode;
}

/**
 * A rejected call's SERVER answer, or `undefined` when the throw is not one.
 *
 * Duck-typed for the same reason `isSessionGone` below is — this package does not import the
 * SDK error type. A numeric `status` plus a string `code` is the shape `ZarelAPIError` builds
 * from the error envelope, and nothing else has it.
 *
 * ONE narrowing, read by both `serverMessageOf` and `requestIdOf`, because the send path offers
 * an id only where `serverMessageOf` declined, so the two must agree on what a server answer is.
 * Two copies of this test would let a later tightening reach one reader and not the other — an
 * id beside the server's own words, or no id beside a 5xx.
 */
function serverAnswerOf(err: unknown): { status: number; code: string; reason?: unknown; requestId?: unknown } | undefined {
    if (typeof err !== 'object' || err === null) return undefined;
    const { status, code, reason, requestId } = err as { status?: unknown; code?: unknown; reason?: unknown; requestId?: unknown };
    if (typeof status !== 'number' || typeof code !== 'string') return undefined;
    return { status, code, reason, requestId };
}

/**
 * The server's own words for a rejected call, or `undefined` when the throw carries none.
 *
 * Narrowed twice.
 *
 * FIRST to a SERVER answer (`serverAnswerOf`). A transport failure (`fetch failed`,
 * `NetworkError when attempting to fetch resource`) carries a `message` too, and showing it
 * reads as gibberish in a conversation thread.
 *
 * SECOND to the 4xx CLASS, which is the narrowing that matters for what this renders into.
 * A 4xx says what the CALLER did wrong and is meant to be read by them. A 5xx is the server
 * failing at something the caller cannot act on, and its text can name an internal service,
 * a table or a constraint — text that has no business appearing as an assistant turn, least of
 * all on a guest-facing surface where the reader is an unauthenticated channel party. Those
 * keep the generic message; the request id in the envelope is how an operator correlates.
 *
 * Without this, the `catch` leg threw the answer away and every 4xx read as "something went
 * wrong" — while the sibling `result` leg was careful to surface `result.message`. The two
 * legs now say the same thing, which is what let a 400 that named its own fix
 * ("session_key is assigned by the server; do not send one") reach a user as nothing at all.
 */
function serverMessageOf(err: unknown): string | undefined {
    const answer = serverAnswerOf(err);
    if (answer === undefined || answer.status < 400 || answer.status >= 500) return undefined;
    const { reason } = answer;
    return typeof reason === 'string' && reason.trim().length > 0 ? reason : undefined;
}

/**
 * The correlation handle the SDK recorded for a rejected call, or `undefined` when the
 * throw carries none.
 *
 * Narrowed to a SERVER answer (`serverAnswerOf`), as `serverMessageOf` is. A transport failure
 * never reached a server, so it correlates with nothing, and an id shown beside it would
 * promise a log line that does not exist.
 *
 * The value is worth showing because the server end of it is real: every runtime response
 * carries `X-Request-Id`, every error envelope repeats it as `request_id`, and
 * `createRequestContextMiddleware` logs it at info for every response ≥ 400. So it is the
 * one string a reader can quote that reaches the reason.
 */
function requestIdOf(err: unknown): string | undefined {
    const requestId = serverAnswerOf(err)?.requestId;
    return typeof requestId === 'string' && requestId.trim().length > 0 ? requestId : undefined;
}

/**
 * The decision named a confirmation the session no longer waits on — already decided, replaced by
 * a re-challenge, expired and cleared, or the session's pending state gone. The runtime answers
 * all of them `404 CONFIRMATION_NOT_PENDING`, and the same id will never be accepted again.
 */
function isConfirmationNotPending(err: unknown): boolean {
    return serverAnswerOf(err)?.code === 'CONFIRMATION_NOT_PENDING';
}

/**
 * The tenant holds no credential for the service the turn resolved to: `412 NO_CREDENTIAL_CONFIGURED`.
 * The server's words for it name a service and a precondition, which a person in the Desk cannot act
 * on; what they need to know is that the app has no AI provider key for the model the turn uses, and
 * where its owner adds one (an app born from a template has none until its owner brings their
 * own). Not "no key at all": a key for one service leaves another without one. An unreadable
 * credential is a different code with a different remedy, so it keeps the server's words.
 */
function isNoCredential(err: unknown): boolean {
    return serverAnswerOf(err)?.code === 'NO_CREDENTIAL_CONFIGURED';
}

/**
 * No service of the turn answered, and the turn had nothing true to show: `503 NO_LLM_SERVICE_ANSWERED`.
 * The turn acted on nothing and kept no reply, so the person is told to send it again, in
 * their own language: the server holds no reply string for it.
 */
function isNoServiceAnswered(err: unknown): boolean {
    return serverAnswerOf(err)?.code === 'NO_LLM_SERVICE_ANSWERED';
}

/**
 * A service answered the turn's compilation and no intent came of it: `502 INTENT_NOT_COMPILED`. The
 * turn acted on nothing and kept no reply, so the person is told so and asked to send it again or
 * say it another way, in their own language: the server holds no reply string for it.
 */
function isIntentNotCompiled(err: unknown): boolean {
    return serverAnswerOf(err)?.code === 'INTENT_NOT_COMPILED';
}

/**
 * Heuristic for the SESSION_NOT_FOUND 4xx without importing the SDK error type. A
 * `CONFIRMATION_NOT_PENDING` 404 is NOT one: the session is alive, only the decision is stale,
 * and the reader is told that in their own language (`conversation.confirmation.notPending`).
 */
function isSessionGone(err: unknown): boolean {
    if (typeof err !== 'object' || err === null) return false;
    if (isConfirmationNotPending(err)) return false;
    const code = (err as { code?: unknown }).code;
    const status = (err as { status?: unknown }).status;
    const reason = (err as { reason?: unknown }).reason;
    return (
        code === 'SESSION_NOT_FOUND' ||
        status === 404 ||
        (typeof reason === 'string' && reason.includes('SESSION_NOT_FOUND'))
    );
}

export function ConversationProvider({ scope, sessionKey: initialSessionKey, onSessionCreated, onSessionGone, initialChangesetId, onChangesetChange, children }: ConversationProviderProps): React.JSX.Element {
    const { t } = useI18n();
    const [status, setStatus] = useState<ConversationStatus>('loading');
    const [services, setServices] = useState<ReadonlyArray<LlmServiceOption>>([]);
    // What a person picked, and nothing until they do. The first service is only what the selector
    // shows: sent as `llm_service` it would name the service on every turn, and a turn whose caller
    // named its service is never moved off a provider that is out.
    const [chosenService, setChosenService] = useState<string | undefined>(undefined);
    const [turns, setTurns] = useState<ReadonlyArray<ConversationTurnView>>([]);
    const [sessionKey, setSessionKey] = useState<string | undefined>(initialSessionKey);
    const [lastError, setLastError] = useState<string | null>(null);
    // Spec 3 — the session's single pending changeset. Seeded from a recovered
    // handle; updated when a turn stages, re-seeded on staleness, cleared on
    // apply/discard/gone. `onChangesetChange` fires only on real transitions
    // (not on the initial seed) so the host persists/clears in lockstep. The
    // changeset is a CONTRACT-scope concept — runtime sessions never carry one
    // (defense-in-depth for QI-A: no authoring surface on the runtime plane).
    const [activeChangesetId, setActiveChangesetId] = useState<string | null>(
        scope === 'contract' ? (initialChangesetId ?? null) : null,
    );
    // Bumps on every staging turn — including a re-stage into the SAME id
    // (FR-008) — so the region refetches its now-changed delta.
    const [changesetEpoch, setChangesetEpoch] = useState(0);
    // The confirmation the session is waiting on. Replaced by every answered turn: a turn that
    // left one pending carries it, and any other turn means nothing is pending any more.
    const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmationView | null>(null);
    // The servers the last answered turn needs the person to connect to (ADR-0152 D4). Replaced by
    // every answered turn, as the pending confirmation is.
    const [connectionsRequired, setConnectionsRequired] = useState<ReadonlyArray<ConnectionRequiredView>>([]);
    // The server a Connect is starting for: one start at a time, so a second click starts nothing.
    const [connecting, setConnecting] = useState<string | null>(null);
    const connectingRef = useRef(false);

    // Monotonic negative ids for local (optimistic / send-appended) turns, so
    // they never collide with the server's positive turn_number on reconcile.
    const localSeq = useRef(0);
    const nextLocalId = (): number => {
        localSeq.current -= 1;
        return localSeq.current;
    };

    const onChangesetChangeRef = useRef(onChangesetChange);
    // In an effect, not during render — a discarded render must not leave its callback behind.
    useEffect(() => {
        onChangesetChangeRef.current = onChangesetChange;
    });
    // Read by the resume effect below, which must not re-run (and refetch) when the host passes a new
    // callback; the ref carries the latest one, as `onChangesetChangeRef` does.
    const onSessionGoneRef = useRef(onSessionGone);
    useEffect(() => {
        onSessionGoneRef.current = onSessionGone;
    });
    // Source-of-truth for the current id (only mutated here) so the transition
    // check + the host notification happen OUTSIDE the state updater — a
    // reducer must be side-effect-free (StrictMode/concurrent re-runs it).
    const currentChangesetIdRef = useRef<string | null>(activeChangesetId);
    const updateChangeset = useCallback((next: string | null): void => {
        if (currentChangesetIdRef.current === next) return;
        currentChangesetIdRef.current = next;
        setActiveChangesetId(next);
        onChangesetChangeRef.current?.(next);
    }, []);
    const setChangeset = useCallback((id: string): void => updateChangeset(id), [updateChangeset]);
    const clearChangeset = useCallback((): void => updateChangeset(null), [updateChangeset]);
    const appendSystemMessage = useCallback((content: string): void => {
        localSeq.current -= 1;
        setTurns((prev) => [...prev, { turnNumber: localSeq.current, role: 'system', content }]);
    }, []);

    // ── Lazy service list on mount + resume an initial session (I4) ──────────
    useEffect(() => {
        let cancelled = false;
        void (async (): Promise<void> => {
            try {
                const fetcher = await acquireFetcher();
                if (cancelled) return;
                const list = await fetcher.listServices(scope);
                if (cancelled) return;
                setServices(list);
                if (list.length === 0) {
                    setStatus('no-permission');
                    return;
                }
                if (initialSessionKey) {
                    try {
                        const { turns: serverTurns } = await fetcher.getSession(initialSessionKey, scope);
                        if (cancelled) return;
                        setTurns(serverTurns);
                    } catch (err) {
                        if (!isSessionGone(err)) throw err;
                        if (cancelled) return;
                        setSessionKey(undefined);
                        onSessionGoneRef.current?.(initialSessionKey);
                    }
                }
                setStatus('ready');
            } catch {
                if (!cancelled) setStatus('error');
            }
        })();
        return (): void => {
            cancelled = true;
        };
    }, [scope, initialSessionKey]);

    // ── The services' labels follow the reader's language ──────────────
    // A service's label is answered in the language the fetcher asks in, so a language change asks
    // for the list again. Only the labels move: the session, its turns and the status stay as they
    // are, and a list that cannot be read now keeps the labels already shown.
    const { language } = usePreferences();
    const listedInLanguage = useRef(language);
    useEffect(() => {
        if (listedInLanguage.current === language) return;
        listedInLanguage.current = language;
        let cancelled = false;
        void (async (): Promise<void> => {
            try {
                const list = await requireDefaultConversationFetcher().listServices(scope);
                if (!cancelled && list.length > 0) setServices(list);
            } catch {
                // The labels already shown stay; the next turn is unaffected.
            }
        })();
        return (): void => {
            cancelled = true;
        };
    }, [language, scope]);

    // ── A turn's wait ends with its session ─────────────────────────────
    // A host selects another session by mounting the conversation again (`key`), so a reply that settles
    // after the person left is never put into the conversation shown then: its wait is aborted when this
    // one unmounts, and the turn goes on in its own session.
    const turnWaits = useRef(new Set<AbortController>());
    useEffect(() => {
        const waits = turnWaits.current;
        return (): void => {
            for (const wait of waits) wait.abort();
        };
    }, []);

    // ── Turn-level SSE liveness (ADR-0104): subscribe per open session, refetch
    //    the whole session on a turn-created event, reconcile (idempotent). ───
    useEffect(() => {
        if (!sessionKey) return;
        const fetcher = requireDefaultConversationFetcher();
        const unsubscribe = fetcher.subscribeTurns(sessionKey, () => {
            void (async (): Promise<void> => {
                try {
                    const { turns: serverTurns } = await fetcher.getSession(sessionKey, scope);
                    // Server history is authoritative for every row it HAS; a turn it will never
                    // have — a refusal, and the question that drew it — keeps its place.
                    // `reconcileTurns` owns that decision so a test can reach it.
                    setTurns((prev) => reconcileTurns(prev, serverTurns));
                } catch {
                    // liveness leg is loss-tolerant; ignore a transient refetch error
                }
            })();
        }, scope);
        return unsubscribe;
    }, [sessionKey, scope]);

    const canSend = (status === 'ready' || status === 'error') && services.length > 0;

    /**
     * One answered turn, whichever way it was asked: the optimistic user turn, the call, and the
     * reply (or the error) appended in-thread. `send` and `decide` differ only in the call.
     */
    const runTurn = useCallback(
        async (
            userText: string, call: (sessionKey: string, signal: AbortSignal) => Promise<ConversationSendResult>, sessionKeyFor: () => Promise<string>,
        ): Promise<void> => {
            setLastError(null);
            setStatus('sending');
            const userTurn: ConversationTurnView = { turnNumber: nextLocalId(), role: 'user', content: userText };
            setTurns((prev) => [...prev, userTurn]);
            // Held from before the session is even created, so a conversation left while it is created
            // aborts this turn's wait too.
            const controller = new AbortController();
            const left = controller.signal;
            turnWaits.current.add(controller);

            try {
                const activeKey = await sessionKeyFor();
                const result = await call(activeKey, left);
                if (left.aborted) return;
                // The person's turn is the server's row from here on, under the number it was kept
                // as (`keptAs`), so a reconcile never shows it twice for holding other words.
                const kept = result.turnNumber;
                if (kept !== undefined) setTurns((prev) => keptAs(prev, userTurn, kept));
                // Every answered turn replaces the pending confirmation: present when this turn left
                // one, gone when it did not.
                setPendingConfirmation(result.pendingConfirmation ?? null);
                setConnectionsRequired(result.connectionsRequired ?? []);

                // A reply read once its turn settled is the server's row under `answerTurnNumber`:
                // the stream may have brought that row in already, and then it is not added again.
                const reply = (prev: ReadonlyArray<ConversationTurnView>, turn: Omit<ConversationTurnView, 'turnNumber'>): ReadonlyArray<ConversationTurnView> => {
                    const at = result.answerTurnNumber;
                    if (at !== undefined && prev.some((shown) => shown.turnNumber === at)) return prev;
                    return [...prev, { ...turn, turnNumber: at ?? nextLocalId() }];
                };
                if (result.success) {
                    setTurns((prev) => reply(prev, { role: 'assistant', content: result.message }));
                    setStatus('ready');
                    // Spec 3 — a turn that staged into the changeset carries its id
                    // (contract scope only). A read-only turn carries none → keep
                    // the existing changeset (the session has at most one,
                    // accumulating — FR-008). Bump the epoch so the region refetches
                    // even when the id is unchanged (a re-stage into the same set).
                    if (result.changesetId && scope === 'contract') {
                        updateChangeset(result.changesetId);
                        setChangesetEpoch((e) => e + 1);
                    }
                } else {
                    const text = result.message || result.error || t('conversation.errorGeneric');
                    setTurns((prev) => reply(prev, { role: 'assistant', content: text, error: true }));
                    setLastError(text);
                    setStatus('error');
                }
            } catch (err) {
                // The person left the session the turn was asked in: nothing of it belongs to the one shown now.
                if (left.aborted) return;
                // A refused call leaves the pending confirmation as it was, so the person can
                // retry a decision a transient fault lost. The one exception is a decision on a
                // confirmation that is no longer pending: its id will be refused on every click,
                // so the control goes away rather than stay pinned to it.
                const notPending = isConfirmationNotPending(err);
                if (notPending) setPendingConfirmation(null);
                // Split from the turn below so the fallback is a VALUE, not a branch taken
                // twice: the request id rides on the generic turn and only there.
                //
                // A stale decision is said in the reader's language, not the server's: its message
                // is English-only and names the challenge's internal id, neither of which a
                // person deciding in the Desk can use.
                let spoken: string | undefined;
                if (notPending) spoken = t('conversation.confirmation.notPending');
                else if (isNoCredential(err)) spoken = t('conversation.errorNoCredential');
                else if (isNoServiceAnswered(err)) spoken = t('conversation.errorNoServiceAnswered');
                else if (isIntentNotCompiled(err)) spoken = t('conversation.errorIntentNotCompiled');
                else if (isSessionGone(err)) spoken = t('conversation.errorSessionGone');
                else spoken = serverMessageOf(err);
                const text = spoken ?? t('conversation.errorGeneric');
                // The generic message is the case where the reader has been told nothing they
                // can act on — a 5xx is the server failing at something the caller cannot fix.
                // The id is what turns "something went wrong" into a line an operator can find.
                // Beside the server's own words it would be clutter, and beside a transport
                // failure there is no id to show.
                const requestId = spoken === undefined ? requestIdOf(err) : undefined;
                setTurns((prev) => [...prev, {
                    turnNumber: nextLocalId(),
                    role: 'assistant',
                    content: text,
                    error: true,
                    ...(requestId !== undefined ? { requestId } : {}),
                }]);
                setLastError(text);
                setStatus('error');
            } finally {
                turnWaits.current.delete(controller);
            }
        },
        [scope, t, updateChangeset],
    );

    const send = useCallback(
        async (raw: string): Promise<void> => {
            const message = raw.trim();
            if (!message) return;
            const fetcher = requireDefaultConversationFetcher();
            if (!((status === 'ready' || status === 'error') && services.length > 0)) return;

            await runTurn(
                message,
                async (activeKey, signal) => {
                    return await fetcher.sendTurn({
                        sessionKey: activeKey,
                        message,
                        signal,
                        ...(chosenService !== undefined ? { llmService: chosenService } : {}),
                    });
                },
                async () => {
                    if (sessionKey) return sessionKey;
                    const ref = await fetcher.createSession({
                        scope,
                        ...(chosenService !== undefined ? { llmService: chosenService } : {}),
                    });
                    setSessionKey(ref.sessionKey);
                    onSessionCreated?.(ref.sessionKey);
                    return ref.sessionKey;
                },
            );
        },
        [status, services.length, sessionKey, scope, chosenService, onSessionCreated, runTurn],
    );

    /**
     * The user's decision on the pending confirmation. Consent is this call and nothing else: a
     * message that says "yes" is an ordinary turn, and the runtime does not read it as consent.
     */
    const decide = useCallback(
        async (decision: ConfirmationDecision): Promise<void> => {
            const pending = pendingConfirmation;
            if (!pending || !sessionKey || status === 'sending') return;
            const fetcher = requireDefaultConversationFetcher();
            await runTurn(
                decision === 'confirm' ? t('conversation.confirmation.confirm') : t('conversation.confirmation.decline'),
                (activeKey, signal) => fetcher.decideConfirmation({ sessionKey: activeKey, id: pending.id, decision, signal }),
                () => Promise.resolve(sessionKey),
            );
        },
        [pendingConfirmation, sessionKey, status, runTurn, t],
    );

    /**
     * Start the person's connection to a server the last turn named, and send the browser to its
     * consent page. The connection is the person's own: the runtime starts it for the caller only.
     */
    const connect = useCallback(
        async (namespace: string): Promise<void> => {
            if (connectingRef.current) return;
            connectingRef.current = true;
            setConnecting(namespace);
            const fetcher = requireDefaultConversationFetcher();
            let text: string;
            try {
                const { authorizationUrl } = await fetcher.startConnection(namespace);
                const url = consentUrlOf(authorizationUrl);
                if (url !== undefined) {
                    // Leaving the page: the control stays busy until it is gone.
                    window.location.assign(url);
                    return;
                }
                text = t('conversation.connection.startFailed');
            } catch (err) {
                // A start carried out whose answer was lost: its `state` cannot be shown again, and
                // connecting again starts anew, replacing it. The server's words are for developers.
                text = serverAnswerOf(err)?.code === 'idempotent_write_answer_not_repeatable'
                    ? t('conversation.connection.startFailed')
                    : serverMessageOf(err) ?? t('conversation.connection.startFailed');
            }
            connectingRef.current = false;
            setConnecting(null);
            setTurns((prev) => [...prev, { turnNumber: nextLocalId(), role: 'assistant', content: text, error: true }]);
            setLastError(text);
        },
        [t],
    );

    const value = useMemo<ConversationContextValue>(
        () => ({
            status,
            turns,
            services,
            selectedService: chosenService ?? services[0]?.name,
            selectService: setChosenService,
            sessionKey,
            send,
            canSend,
            lastError,
            activeChangesetId,
            changesetEpoch,
            setChangeset,
            clearChangeset,
            appendSystemMessage,
            pendingConfirmation,
            decide,
            connectionsRequired,
            connecting,
            connect,
        }),
        [status, turns, services, chosenService, sessionKey, send, canSend, lastError, activeChangesetId, changesetEpoch, setChangeset, clearChangeset, appendSystemMessage, pendingConfirmation, decide, connectionsRequired, connecting, connect],
    );

    return <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>;
}
