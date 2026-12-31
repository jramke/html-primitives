// The conditions of the contract: when an attribute of the first state is on, as data a server in any
// language evaluates, and the states they are held against.

import { SHOWN } from './first-paint-check';

/**
 * One condition, turned around by `not`, or a group of them:
 *
 * - `prop`: the prop has a value that is not empty: `null`, `false`, `''` and `[]` are, `0` is not.
 * - `item`: the same for an argument of the item, such as `disabled`. With a `prop`, the prop decides for
 *   an item that does not pass it: `disabled: false` keeps an item of a disabled Accordion enabled.
 * - `is`: with a `prop` or an `item`, it has this value: `checked` is `'indeterminate'`, `page` is `1`.
 * - `above`, `atLeast`, `below`, `atMost`: a number compared with a prop, by its name, or with a number:
 *   `value` at least `max`. `length` instead of `prop` counts the characters or entries of the prop. A
 *   number in a string counts, and nothing holds for what is no number.
 * - `valueIn`: the value of the item is the one of the prop, or one of its list, compared as strings.
 * - `any`, `all`: a group, where no flat list of conditions is enough: `open`, and either no value or the
 *   one that is current.
 *
 * A prop is the controlled one or its default: `open` is `open`, or `defaultOpen` where `open` is not
 * passed. The `defaults` of the component are its props where none is passed.
 */
export type Condition =
    | { prop: string; is?: string | number | false; not?: true }
    | { item: string; prop?: string; is?: string; not?: true }
    | { valueIn: string; not?: true }
    | Comparison
    | When;

/** A number that is above, below, … a prop or a number. */
export type Comparison = { prop?: string; item?: string; length?: string } & {
    [operator in keyof typeof OPERATORS]?: string | number;
};

const OPERATORS = {
    above: (a: number, b: number) => a > b,
    atLeast: (a: number, b: number) => a >= b,
    below: (a: number, b: number) => a < b,
    atMost: (a: number, b: number) => a <= b,
};
/** @internal */
export const operators = Object.keys(OPERATORS) as Array<keyof typeof OPERATORS>;

/** @internal */
export const isComparison = (condition: Condition): condition is Comparison =>
    operators.some(operator => operator in condition);

/** When an attribute is on: one of the conditions of `any` holds, or `all` of them. */
export type When = { any: Condition[] } | { all: Condition[] };

type Values = Record<string, unknown>;

// `value: null` is passed: a Progress without a value, whatever its default is
const propOf = (props: Values, name: string) =>
    name in props ? props[name] : props[`default${name[0].toUpperCase()}${name.slice(1)}`];
const isFilled = (value: unknown) =>
    Array.isArray(value) ? value.length > 0 : value === 0 || Boolean(value);

/** @internal The number a prop or an argument is, `'5'` too. */
export const numberOf = (value: unknown): number | undefined =>
    typeof value === 'number' || (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value))
        ? Number(value)
        : undefined;

function compares(condition: Comparison, props: Values, args: Values): boolean {
    const operator = operators.find(one => one in condition)!;
    const operand = condition[operator]!;
    const { prop, item, length } = condition;
    const a = length
        ? ((propOf(props, length) as string | unknown[] | undefined)?.length ?? 0)
        : numberOf(prop ? propOf(props, prop) : args[item!]);
    const b = typeof operand === 'number' ? operand : numberOf(propOf(props, operand));
    return a !== undefined && b !== undefined && OPERATORS[operator](a, b);
}

