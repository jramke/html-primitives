import type { CollectionItem, ListCollection } from '@zag-js/collection';
import * as zag from '@zag-js/select';
import type { Attrs } from '@zag-js/vanilla';
import { collectionEntries, collectionPartProps, labelGroups } from '../../core/collection-parts';
import type { BaseProps } from '../../core/component';
import { toListCollection, type CollectionWire } from '../../core/list-collection';
import { ZagComponent, type ListOf } from '../../core/zag-component';

/** The props of a Select: Zag's, with a `collection` that can also be its wire shape. */
export type SelectProps<T extends CollectionItem = CollectionItem> = Partial<
    Omit<zag.Props<T>, 'collection'>
> &
    BaseProps & {
        /** The items. On the server the wire shape, in the browser also a `ListCollection`. */
        collection?: CollectionWire<T> | ListCollection<T>;
    };

/**
 * A Select. Its items come from `collection`: an item element is found by its `data-value`, and
 * one the current collection no longer holds is hidden, so filtering is
 * `updateProps({ collection })`. Render the options of the hidden `<select>` yourself, Zag
 * selects them.
 */
export class Select extends ZagComponent<SelectProps, zag.Api> {
    static componentName = 'select';
    static zag = zag;
    static control = 'trigger';
    static lists: Record<string, ListOf<any>> = {
        items: { in: 'list', entries: (api: zag.Api) => collectionEntries(api.collection) },
    };
    static texts = { valueText: (api: zag.Api) => api.valueAsString };

    transformProps(props: SelectProps): SelectProps {
        return { ...props, collection: toListCollection(props.collection ?? { items: [] }) };
    }

    /** Changes props at runtime. A `collection` can be its wire shape here too. */
    updateProps(props: Partial<SelectProps>): void {
        super.updateProps(
            props.collection ? { ...props, collection: toListCollection(props.collection) } : props
        );
    }

    render(): void {
        const valueText = this.hydrator.query('valueText');
        const before = valueText?.textContent;
        super.render();
        labelGroups(this.hydrator);
        if (!valueText || valueText.textContent === before) return;
        // Safari keeps the old text in its accessibility tree and reads it when the trigger gets the
        // focus, until the element is another one: https://github.com/chakra-ui/zag/issues/3099
        queueMicrotask(() => {
            if (!valueText.isConnected) return;
            const copy = valueText.cloneNode(true) as HTMLElement;
            valueText.replaceWith(copy);
            copy.replaceWith(valueText);
        });
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        if (part === 'hiddenSelect') {
            // Zag selects the options itself. Its `value` here would select the empty option of an
            // empty select again, which a form submits instead of leaving the select out.
            const { value, ...props } = super.getPartProps(part, args) ?? {};
            return props;
        }
        return collectionPartProps(this, part, args, partArgs =>
            super.getPartProps(part, partArgs)
        );
    }
}
