// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The pinned confirmation region. Renders between the thread and the composer while the session
// waits on a contract-required confirmation, and carries the ONLY way to give that consent in a
// conversation: an explicit Confirm or Cancel, sent as a decision on the pending confirmation. A
// message that says "yes" is an ordinary turn and confirms nothing, so this control must be here
// whenever a confirmation is pending.
//
// It does not repeat what is being confirmed. The runtime states the prompt in the reply that left
// the confirmation pending, so it is in the thread above, kept in the conversation's history after
// the decision, and the same on every channel; shown here too, the same text read twice.

import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { formatDateTime } from '../lib/format-value.js';
import { useConversation } from './use-conversation.js';

export function ConfirmationRegion(): React.JSX.Element | null {
    const { Button } = usePrimitives();
    const { t, locale, timeZone } = useI18n();
    const { pendingConfirmation, decide, status } = useConversation();

    if (!pendingConfirmation) return null;
    const busy = status === 'sending';

    return (
        <section
            data-testid="confirmation-region"
            aria-label={t('conversation.confirmation.title')}
            className="flex flex-col gap-2 border-t border-border bg-muted/30 p-4"
        >
            <span className="text-sm font-semibold text-foreground">{t('conversation.confirmation.title')}</span>
            {pendingConfirmation.expiresAt !== undefined && (
                // The consent window is the operator's to know. A decision after it is asked
                // again, so a prompt without it hides the one fact that makes waiting costly.
                <p className="text-xs text-muted-foreground" data-testid="confirmation-expires">
                    {t('conversation.confirmation.expires', {
                        when: formatDateTime(pendingConfirmation.expiresAt, { locale, ...(timeZone !== undefined ? { timeZone } : {}) }),
                    })}
                </p>
            )}
            <div className="flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => void decide('decline')} disabled={busy} data-testid="confirmation-decline">
                    {t('conversation.confirmation.decline')}
                </Button>
                <Button type="button" size="sm" onClick={() => void decide('confirm')} disabled={busy} data-testid="confirmation-confirm">
                    {t('conversation.confirmation.confirm')}
                </Button>
            </div>
        </section>
    );
}
