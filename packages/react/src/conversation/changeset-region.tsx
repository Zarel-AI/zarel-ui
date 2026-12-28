// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 3 — the pinned staged-changeset region. Renders between the thread and
// the composer (single content column — NOT a side panel) when the session has
// a pending changeset AND a ChangesetFetcher is registered. Carries the only
// contract-mutation control of the feature: an explicit out-of-band
// Confirm & Apply (QI-A/QI-C, ADR-0006) plus Discard, and a dry run that replays the
// changeset over past traffic before anyone applies it. Beside the changes it shows what
// the people each staged rule stops are told, in every language, which the person can rewrite and
// without which Apply waits. Reads/applies/discards/dry-runs/relabels through the injected
// fetcher; the library opens no transport (ADR-0093).

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePrimitives } from '../provider/index.js';
import { useScheduler } from '../scheduler/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useConversation } from './use-conversation.js';
import { getDefaultChangesetFetcher } from './changeset-fetcher.js';
import { CheckLabelsEditor, isUnlabelled } from './check-labels-editor.js';
import type { ApplyOutcome, ChangesetChange, ChangesetView, CheckLabelLocale, CheckLabelText, DryRunView } from './types.js';

const KIND_SYMBOL: Record<ChangesetChange['kind'], string> = {
    add: '+',
    modify: '~',
    remove: '-',
    other: '•',
};

/** The window a dry run replays: the longest the contract plane takes (FR-041). The Dashboard's contract-file page replays it too. */
export const DRY_RUN_WINDOW_DAYS = 90;
/** How often a running dry run's report is read again. The Dashboard's contract-file page reads at this pace too, imported from here. */
export const DRY_RUN_POLL_MS = 2000;

/** The dry run the region shows: which changeset it replays, and its report once read. */
interface DryRunState {
    readonly changesetId: string;
    readonly reportId: string;
    readonly report: DryRunView | null;
    /** A read of the report failed: the region stops reading it and says so. */
    readonly unread: boolean;
}

/** Is there nothing more to read about this dry run? */
function dryRunSettled(dryRun: DryRunState): boolean {
    return dryRun.unread || (dryRun.report !== null && dryRun.report.status !== 'running');
}

/** What the region last asked to show: a change of any of them is a new read. */
interface AskedFor {
    readonly id: string | null;
    readonly epoch: number;
    readonly reloads: number;
    readonly fetcher: ReturnType<typeof getDefaultChangesetFetcher>;
}

