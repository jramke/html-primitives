import type { CollectionItem, ListCollection } from '@zag-js/collection';
import * as zag from '@zag-js/listbox';
import type { Attrs } from '@zag-js/vanilla';
import { collectionEntries, collectionPartProps, labelGroups } from '../../core/collection-parts';
import type { BaseProps } from '../../core/component';
import { toListCollection, type CollectionWire } from '../../core/list-collection';
import { ZagComponent, type ListOf } from '../../core/zag-component';

/** The props of a Listbox: Zag's, with a `collection` that can also be its wire shape. */
export type ListboxProps<T extends CollectionItem = CollectionItem> = Partial<
    Omit<zag.Props<T>, 'collection'>
> &
    BaseProps & {
        /** The items. On the server the wire shape, in the browser also a `ListCollection`. */
        collection?: CollectionWire<T> | ListCollection<T>;
    };

/**
 * A list to pick one or more items from, without a popup. Its items come from `collection`, as a Select's: an item element is found by its
 * `data-value`, one the current collection no longer holds is hidden, and the items are grouped
 * as the collection groups them.
 */
export class Listbox extends ZagComponent<ListboxProps, zag.Api> {
    static componentName = 'listbox';
    static zag = zag;
    static lists: Record<string, ListOf<any>> = {
        items: { in: 'content', entries: (api: zag.Api) => collectionEntries(api.collection) },
    };
    static texts = { valueText: (api: zag.Api) => api.valueAsString };

    transformProps(props: ListboxProps): ListboxProps {
        return { ...props, collection: toListCollection(props.collection ?? { items: [] }) };
    }

    /** Changes props at runtime. A `collection` can be its wire shape here too. */
    updateProps(props: Partial<ListboxProps>): void {
        super.updateProps(
            props.collection ? { ...props, collection: toListCollection(props.collection) } : props
        );
    }

    render(): void {
        super.render();
        labelGroups(this.hydrator);
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        return collectionPartProps(this, part, args, partArgs =>
            super.getPartProps(part, partArgs)
        );
    }
}
