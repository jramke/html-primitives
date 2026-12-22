// The conditions of the contract: when an attribute of the first state is on, as data a server in any
// language evaluates, and the states they are held against.

import { SHOWN } from './first-paint-check';

/**
 * One condition, turned around by `not`:
 *
 * - `prop`: the prop has a value that is not empty: `null`, `false`, `''` and `[]` are, `0` is not.
 * - `item`: the same for an argument of the item, such as `disabled`. With a `prop`, the prop decides for
 *   an item that does not pass it: `disabled: false` keeps an item of a disabled Accordion enabled.
 * - `valueIn`: the value of the item is the one of the prop, or one of its list, compared as strings.
 *
 * A prop is the controlled one or its default: `open` is `open`, or `defaultOpen` where `open` is not
 * passed.
 */
export type Condition =
    | { prop: string; not?: true }
    | { item: string; prop?: string; not?: true }
    | { valueIn: string; not?: true };

/** When an attribute is on: one of the conditions of `any` holds, or `all` of them. */
export type When = { any: Condition[] } | { all: Condition[] };

type Values = Record<string, unknown>;

const propOf = (props: Values, name: string) =>
    props[name] ?? props[`default${name[0].toUpperCase()}${name.slice(1)}`];
const isFilled = (value: unknown) =>
    Array.isArray(value) ? value.length > 0 : value === 0 || Boolean(value);

/** Whether a condition holds. A server evaluates the same in its language, see `examples/php`. */
function holds(condition: Condition, props: Values, args: Values): boolean {
    let result: boolean;
    if ('item' in condition) {
        const { item, prop } = condition;
        result = isFilled(args[item] ?? (prop && propOf(props, prop)));
    } else if ('prop' in condition) result = isFilled(propOf(props, condition.prop));
    else {
        const value = propOf(props, condition.valueIn) ?? [];
        result = (Array.isArray(value) ? value : [value]).map(String).includes(String(args.value));
    }
    return condition.not ? !result : result;
}

/** @internal Whether an attribute is on for an element with these props and arguments. */
export function isOnIn(when: When, { props, args }: { props: Values; args: Values }): boolean {
    return 'any' in when
        ? when.any.some(condition => holds(condition, props, args))
        : when.all.every(condition => holds(condition, props, args));
}

/** @internal One element Zag rendered: its props, its arguments and whether the attribute is on. */
export interface Row {
    props: Values;
    args: Values;
    on: boolean;
}

/**
 * @internal
 *
 * The shortest `any` or `all` of the conditions that gives what Zag rendered for every row, or
 * `undefined` when none does. `all: []` is on in every row.
 */
export function findWhen(rows: Row[], conditions: Condition[]): When | undefined {
    if (rows.every(row => row.on)) return { all: [] };
    // `any`: conditions that hold for no row that is off, until they cover all that are on. `all` is
    // the same with on and off swapped
    const cover = (on: boolean): Condition[] | undefined => {
        const candidates = conditions
            .map(condition => ({
                condition,
                covers: new Set(rows.filter(r => holds(condition, r.props, r.args) === on)),
            }))
            .filter(({ covers }) => [...covers].every(row => row.on === on));
        const open = new Set(rows.filter(row => row.on === on));
        const chosen: Condition[] = [];
        while (open.size > 0) {
            let best: (typeof candidates)[number] | undefined;
            let most = 0;
            for (const candidate of candidates) {
                const count = [...candidate.covers].filter(row => open.has(row)).length;
                if (count > most) [best, most] = [candidate, count];
            }
            if (!best) return undefined;
            chosen.push(best.condition);
            for (const row of best.covers) open.delete(row);
        }
        return conditions.filter(condition => chosen.includes(condition));
    };
    const [any, all] = [cover(true), cover(false)];
    if (any && (!all || any.length <= all.length)) return { any };
    return all && { all };
}

/** @internal The conditions in words. `isList` tells a prop that holds several values. */
export function describeWhen(when: When, isList: (prop: string) => boolean): string {
    const conditions = 'any' in when ? when.any : when.all;
    if (conditions.length === 0) return 'Always';
    const words = conditions.map(condition => {
        const not = condition.not ? 'not ' : '';
        if ('item' in condition) {
            const inherits = condition.prop
                ? `, by itself or by the \`${condition.prop}\` prop`
                : '';
            return `its item is ${not}\`${condition.item}\`${inherits}`;
        }
        if ('prop' in condition) return `${not}\`${condition.prop}\``;
        return `its value is ${not}${isList(condition.valueIn) ? 'in' : 'the'} \`${condition.valueIn}\``;
    });
    return `When ${words.join('any' in when ? ', or ' : ', and ')}`;
}

/** @internal The attributes of the first state Zag writes, the ones that say off too, a bare one as `''`. */
export function firstStateOf(html: Record<string, string>): Record<string, string> {
    const written: Record<string, string> = {};
    for (const attr of SHOWN) {
        const value = html[attr];
        if (value !== undefined) written[attr] = value === attr ? '' : value;
    }
    return written;
}

/**
 * @internal
 *
 * Values to pass for a prop, by its type in Zag's docs, the empty ones too. None for a type that is an
 * object of its own.
 */
export function valuesOfType(type: string): unknown[] {
    if (type.startsWith('string[]')) return [[], ['a'], ['a', 'b'], ['2026-12-24']];
    if (type.startsWith('number[]')) return [[], [50], [20, 80]];
    return type.split(' | ').flatMap((one): unknown[] =>
        // `"listbox" | "dialog"`
        /^"[^"]*"$/.test(one)
            ? [one.slice(1, -1)]
            : ((
                  {
                      boolean: [true, false],
                      CheckedState: [true, false, 'indeterminate'],
                      number: [0, 1, 2, 50],
                      // a length such as `number | string` has no empty value
                      string: type.includes('number') ? ['a'] : ['', 'a', 'b'],
                      DateView: ['day', 'month', 'year'],
                  } as Record<string, unknown[]>
              )[one] ?? [])
    );
}
