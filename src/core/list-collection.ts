import { ListCollection, type CollectionItem } from '@zag-js/collection';
import {
    wireDisabled,
    wireGroup,
    wireLabel,
    wireValue,
    type CollectionWire,
} from './collection-wire';

export type { CollectionWire } from './collection-wire';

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
    const { items, isItemDisabledKey, groupByKey, groupSort } = collection;

    return new ListCollection<T>({
        items,
        itemToValue: item => wireValue(collection, item),
        itemToString: item => wireLabel(collection, item),
        isItemDisabled: isItemDisabledKey ? item => wireDisabled(collection, item) : undefined,
        groupBy: groupByKey ? item => wireGroup(collection, item) : undefined,
        groupSort: groupSort ?? undefined,
    });
}
