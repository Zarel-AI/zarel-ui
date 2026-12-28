// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — the input row: assistant-service selector (injected Select
// primitive — a portal dropdown, so it opens in noVNC unlike a native <select>),
// the message textarea, and the send button. Zero usable services ⇒ disabled
// composer + the no-permission message, saying who can grant access (server-authoritative, QI-003).

import { useState, type KeyboardEvent } from 'react';
import { usePrimitives } from '../provider/index.js';
import { useI18n } from '../i18n/use-i18n.js';
import { useConversation } from './use-conversation.js';

export function Composer(): React.JSX.Element {
    const { Button, Textarea, Select, SelectTrigger, SelectValue, SelectContent, SelectItem } = usePrimitives();
    const { t } = useI18n();
    const { status, services, selectedService, selectService, canSend, send } = useConversation();
    const [draft, setDraft] = useState('');

    if (status === 'no-permission') {
        return (
            <div className="border-t border-border p-4" data-testid="conversation-no-permission">
                <Textarea
                    disabled
                    placeholder={t('conversation.noService')}
                    aria-label={t('conversation.inputPlaceholder')}
                    className="w-full resize-none"
                />
                <p className="mt-2 text-sm text-muted-foreground">{t('conversation.noService')} {t('conversation.noServiceHint')}</p>
            </div>
        );
    }

    const canSubmit = canSend && draft.trim().length > 0;

    const submit = (): void => {
        if (!canSubmit) return;
        const message = draft;
        setDraft('');
        void send(message);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
        }
    };

    return (
        <div className="flex flex-col gap-2 border-t border-border p-4" data-testid="conversation-composer">
            {services.length > 1 ? (
                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">{t('conversation.serviceLabel')}</span>
                    <Select value={selectedService} onValueChange={selectService} disabled={!canSend}>
                        <SelectTrigger aria-label={t('conversation.serviceLabel')} className="h-8 w-48">
                            <SelectValue placeholder={t('conversation.serviceLabel')} />
                        </SelectTrigger>
                        <SelectContent>
                            {services.map((s) => (
                                <SelectItem key={s.name} value={s.name}>
                                    {s.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            ) : null}
            <div className="flex items-end gap-2">
                <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    disabled={!canSend}
                    placeholder={t('conversation.inputPlaceholder')}
                    aria-label={t('conversation.inputPlaceholder')}
                    rows={2}
                    className="w-full resize-none"
                />
                <Button type="button" onClick={submit} disabled={!canSubmit}>
                    {t('conversation.send')}
                </Button>
            </div>
        </div>
    );
}