export function ChangesetRegion(): React.JSX.Element | null {
    const { Button } = usePrimitives();
    const scheduler = useScheduler();
    const { t } = useI18n();
    const { activeChangesetId, changesetEpoch, setChangeset, clearChangeset, appendSystemMessage } = useConversation();
    const fetcher = getDefaultChangesetFetcher();

    const [view, setView] = useState<ChangesetView | null>(null);
    const [yamlOpen, setYamlOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [inlineError, setInlineError] = useState<string | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    // True from the start of a read until it settles: the view on screen may be the previous turn's.
    const [loading, setLoading] = useState(false);
    // Bumped only by the person's Retry: the one other thing that refetches.
    const [reloads, setReloads] = useState(0);
    const [dryRun, setDryRun] = useState<DryRunState | null>(null);
    const [dryRunError, setDryRunError] = useState<string | null>(null);
    // A label form holds words not yet saved: an apply would publish the changeset's, not those.
    const [labelsUnsaved, setLabelsUnsaved] = useState(false);
    // The dry run that may still hold the tenant's one slot, for the cleanup that lets go of it.
    const runningDryRunRef = useRef<string | null>(null);
    // True while a dry run is being asked for: the controls wait, and Apply does not read "Applying…".
    const [dryRunStarting, setDryRunStarting] = useState(false);
    // Bumped whenever the draft on screen stops being the one a dry run was asked for, so a request
    // that settles after a re-stage lets go of the replay it started instead of showing it.
    const draftGenerationRef = useRef(0);

    // What the display below was last asked to be of. A change is answered in the render that brings it, before anything
    // stale is painted: a new TARGET id (or none) drops the old view, so a stale apply button can't be clicked during the
    // async refetch, and a fresh staging turn (epoch bump) supersedes any prior error/re-stage notice. The id-only re-seed
    // transition (no epoch bump) deliberately keeps the notice.
    const targetId = fetcher ? activeChangesetId || null : null;
    const [asked, setAsked] = useState<AskedFor>({ id: null, epoch: changesetEpoch, reloads, fetcher });
    if (asked.id !== targetId || asked.epoch !== changesetEpoch || asked.reloads !== reloads || asked.fetcher !== fetcher) {
        setAsked({ id: targetId, epoch: changesetEpoch, reloads, fetcher });
        if (asked.id !== targetId) setView(null);
        if (asked.epoch !== changesetEpoch) setInlineError(null);
        setLoadFailed(false);
        setLoading(targetId !== null);
    }

    // Fetch (or refetch) the active changeset for display — ONCE per id, per epoch and per Retry,
    // and on nothing else: the id changes on a stage / re-seed, and `changesetEpoch` bumps when a
    // follow-up turn re-stages into the SAME id (FR-008), so the rendered delta never goes stale.
    // Nothing that only renders (a translation, a callback) may sit in these dependencies: an
    // effect that re-runs on a render its own `setView` causes fetches in a loop. A
    // changeset that is no longer pending resolves `{ gone: true }` → the region clears.
    useEffect(() => {
        if (!activeChangesetId || !fetcher) return;
        let cancelled = false;
        // NB: `inlineError` is NOT cleared here — a staleness re-stage re-points
        // the region at the re-seeded id (re-runs this effect) yet must keep its
        // "re-staged on v{n}" notice. It is cleared on a NEW turn (the epoch, above) and at the start of each apply/discard.
        void (async (): Promise<void> => {
            try {
                const result = await fetcher.get(activeChangesetId);
                if (cancelled) return;
                if ('gone' in result) {
                    setView(null);
                    clearChangeset();
                } else {
                    setView(result);
                }
            } catch {
                // A load error: keep the handle (recoverable) and surface it rather than silently
                // vanishing; do NOT clearChangeset, and do NOT retry on its own — Retry or the next turn
                // refetches.
                if (!cancelled) setLoadFailed(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return (): void => {
            cancelled = true;
        };
    }, [activeChangesetId, changesetEpoch, reloads, fetcher, clearChangeset]);

    // A dry run measures one draft: a turn that re-stages (epoch), a re-seed or a cleared changeset
    // (id) makes its report about a draft the region no longer shows, so it goes, and a replay still
    // running is let go of — it holds the tenant's one slot until it ends. Unmounting lets go too.
    useEffect(() => {
        return (): void => {
            draftGenerationRef.current += 1;
            const running = runningDryRunRef.current;
            runningDryRunRef.current = null;
            setDryRun(null);
            setDryRunError(null);
            if (running !== null && fetcher) void fetcher.cancelDryRun(running).catch(() => undefined);
        };
    }, [activeChangesetId, changesetEpoch, fetcher]);

    // Read a running dry run's report until it settles. A read that fails ends the polling with the
    // failure said; the replay itself is let go of when its changeset goes.
    useEffect(() => {
        if (!fetcher || dryRun === null || dryRunSettled(dryRun)) return;
        const { reportId } = dryRun;
        let cancelled = false;
        const cancel = scheduler.after(dryRun.report === null ? 0 : DRY_RUN_POLL_MS, () => {
            void (async (): Promise<void> => {
                try {
                    const report = await fetcher.dryRunReport(reportId);
                    if (cancelled) return;
                    if (report.status !== 'running') runningDryRunRef.current = null;
                    setDryRun((current) => (current?.reportId === reportId ? { ...current, report } : current));
                } catch {
                    if (cancelled) return;
                    setDryRunError(t('conversation.changeset.dryRunReportFailed'));
                    setDryRun((current) => (current?.reportId === reportId ? { ...current, unread: true } : current));
                }
            })();
        });
        return (): void => {
            cancelled = true;
            cancel();
        };
    }, [scheduler, fetcher, dryRun, t]);

    /**
     * The changeset an apply or a dry run asked about moved: re-staged on a new base (the stale view
     * is dropped at once, so its controls cannot be clicked before the re-seeded one loads), or
     * already applied/discarded elsewhere, which clears the region rather than pinning a failure.
     */
    const followChangesetMoved = useCallback((outcome: Extract<ApplyOutcome, { kind: 'stale' | 'gone' }>): void => {
        if (outcome.kind === 'gone') {
            clearChangeset();
            return;
        }
        setInlineError(`${t('conversation.changeset.restaged')} ${outcome.base ?? ''}`.trim());
        setView(null);
        if (outcome.reseededChangesetId) setChangeset(outcome.reseededChangesetId);
        else clearChangeset();
    }, [clearChangeset, setChangeset, t]);

    const onApply = useCallback(async (): Promise<void> => {
        if (!fetcher || !view || busy || dryRunStarting) return;
        setBusy(true);
        setInlineError(null);
        try {
            const outcome = await fetcher.apply(view.id, view.base);
            if (outcome.kind === 'applied') {
                appendSystemMessage(`${t('conversation.changeset.appliedPrefix')} v${outcome.appliedVersion}`);
                clearChangeset();
            } else if (outcome.kind === 'proposed') {
                appendSystemMessage(`${t('conversation.changeset.proposedPrefix')} ${outcome.publicationId}`);
                clearChangeset();
            } else if (outcome.kind === 'rejected') {
                setInlineError(outcome.message);
            } else {
                followChangesetMoved(outcome);
            }
        } catch {
            setInlineError(t('conversation.changeset.applyFailed'));
        } finally {
            setBusy(false);
        }
    }, [fetcher, view, busy, dryRunStarting, appendSystemMessage, clearChangeset, followChangesetMoved, t]);

    const onDryRun = useCallback(async (): Promise<void> => {
        if (!fetcher || !view || busy || dryRunStarting) return;
        setDryRunStarting(true);
        setInlineError(null);
        setDryRunError(null);
        setDryRun(null);
        // One replay at a time: one whose report could not be read may still hold the tenant's slot.
        const previous = runningDryRunRef.current;
        runningDryRunRef.current = null;
        if (previous !== null) void fetcher.cancelDryRun(previous).catch(() => undefined);
        const generation = draftGenerationRef.current;
        try {
            const outcome = await fetcher.dryRun(view.id, DRY_RUN_WINDOW_DAYS);
            if (outcome.kind === 'started') {
                // A turn re-staged the changeset while this was asked for: the replay measures a
                // draft no longer on screen, so it is let go of rather than shown beside the new one.
                if (draftGenerationRef.current !== generation) {
                    void fetcher.cancelDryRun(outcome.reportId).catch(() => undefined);
                    return;
                }
                runningDryRunRef.current = outcome.reportId;
                setDryRun({ changesetId: view.id, reportId: outcome.reportId, report: null, unread: false });
            } else if (outcome.kind === 'rejected') {
                setDryRunError(`${t('conversation.changeset.dryRunRefused')} ${outcome.message}`);
            } else {
                followChangesetMoved(outcome);
            }
        } catch {
            setDryRunError(t('conversation.changeset.dryRunFailed'));
        } finally {
            setDryRunStarting(false);
        }
    }, [fetcher, view, busy, dryRunStarting, followChangesetMoved, t]);

    // The person's words for a staged rule's label; the changeset is read again so what is shown is
    // what the server now holds. A refusal or a failure is said by the form, which keeps the words.
    const onSaveLabels = useCallback(async (entity: string, check: string, labels: Readonly<Record<CheckLabelLocale, CheckLabelText>>): Promise<boolean> => {
        if (!fetcher || !view) return false;
        try {
            await fetcher.putCheckLabels(view.id, entity, check, labels);
            setReloads((n) => n + 1);
            return true;
        } catch {
            return false;
        }
    }, [fetcher, view]);

    const onDiscard = useCallback(async (): Promise<void> => {
        if (!fetcher || !view || busy || dryRunStarting) return;
        setBusy(true);
        setInlineError(null);
        try {
            await fetcher.discard(view.id);
            clearChangeset();
        } catch {
            setInlineError(t('conversation.changeset.discardFailed'));
        } finally {
            setBusy(false);
        }
    }, [fetcher, view, busy, dryRunStarting, clearChangeset, t]);

    if (!activeChangesetId || !fetcher) return null;

    const retry = (
        <Button type="button" variant="link" size="sm" onClick={() => setReloads((n) => n + 1)} data-testid="changeset-retry">
            {t('conversation.changeset.retry')}
        </Button>
    );
    const loadError = loadFailed ? (
        <div className="flex items-center gap-2">
            <p className="text-xs text-destructive" role="alert" data-testid="changeset-load-error">
                {t('conversation.changeset.loadFailed')}
            </p>
            {retry}
        </div>
    ) : null;

    if (!view) {
        // Nothing loaded yet: a failed read is said, never rendered as an empty changeset.
        if (!loadError && !inlineError) return null;
        return (
            <section
                data-testid="changeset-region"
                className="flex flex-col gap-2 border-t border-border bg-muted/30 p-4"
                aria-label={t('conversation.changeset.title')}
            >
                <span className="text-sm font-semibold text-foreground">{t('conversation.changeset.title')}</span>
                {loadError}
                {inlineError ? (
                    <p className="text-xs text-destructive" role="alert" data-testid="changeset-error">
                        {inlineError}
                    </p>
                ) : null}
            </section>
        );
    }

    const { delta } = view;
    // The server refuses an apply of a staged rule nobody has said anything to the people it stops for.
    const unlabelled = view.checkLabels.some(isUnlabelled);

    return (
        <section
            data-testid="changeset-region"
            data-changeset-id={view.id}
            className="flex flex-col gap-2 border-t border-border bg-muted/30 p-4"
            aria-label={t('conversation.changeset.title')}
        >
            <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{t('conversation.changeset.title')}</span>
                <span className="text-xs text-muted-foreground">{view.base}</span>
            </div>

            {delta.kind === 'changes' ? (
                <>
                    <ul className="flex flex-col gap-0.5" data-testid="changeset-changes">
                        {delta.changes.map((c, i) => (
                            <li key={i} className="font-mono text-xs text-foreground">
                                <span className="mr-1 inline-block w-3 text-muted-foreground">{KIND_SYMBOL[c.kind]}</span>
                                {c.label}
                            </li>
                        ))}
                    </ul>
                    <span className="text-xs text-muted-foreground" data-testid="changeset-change-count">
                        {delta.changes.length} {t('conversation.changeset.changesLabel')}
                    </span>
                </>
            ) : (
                <div className="flex items-center gap-2">
                    <p className="text-xs text-destructive" role="alert" data-testid="changeset-delta-unavailable">
                        {t('conversation.changeset.deltaUnavailable')} {delta.message}
                    </p>
                    {loadFailed ? null : retry}
                </div>
            )}
            {loadError}

            <CheckLabelsEditor
                // A turn that re-stages the changeset may relabel a rule: its forms start again from it.
                key={`${view.id}:${changesetEpoch}`}
                checkLabels={view.checkLabels}
                onSave={onSaveLabels}
                onUnsavedChange={setLabelsUnsaved}
                disabled={busy || dryRunStarting || loading}
            />

            <div>
                <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => setYamlOpen((o) => !o)}
                    aria-expanded={yamlOpen}
                    data-testid="changeset-yaml-toggle"
                >
                    {yamlOpen ? t('conversation.changeset.hideYaml') : t('conversation.changeset.viewYaml')}
                </Button>
                {yamlOpen ? (
                    <pre
                        data-testid="changeset-yaml"
                        className="mt-1 max-h-64 overflow-auto rounded bg-background p-2 font-mono text-xs text-foreground"
                    >
                        {view.draftYaml}
                    </pre>
                ) : null}
            </div>

            {dryRun !== null && dryRun.changesetId === view.id && !dryRun.unread ? <DryRunReport report={dryRun.report} /> : null}
            {dryRunError ? (
                <p className="text-xs text-destructive" role="alert" data-testid="changeset-dry-run-error">
                    {dryRunError}
                </p>
            ) : null}

            {inlineError ? (
                <p className="text-xs text-destructive" role="alert" data-testid="changeset-error">
                    {inlineError}
                </p>
            ) : null}
            {unlabelled ? (
                <p className="text-xs text-muted-foreground" data-testid="changeset-apply-needs-labels">
                    {t('conversation.changeset.applyNeedsLabels')}
                </p>
            ) : labelsUnsaved ? (
                <p className="text-xs text-muted-foreground" data-testid="changeset-apply-unsaved-labels">
                    {t('conversation.changeset.applyUnsavedLabels')}
                </p>
            ) : null}

            <div className="flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => void onDiscard()} disabled={busy || dryRunStarting} data-testid="changeset-discard">
                    {t('conversation.changeset.discard')}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void onDryRun()}
                    // As the apply: only over changes the person was shown, and one replay at a time.
                    disabled={busy || dryRunStarting || loading || loadFailed || delta.kind !== 'changes' || (dryRun !== null && !dryRunSettled(dryRun))}
                    data-testid="changeset-dry-run"
                >
                    {t('conversation.changeset.dryRun', { days: DRY_RUN_WINDOW_DAYS })}
                </Button>
                <Button
                    type="button"
                    size="sm"
                    onClick={() => void onApply()}
                    // A person consents only to changes they were shown: not while the delta could
                    // not be read, and not while a re-stage's read has not settled or has failed —
                    // the view on screen is then the previous turn's, not the draft an apply sends.
                    disabled={busy || dryRunStarting || loading || loadFailed || delta.kind !== 'changes' || unlabelled || labelsUnsaved}
                    data-testid="changeset-apply"
                >
                    {busy ? t('conversation.changeset.applying') : t('conversation.changeset.apply')}
                </Button>
            </div>
        </section>
    );
}

/** What replaying the changeset over past traffic would have changed, or where the replay stands. */
function DryRunReport({ report }: { report: DryRunView | null }): React.JSX.Element {
    const { t } = useI18n();
    let body: React.JSX.Element;
    if (report === null || report.status === 'running') {
        body = (
            <p className="text-xs text-muted-foreground">
                {t('conversation.changeset.dryRunRunning', { processed: report?.processed ?? 0, total: report?.total ?? '?' })}
            </p>
        );
    } else if (report.status === 'completed') {
        body = (
            <ul className="flex flex-col gap-0.5 text-xs text-foreground" data-testid="changeset-dry-run-counts">
                <li>{t('conversation.changeset.dryRunEvaluated', { n: report.sessionsEvaluated })}</li>
                <li>{t('conversation.changeset.dryRunOutcomesChanged', { n: report.outcomesChanged })}</li>
                <li>{t('conversation.changeset.dryRunOutcomesUnchanged', { n: report.outcomesUnchanged })}</li>
                <li>{t('conversation.changeset.dryRunNotJudged', { n: report.notJudged })}</li>
                <li>{t('conversation.changeset.dryRunWritesNotReplayed', { n: report.writesNotReplayed })}</li>
                <li>{t('conversation.changeset.dryRunApprovals', { n: report.additionalApprovalsPerMonth })}</li>
            </ul>
        );
    } else if (report.status === 'failed') {
        body = <p className="text-xs text-destructive" role="alert">{t('conversation.changeset.dryRunJobFailed')} {report.message}</p>;
    } else {
        body = <p className="text-xs text-muted-foreground">{t('conversation.changeset.dryRunCancelled')}</p>;
    }
    return (
        <div className="flex flex-col gap-1" data-testid="changeset-dry-run-report" data-status={report?.status ?? 'running'}>
            <span className="text-xs font-semibold text-foreground">{t('conversation.changeset.dryRunTitle', { days: DRY_RUN_WINDOW_DAYS })}</span>
            {body}
        </div>
    );
}
