import type { CollectionItem } from '@zag-js/collection';
import * as zag from '@zag-js/gridlist';
import {
    CollectionComponent,
    itemsIn,
    type CollectionProps,
} from '../../core/collection-component';
import type { PartsOf } from '../../core/zag-component';

/** The props of a GridList: Zag's, with a `collection` that can also be its wire shape. */
export type GridListProps<T extends CollectionItem = CollectionItem> = CollectionProps<
    zag.Props<T>,
    T
>;

/**
 * A grid of items to pick from, the arrow keys move in two dimensions, see `CollectionComponent`
 * for its items.
 */
export class GridList extends CollectionComponent<GridListProps, zag.Api, PartsOf<typeof zag>> {
    static componentName = 'gridlist';
    static zag = zag;
    static lists = itemsIn('content');
}
