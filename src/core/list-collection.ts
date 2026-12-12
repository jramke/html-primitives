import { ListCollection, type CollectionItem } from '@zag-js/collection';

/**
 * A collection as it travels in the hydration data: its items and the names of the properties to
 * read, where a `ListCollection` has functions. A name can be a path of properties joined by dots
 * (`meta.id`). The same shape the PHP `ListCollection` of fluid-primitives renders.
 */
export interface CollectionWire<T = CollectionItem> {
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

/**
 * Turns the wire shape of a collection into Zag's `ListCollection`. A `ListCollection` is returned
 * as it is, so a client that builds one itself, with functions, can pass it instead.
 *
 * @param collection - The wire shape, or a `ListCollection`.
 */
export function toListCollection<T extends CollectionItem>(
    collection: CollectionWire<T> | ListCollection<T>
): ListCollection<T> {
    if (collection instanceof ListCollection) return collection;
    const { items, itemToValueKey, itemToStringKey, isItemDisabledKey, groupByKey, groupSort } =
        collection;

    return new ListCollection<T>({
        items,
        itemToValue: item => asString(getByPath(item, itemToValueKey ?? 'value')),
        itemToString: item => {
            const label = getByPath(item, itemToStringKey ?? 'label');
            // a plain `{ value }` item needs no label, a configured key never falls back
            return asString(
                label ?? (itemToStringKey ? '' : getByPath(item, itemToValueKey ?? 'value'))
            );
        },
        isItemDisabled: isItemDisabledKey
            ? item => Boolean(getByPath(item, isItemDisabledKey))
            : undefined,
        groupBy: groupByKey ? item => asString(getByPath(item, groupByKey)) : undefined,
        groupSort: groupSort ?? undefined,
    });
}
