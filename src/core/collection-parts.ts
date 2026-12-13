import type { ListCollection } from '@zag-js/collection';
import type { Attrs } from '@zag-js/vanilla';
import { placeGroups } from './collection-groups';
import type { Hydrator } from './hydrator';

/** What `collectionPartProps()` needs from a component with a collection. */
interface CollectionHost {
    api: { collection: ListCollection<any> };
    userProps: { collection?: unknown };
}

const ITEM_PARTS = new Set(['item', 'itemText', 'itemIndicator']);

/**
 * @internal
 *
 * The props of the parts of a component whose items come from a collection (Select, Combobox).
 * The markup holds every item the page rendered, so what a framework leaves out is hidden here: an
 * item the current collection no longer holds, a group without items, and `data-empty` on the
 * content, list and empty parts when the collection has no item. Computed from the collection, not
 * the DOM, so the server writes the same.
 *
 * An item part finds its item by its `data-value`, in the current collection or else the one it
 * started with, and writes that `data-value` itself. A group and its label are keyed by
 * `data-value` too, which their getters take as `id` and `htmlFor`.
 */
export function collectionPartProps(
    host: CollectionHost,
    part: string,
    args: Record<string, unknown>,
    getProps: (args: Record<string, unknown>) => Attrs | undefined
): Attrs | undefined {
    const current = host.api.collection;

    if (ITEM_PARTS.has(part)) {
        const source = host.userProps.collection as ListCollection<any>;
        const value = args.item ? current.getItemValue(args.item) : (args.value as string);
        const item = args.item ?? current.find(value) ?? source.find(value);
        if (!item) return undefined;
        const props = getProps({ ...args, item });
        if (!props) return props;
        // the key of the part, also where Zag writes none (item text, indicator)
        const keyed = { ...props, 'data-value': current.getItemValue(item) ?? value };
        if (part !== 'item') return keyed;
        return { ...keyed, hidden: value != null && current.has(value) ? undefined : true };
    }

    if (part === 'itemGroup' || part === 'itemGroupLabel') {
        const arg = part === 'itemGroup' ? 'id' : 'htmlFor';
        const key = (args[arg] ?? args.value) as string | undefined;
        if (key === undefined) return getProps(args);
        const props = getProps({ [arg]: key });
        const empty = !current.group().some(([group]) => group === key);
        return {
            ...props,
            'data-value': key,
            hidden: part === 'itemGroup' && empty ? true : undefined,
        };
    }

    const props = getProps(args);
    if (props && (part === 'content' || part === 'list' || part === 'empty')) {
        return { ...props, 'data-empty': current.size === 0 ? '' : undefined };
    }
    return props;
}

/**
 * @internal
 *
 * Puts the items into their groups, cloned from an `itemGroupTemplate` in the list, as the
 * current collection groups them. Without a template the markup holds its groups already.
 */
export function renderGroups(host: CollectionHost & { hydrator: Hydrator }): void {
    const template = host.hydrator.query<HTMLTemplateElement>('itemGroupTemplate');
    const list = template?.parentElement;
    if (!template || !list) return;
    const { collection } = host.api;
    placeGroups(
        template,
        collection
            .group()
            .map(([group, items]) => [
                group,
                items.map(item => collection.getItemValue(item) ?? ''),
            ]),
        (part, value) =>
            host.hydrator
                .queryAll(part, list)
                .find(el => el.getAttribute('data-value') === value) ?? null,
        part => host.hydrator.attr(part)
    );
}
