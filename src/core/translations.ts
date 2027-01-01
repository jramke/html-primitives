/** A text, or a function that builds it from the details: `%name%` in a text is replaced by the detail `name`. */
export type TranslationText<TDetails> = string | ((details: TDetails) => string);

/** What the `%placeholders%` of a text can be filled with. */
export type PlaceholderValues = Record<string, unknown>;

/** Replaces `%name%` with the value of `name`. A placeholder without a value stays, so a typo shows. */
export function fillPlaceholders(text: string, values: PlaceholderValues): string {
    return text.replace(/%(\w+)%/g, (placeholder, name: string) =>
        name in values ? String(values[name] ?? '') : placeholder
    );
}

// a number is told apart by its plural form
type CaseName<Case extends string | number> = number extends Case
    ? Intl.LDMLPluralRule
    : Extract<Case, string>;

/** One text per case: all of them, or `other` for the ones without a text of their own. */
export type CaseTexts<Name extends string> =
    | Record<Name, string>
    | ({ other: string } & Partial<Record<Name, string>>);

/**
 * Makes the function a machine wants for a translation from the text it was given as, see
 * `translation()`. `locale` is the prop of the component, if it has one.
 */
export type TranslationRule<Text, Args extends any[], Result = string> = (
    text: Text,
    locale?: string
) => (...args: Args) => Result;

/** The rules of a component, by the name of the translation. */
export type TranslationRules = Record<string, TranslationRule<any, any[], any>>;

/** Props whose `translations` also take what the rules make a function from. */
export type WithTexts<Props, Rules> = [keyof Rules] extends [never]
    ? Props
    : Omit<Props, 'translations'> & {
          translations?: TextsOf<
              NonNullable<Props extends { translations?: infer T } ? T : never>,
              Rules
          >;
      };

type TextsOf<Translations, Rules> = Omit<Translations, keyof Rules> & {
    [K in keyof Rules]?:
        | (K extends keyof Translations ? Translations[K] : never)
        | (Rules[K] extends TranslationRule<infer Text, any, any> ? Text : never);
};

// a page can have a `lang` that `Intl` throws for, such as `de_DE`
function pluralOf(count: number, locale: string | undefined): string {
    const lang = locale ?? (typeof document === 'undefined' ? '' : document.documentElement.lang);
    try {
        return new Intl.PluralRules(lang || undefined).select(count);
    } catch {
        return new Intl.PluralRules().select(count);
    }
}

/**
 * The rule for a translation a machine wants as a function, which JSON cannot carry: it is given as a
 * text with `%placeholders%` instead, or as one text per case. A function is kept.
 *
 * @param values - What fills the placeholders, from the arguments the machine calls the function with.
 * `null` for a text that has none.
 * @param caseOf - Which of several texts to take. A number picks its plural form, `one` or `other` in
 * English.
 *
 * @example
 * ```ts
 * defineComponent('playlist', playlist, {
 *     translations: {
 *         // '%count% songs' or { one: '%count% song', other: '%count% songs' }
 *         total: translation((count: number) => ({ count }), count => count),
 *     },
 * });
 * ```
 */
export function translation<Args extends any[], Case extends string | number = never>(
    values: ((...args: Args) => PlaceholderValues) | null,
    caseOf?: (...args: Args) => Case
): TranslationRule<string | ([Case] extends [never] ? never : CaseTexts<CaseName<Case>>), Args> {
    return (text, locale) =>
        (...args) => {
            const found = typeof text === 'string' ? undefined : caseOf?.(...args);
            const name = typeof found === 'number' ? pluralOf(found, locale) : found;
            const texts = text as Record<string, string | undefined>;
            const chosen = typeof text === 'string' ? text : (texts[name as string] ?? texts.other);
            return fillPlaceholders(chosen ?? '', values?.(...args) ?? {});
        };
}

/**
 * @internal
 *
 * `translations` as the machine takes them. What is no text for a rule, such as the `null` of a server
 * without one, is left to the default of the machine.
 */
export function applyTranslationRules(
    translations: Record<string, unknown>,
    rules: TranslationRules,
    locale?: string
): Record<string, unknown> {
    const result = { ...translations };
    for (const [key, rule] of Object.entries(rules)) {
        const text = result[key];
        if (typeof text === 'function') continue;
        if (typeof text === 'string' || (text && typeof text === 'object')) {
            result[key] = rule(text, locale);
        } else delete result[key];
    }
    return result;
}
