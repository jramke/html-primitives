import type { CollectionItem } from '@zag-js/collection';
import * as zag from '@zag-js/listbox';
import {
    CollectionComponent,
    itemsIn,
    type CollectionProps,
} from '../../core/collection-component';
import type { PartsOf } from '../../core/zag-component';

/** The props of a Listbox: Zag's, with a `collection` that can also be its wire shape. */
export type ListboxProps<T extends CollectionItem = CollectionItem> = CollectionProps<
    zag.Props<T>,
    T
>;

/** A list to pick one or more items from, without a popup, see `CollectionComponent` for its items. */
export class Listbox extends CollectionComponent<ListboxProps, zag.Api, PartsOf<typeof zag>> {
    static componentName = 'listbox';
    static zag = zag;
    static lists = itemsIn('content');
    static texts = { valueText: (api: zag.Api) => api.valueAsString };
}
