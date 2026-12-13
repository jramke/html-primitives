// How an item of a collection is read from its wire shape. No Zag import: the paint script reads
// items the same way a ListCollection does, see toListCollection().

/**
 * A collection as it travels in the hydration data: its items and the names of the properties to
 * read, where a `ListCollection` has functions. A name can be a path of properties joined by dots
 * (`meta.id`). The same shape the PHP `ListCollection` of fluid-primitives renders.
 */
export interface CollectionWire<T = unknown> {
    /** The items. */
    items: T[];
    /** The property that holds the value of an item. `value` by default. */
    itemToValueKey?: string | null;
    /** The property that holds the label of an item. `label` by default, then the value. */
    itemToStringKey?: string | null;
    /** The property that says whether an item is disabled. `disabled` by default. */
    isItemDisabledKey?: string | null;
    /** The property to group the items by. Not grouped by default. */
    groupByKey?: string | null;
    /** The order of the groups: `asc`, `desc` or the group keys in their order. */
    groupSort?: 'asc' | 'desc' | string[] | null;
}

function getByPath(item: unknown, path: string): any {
    return path.split('.').reduce<any>((value, key) => value?.[key], item);
}

// Zag types these as strings but never converts: a number as a value or label becomes one here,
// as the PHP side reads it.
function asString(value: unknown): string {
    return value == null ? '' : String(value);
}

/** @internal The value of an item. */
export function wireValue(wire: CollectionWire<any>, item: unknown): string {
    return asString(getByPath(item, wire.itemToValueKey ?? 'value'));
}

/** @internal The label of an item: a plain `{ value }` item needs none, a configured key never falls back. */
export function wireLabel(wire: CollectionWire<any>, item: unknown): string {
    const label = getByPath(item, wire.itemToStringKey ?? 'label');
    return asString(
        label ?? (wire.itemToStringKey ? '' : getByPath(item, wire.itemToValueKey ?? 'value'))
    );
}

/** @internal Whether an item is disabled. */
export function wireDisabled(wire: CollectionWire<any>, item: unknown): boolean {
    return Boolean(getByPath(item, wire.isItemDisabledKey ?? 'disabled'));
}

/** @internal The group of an item. */
export function wireGroup(wire: CollectionWire<any>, item: unknown): string {
    return asString(getByPath(item, wire.groupByKey!));
}

/**
 * @internal
 *
 * The values of the items by group, as `ListCollection.group()` orders them: `[[group, values]]`,
 * one group `''` when the items are not grouped.
 */
export function wireGroups(wire: CollectionWire<any>): Array<[string, string[]]> {
    const values = (items: unknown[]) => items.map(item => wireValue(wire, item));
    if (!wire.groupByKey) return [['', values(wire.items)]];
    const groups = new Map<string, unknown[]>();
    for (const item of wire.items) {
        const key = wireGroup(wire, item);
        groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    const entries = [...groups].map(([key, items]): [string, string[]] => [key, values(items)]);
    const sort = wire.groupSort;
    if (Array.isArray(sort)) {
        const rank = (key: string) => (sort.includes(key) ? sort.indexOf(key) : Infinity);
        entries.sort(([a], [b]) => rank(a) - rank(b));
    } else if (sort === 'asc') entries.sort(([a], [b]) => a.localeCompare(b));
    else if (sort === 'desc') entries.sort(([a], [b]) => b.localeCompare(a));
    return entries;
}
