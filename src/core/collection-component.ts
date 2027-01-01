import type { CollectionItem, ListCollection } from '@zag-js/collection';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from './component';
import { toListCollection, type CollectionWire } from './list-collection';
import type { Machine } from './machine';
import type { Entry } from './repeat';
import { ZagComponent, type ListOf, type PartDefaults } from './zag-component';

/** The props of a component with a collection: Zag's, with a `collection` that can also be its wire shape. */
export type CollectionProps<
    ZagProps extends { collection?: unknown },
    T extends CollectionItem = CollectionItem,
> = Partial<Omit<ZagProps, 'collection'>> &
    BaseProps & {
        /** The items. On the server the wire shape, in the browser also a `ListCollection`. */
        collection?: CollectionWire<T> | ListCollection<T>;
    };

/** The api of a component with a collection. */
export interface CollectionApi {
    collection: ListCollection<any>;
}

const ITEM_PARTS = new Set(['item', 'itemText', 'itemIndicator', 'itemCheckbox']);

/**
 * @internal
 *
 * The items of a collection as the list in `part`, see `repeat()`: flat, or in their groups when the
 * collection groups them. A server renders the items it has, flat or grouped, and a `<template>` of
 * the `itemGroup` part when it does not group them itself.
 */
export function itemsIn(part: string): Record<string, ListOf<any>> {
    return { items: { in: part, entries: (api: CollectionApi) => entriesOf(api.collection) } };
}

function entriesOf(collection: ListCollection<any>): Entry[] {
    const groups = collection.group();
    const item = (it: unknown): Entry => ({
        part: 'item',
        value: collection.getItemValue(it) ?? '',
        args: { item: it },
    });
    if (groups.length === 1 && groups[0][0] === '') return collection.items.map(item);
    return groups.map(([group, items]) => ({
        part: 'itemGroup',
        value: group,
        children: items.map(item),
    }));
}

/**
 * A component whose items come from a collection: Select, Combobox, Listbox, GridList. An item
 * element is found by its `data-value`.
 *
 * The markup holds every item the page rendered, so what a framework leaves out is hidden here: an
 * item the current collection no longer holds, a group without items, and `data-empty` on the
 * content, list and empty parts when the collection has no item. Computed from the collection, not
 * the DOM, so the server writes the same. Filtering is `updateProps({ collection })`.
 */
export class CollectionComponent<
    Props extends CollectionProps<{ collection?: unknown }>,
    Api extends CollectionApi,
    Part extends string = string,
> extends ZagComponent<Props, Api, Part> {
    // the items it started with: the markup still has the ones the current collection lost
    #initial!: ListCollection<any>;
    // the item texts that show the label of their item: the ones without a text of their own
    #labelled = new WeakSet<HTMLElement>();

    transformProps(props: Props): Props {
        return {
            ...super.transformProps(props),
            collection: toListCollection(props.collection ?? { items: [] }),
        };
    }

    initMachine(props: Props & { id: string }): Machine<any> {
        this.#initial = props.collection as ListCollection<any>;
        return super.initMachine(props);
    }

    render(): void {
        super.render();
        // an empty group label shows its group
        for (const label of this.markers.parts('itemGroupLabel')) {
            if (!label.textContent?.trim())
                label.textContent = label.getAttribute('data-value') ?? '';
        }
    }

    renderPart(
        part: string,
        args: Record<string, unknown>,
        el: HTMLElement,
        defaults?: PartDefaults
    ): void {
        let text = defaults?.text;
        if (part === 'itemText') {
            if (!el.textContent?.trim() && !el.firstElementChild) this.#labelled.add(el);
            const item = this.#itemOf(args);
            if (item && this.#labelled.has(el)) {
                text = this.api.collection.stringifyItem(item) ?? text;
            }
        }
        super.renderPart(part, args, el, { ...defaults, text });
    }

    resolvePart(
        part: string,
        args: Record<string, unknown>,
        el?: HTMLElement,
        defaults?: PartDefaults
    ) {
        if (part === 'itemGroup' || part === 'itemGroupLabel') {
            return super.resolvePart(part, args, el, defaults);
        }
        const item = this.#itemOf(args);
        if (!item && ITEM_PARTS.has(part)) return undefined;
        return super.resolvePart(part, item ? { ...args, item } : args, el, defaults);
    }

    // the item of a part, also one the current collection lost, whose element is hidden
    #itemOf({ item, value }: Record<string, unknown>): any {
        if (item || typeof value !== 'string') return item;
        return this.api.collection.find(value) ?? this.#initial.find(value);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        const { collection } = this.api;

        if (ITEM_PARTS.has(part)) {
            const item = this.#itemOf(args);
            if (!item) return undefined;
            const value = collection.getItemValue(item) ?? (args.value as string);
            const props = super.getPartProps(part, { ...args, item }, el);
            if (!props) return props;
            // the key of the part, also where Zag writes none (item text, indicator)
            const keyed = { ...props, 'data-value': value };
            if (part !== 'item') return keyed;
            return { ...keyed, hidden: value != null && collection.has(value) ? undefined : true };
        }

        // a group and its label are keyed by `data-value` too, which their getters take as `id` and
        // `htmlFor`
        if (part === 'itemGroup' || part === 'itemGroupLabel') {
            const arg = part === 'itemGroup' ? 'id' : 'htmlFor';
            const key = (args[arg] ?? args.value) as string | undefined;
            if (key === undefined) return super.getPartProps(part, args, el);
            const empty =
                part === 'itemGroup' && !collection.group().some(([group]) => group === key);
            return {
                ...super.getPartProps(part, { [arg]: key }, el),
                'data-value': key,
                hidden: empty ? true : undefined,
            };
        }

        const props = super.getPartProps(part, args, el);
        if (props && (part === 'content' || part === 'list' || part === 'empty')) {
            return { ...props, 'data-empty': collection.size === 0 ? '' : undefined };
        }
        return props;
    }
}
