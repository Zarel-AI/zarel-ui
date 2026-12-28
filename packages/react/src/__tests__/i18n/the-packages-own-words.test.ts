// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The packages' own words: the same rules an installation's dashboard holds over its texts, held over
 * what `@zarel-ai/react` shows a person (its message catalogues).
 *
 *   · no ADR or issue number, which means something to the team and nothing to the reader;
 *   · no API route, which names a surface the reader never sees;
 *   · no "tenant", the platform's word for what the reader calls their app or their organisation;
 *   · Spanish in voseo ("elegí", "tenés"), never the tuteo ("elige", "tienes").
 *
 * A property of the product: it is read over the catalogues themselves, so a message added tomorrow is judged
 * without anyone listing it.
 */
import { describe, expect, it } from 'vitest';
import en from '../../i18n/messages.en.json';
import es from '../../i18n/messages.es.json';

const CATALOGUES: ReadonlyArray<readonly [string, Readonly<Record<string, string>>]> = [['en', en], ['es', es]];

/** What a reader must never be shown, and the rule each states. */
const FORBIDDEN: ReadonlyArray<readonly [string, RegExp]> = [
    ['an ADR number', /\bADR[-\s]?\d+/i],
    ['an issue or pull request number', /(^|[\s(])#\d+\b/],
    ['the word "issue" followed by a number', /\bissues?\s+\d+/i],
    ['an API route', /(^|\s)(GET|POST|PUT|PATCH|DELETE)\s+\//],
    ['an API path', /\/(contract|runtime|platform|v1)\/[a-z{]/i],
    ['"tenant"', /tenant/i],
];

/**
 * Spanish tuteo that is unambiguous: second-person forms no voseo text and no third-person sentence uses. A tuteo
 * imperative ("elige") reads as a third-person indicative, so an imperative is held only where a sentence opens with
 * one of the verbs a form's words use that is not also a noun ("prueba", "copia"); voseo's accented ending ("elegí") is not in the list.
 */
const TUTEO_FORMS = /\b(tú|tienes|puedes|quieres|necesitas|debes|eres|estás|haces|sabes|prefieres|olvidaste|escribiste)\b/i;
const TUTEO_IMPERATIVES = [
    'elige', 'escribe', 'selecciona', 'ingresa', 'usa', 'verifica', 'revisa', 'intenta', 'vuelve', 'pulsa', 'presiona',
    'espera', 'cierra', 'abre', 'confirma', 'conecta', 'inicia', 'agrega', 'añade', 'elimina', 'borra', 'guarda', 'crea',
    'cancela', 'reintenta', 'contacta', 'pide', 'sube', 'comprueba', 'recarga', 'actualiza', 'descarta', 'asegúrate', 'inténtalo', 'vuélvelo',
];
const OPENS_WITH_TUTEO_IMPERATIVE = new RegExp(`(^|[.!?¡¿]\\s+)(${TUTEO_IMPERATIVES.join('|')})\\b`, 'i');

describe('the packages\' own words', () => {
    for (const [locale, messages] of CATALOGUES) {
        for (const [rule, pattern] of FORBIDDEN) {
            it(`${locale}: shows the reader no ${rule}`, () => {
                const offenders = Object.entries(messages).filter(([, text]) => pattern.test(text)).map(([key]) => key);
                expect(offenders).toEqual([]);
            });
        }
    }

    it('es: is written in voseo, never tuteo', () => {
        const offenders = Object.entries(es)
            .filter(([, text]) => TUTEO_FORMS.test(text) || OPENS_WITH_TUTEO_IMPERATIVE.test(text))
            .map(([key]) => key);
        expect(offenders).toEqual([]);
    });
});
