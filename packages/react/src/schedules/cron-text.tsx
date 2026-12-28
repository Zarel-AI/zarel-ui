// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { ReactElement } from 'react';
import { useI18n } from '../i18n/use-i18n.js';
import { describeCron } from './describe-cron.js';

export interface CronTextProps {
    /** The cron expression of a schedule, as the contract declares it. */
    readonly cron: string;
    readonly className?: string;
}

/**
 * A schedule's cron said in words, in the reader's language; the expression itself is the tooltip. An
 * expression with no plain sentence (outside the grammar, or an irregular cadence) is shown as written.
 */
export function CronText(props: CronTextProps): ReactElement {
    const { t, locale } = useI18n();
    const words = describeCron(t, locale, props.cron);
    return (
        <span data-testid="cron-text" title={props.cron} className={props.className}>
            {words ?? <code>{props.cron}</code>}
        </span>
    );
}
