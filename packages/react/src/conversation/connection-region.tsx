// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The pinned connection region (ADR-0152 D4). Renders between the thread and the composer when the
// last turn's call to a person-run external server was refused because the person has not
// connected their account to it. One Connect control per server: it starts the person's own
// connection and sends the browser to the server's consent page. Nothing was sent to the server, so
// the person connects and asks again.

import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useConversation } from './use-conversation.js';

export function ConnectionRegion(): React.JSX.Element | null {
    const { Button } = usePrimitives();
    const { t } = useI18n();
    const { connectionsRequired, connect, connecting, status } = useConversation();

    if (connectionsRequired.length === 0) return null;
    const busy = status === 'sending' || connecting !== null;

    return (
        <section
            data-testid="connection-region"
            aria-label={t('conversation.connection.title')}
            className="flex flex-col gap-2 border-t border-border bg-muted/30 p-4"
        >
            <span className="text-sm font-semibold text-foreground">{t('conversation.connection.title')}</span>
            {connectionsRequired.map(({ namespace }) => (
                <div key={namespace} className="flex items-center justify-between gap-2">
                    <span className="text-sm text-foreground">{t('conversation.connection.prompt', { namespace })}</span>
                    <Button type="button" size="sm" onClick={() => void connect(namespace)} disabled={busy} aria-busy={connecting === namespace} data-testid={`connection-connect-${namespace}`}>
                        {t('conversation.connection.connect')}
                    </Button>
                </div>
            ))}
        </section>
    );
}
