// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import { CronText } from '../../schedules/cron-text.js';
import { describeCron } from '../../schedules/describe-cron.js';

const translator = (locale: 'en' | 'es') => (key: string, vars?: Record<string, string | number>): string =>
    ((defaultMessages[locale] as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_m, n: string) => String(vars?.[n] ?? ''));
const say = (locale: 'en' | 'es', cron: string): string | null => describeCron(translator(locale) as never, locale, cron);

describe('describeCron', () => {
    it.each([
        ['0 9 * * 1-5', 'At 09:00, from Monday to Friday', 'A las 09:00, de lunes a viernes'],
        ['*/5 * * * *', 'Every 5 minutes', 'Cada 5 minutos'],
        ['* * * * *', 'Every minute', 'Cada minuto'],
        ['30 * * * *', 'Every hour, at minute 30', 'Cada hora, en el minuto 30'],
        ['0 */2 * * *', 'Every 2 hours, at minute 0', 'Cada 2 horas, en el minuto 0'],
        ['0 2 * * *', 'At 02:00, every day', 'A las 02:00, todos los días'],
        ['0 8,18 * * 1,3', 'At 08:00 and 18:00, on Monday and Wednesday', 'A las 08:00 y 18:00, cada lunes y miércoles'],
        ['0 0 1,15 * *', 'At 00:00, on days 1 and 15 of the month', 'A las 00:00, los días 1 y 15 del mes'],
        ['0 0 1 * 1', 'At 00:00, on day 1 of the month, or on Monday', 'A las 00:00, el día 1 del mes, o cada lunes'],
        ['0 6 * 3-5 *', 'At 06:00, every day, from March to May', 'A las 06:00, todos los días, de marzo a mayo'],
        // A step on the month narrows it, whatever the first character.
        ['0 0 1 */3 *', 'At 00:00, on day 1 of the month, in January, April, July, and October', 'A las 00:00, el día 1 del mes, en enero, abril, julio y octubre'],
        // A `*/n` on one day field narrows it, and on the other it is still unrestricted.
        ['0 9 * * 2-4/2', 'At 09:00, on Tuesday and Thursday', 'A las 09:00, cada martes y jueves'],
        // Two restricted day fields: either matches; one admitting every value makes it every day.
        ['0 9 1-31 * 1', 'At 09:00, every day', 'A las 09:00, todos los días'],
        ['0 9 1 * 0-6', 'At 09:00, every day', 'A las 09:00, todos los días'],
        // A step that divides the range is a cadence; one that does not is a list of times.
        ['0 */5 * * *', 'At 00:00, 05:00, 10:00, 15:00, and 20:00, every day', 'A las 00:00, 05:00, 10:00, 15:00 y 20:00, todos los días'],
        ['*/45 * * * *', 'Every hour, at minutes 0 and 45', 'Cada hora, en los minutos 0 y 45'],
        ['0,30 */2 * * *', 'Every 2 hours, at minutes 0 and 30', 'Cada 2 horas, en los minutos 0 y 30'],
        // The Spanish weekday is singular after "cada": Intl gives no plural.
        ['0 9 * * 0', 'At 09:00, on Sunday', 'A las 09:00, cada domingo'],
        ['0 9 * * 6', 'At 09:00, on Saturday', 'A las 09:00, cada sábado'],
        ['0 9 1 * 1', 'At 09:00, on day 1 of the month, or on Monday', 'A las 09:00, el día 1 del mes, o cada lunes'],
        ['*/60 * * * *', 'Every hour, at minute 0', 'Cada hora, en el minuto 0'],
    ])('says %s', (cron, en, es) => {
        expect(say('en', cron)).toBe(en);
        expect(say('es', cron)).toBe(es);
    });

    it.each(['', '* * * *', '61 * * * *', '0 25 * * *', 'a b c d e', '0 0 * * 7', '*/0 * * * *', '5-2 * * * *', '0 9/6 * * *'])(
        'does not say %p: it is outside the grammar',
        (cron) => { expect(say('en', cron)).toBeNull(); },
    );

    it('a `*/2` weekday field admits Sunday, Tuesday, Thursday, and Saturday and narrows nothing else', () => {
        expect(say('en', '0 9 * * */2')).toBe('At 09:00, on Sunday, Tuesday, Thursday, and Saturday');
    });

    it.each([
        '*/7 9 * * *',
        '*/7 * * * *', // no cadence: 56 → 0 is 4 minutes
        '0 9 */2 * *', // odd dates only
        '0 9 */2 * 1', // Mondays that fall on an odd date
        '0 9 5 * */2', // the 5th, only when it is a Sunday, Tuesday, Thursday or Saturday
    ])('does not say %p: no plain sentence is true of it', (cron) => {
        expect(say('en', cron)).toBeNull();
        expect(say('es', cron)).toBeNull();
    });
});

describe('CronText', () => {
    const wrap = (ui: React.ReactElement, locale: 'en' | 'es'): React.ReactElement =>
        <I18nProvider value={{ locale, t: translator(locale) as never }}>{ui}</I18nProvider>;

    it('speaks in the reader\'s language with the expression as its tooltip', () => {
        render(wrap(<CronText cron="0 9 * * 1-5" />, 'es'));
        const el = screen.getByTestId('cron-text');
        expect(el.textContent).toBe('A las 09:00, de lunes a viernes');
        expect(el.getAttribute('title')).toBe('0 9 * * 1-5');
    });

    it('shows an expression it cannot say as written', () => {
        render(wrap(<CronText cron="*/7 9 * * *" />, 'en'));
        expect(screen.getByTestId('cron-text').textContent).toBe('*/7 9 * * *');
    });
});