/** Whether a condition holds. A server evaluates the same in its language, see `examples/php`. */
function holds(condition: Condition, props: Values, args: Values): boolean {
    if ('any' in condition || 'all' in condition) return isOnIn(condition, { props, args });
    if (isComparison(condition)) return compares(condition, props, args);
    let result: boolean;
    if ('item' in condition || 'prop' in condition) {
        const { prop, is } = condition;
        const own = 'item' in condition ? args[condition.item] : undefined;
        const value = own ?? (prop && propOf(props, prop));
        result = is === undefined ? isFilled(value) : value === is;
    } else {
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
 * `undefined` when none does. `all: []` is on in every row. `isNested` also tries groups of two
 * conditions, for what no flat list says.
 */
export function findWhen(rows: Row[], conditions: Condition[], isNested = false): When | undefined {
    if (rows.every(row => row.on)) return { all: [] };
    // one bit per row: a search looks at thousands of groups
    const bits = (test: (row: Row) => boolean) =>
        BigInt('0b' + rows.map(row => (test(row) ? 1 : 0)).join(''));
    const all = bits(() => true);
    const isOn = bits(row => row.on);
    const held = conditions.map(condition => ({
        condition,
        rows: bits(row => holds(condition, row.props, row.args)),
    }));
    const count = (mask: bigint) => mask.toString(2).replaceAll('0', '').length;

    // `any`: conditions that hold for no row that is off, until they cover all that are on. `all` is
    // the same with on and off swapped
    const cover = (on: boolean): Condition[] | undefined => {
        const wanted = on ? isOn : all ^ isOn;
        const covering = held.map(one => ({ ...one, rows: on ? one.rows : all ^ one.rows }));
        const fits = ({ rows: covers }: { rows: bigint }) =>
            covers !== 0n && (covers & wanted) === covers;
        const candidates = covering.filter(fits);
        if (isNested) {
            // a group is only chosen where it covers more than a condition
            const rest = covering.filter(one => !fits(one) && (one.rows & wanted) !== 0n);
            for (const [index, one] of rest.entries()) {
                for (const other of rest.slice(index + 1)) {
                    const both = one.rows & other.rows;
                    if (!fits({ rows: both })) continue;
                    const group = [one.condition, other.condition];
                    candidates.push({
                        condition: on ? { all: group } : { any: group },
                        rows: both,
                    });
                }
            }
        }
        let open = wanted;
        const chosen: Condition[] = [];
        while (open !== 0n) {
            let best: (typeof candidates)[number] | undefined;
            let most = 0;
            for (const candidate of candidates) {
                const covers = count(candidate.rows & open);
                if (covers > most) [best, most] = [candidate, covers];
            }
            if (!best) return undefined;
            chosen.push(best.condition);
            open &= ~best.rows;
        }
        return candidates.map(({ condition }) => condition).filter(one => chosen.includes(one));
    };
    const [any, every] = [cover(true), cover(false)];
    if (any && (!every || any.length <= every.length)) return { any };
    return every && { all: every };
}

/** @internal The conditions in words. `isList` tells a prop that holds several values. */
export function describeWhen(when: When, isList: (prop: string) => boolean): string {
    const conditions = 'any' in when ? when.any : when.all;
    return conditions.length === 0 ? 'Always' : `When ${inWords(when, isList)}`;
}

function inWords(when: When, isList: (prop: string) => boolean): string {
    const conditions = 'any' in when ? when.any : when.all;
    const words = conditions.map((condition): string => {
        if ('any' in condition || 'all' in condition) return `(${inWords(condition, isList)})`;
        if (isComparison(condition)) {
            const { prop, item, length } = condition;
            const operator = operators.find(one => one in condition)!;
            const own = item === 'value' ? 'its value' : `its \`${item}\``;
            const one = length ? `the length of \`${length}\`` : prop ? `\`${prop}\`` : own;
            const words = operator.replace(/[A-Z]/, letter => ` ${letter.toLowerCase()}`);
            return `${one} is ${words} \`${condition[operator]}\``;
        }
        const not = condition.not ? 'not ' : '';
        if ('item' in condition && condition.item === 'value' && condition.is === undefined) {
            return `it has ${condition.not ? 'no' : 'a'} value`;
        }
        if ('item' in condition) {
            const inherits = condition.prop
                ? `, by itself or by the \`${condition.prop}\` prop`
                : '';
            return condition.is === undefined
                ? `its item is ${not}\`${condition.item}\`${inherits}`
                : `its \`${condition.item}\` is ${not}\`${condition.is}\``;
        }
        if ('prop' in condition) {
            return condition.is === undefined
                ? `${not}\`${condition.prop}\``
                : `\`${condition.prop}\` is ${not}\`${condition.is}\``;
        }
        return `its value is ${not}${isList(condition.valueIn) ? 'in' : 'the'} \`${condition.valueIn}\``;
    });
    return words.join('any' in when ? ', or ' : ', and ');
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
    // `("small" | "large")[]`
    const entries = /^\((.*)\)\[\](?: \| null)?$/.exec(type);
    if (entries) return [[], ...valuesOfType(entries[1]).map(value => [value])];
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
