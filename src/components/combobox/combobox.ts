import type { CollectionItem, ListCollection } from '@zag-js/collection';
import * as zag from '@zag-js/combobox';
import type { Attrs } from '@zag-js/vanilla';
import { collectionEntries, collectionPartProps, labelGroups } from '../../core/collection-parts';
import type { BaseProps } from '../../core/component';
import { toListCollection, type CollectionWire } from '../../core/list-collection';
import { ZagComponent, type ListOf } from '../../core/zag-component';
import { dispatchChange } from '../../core/dispatch-change';

/** The props of a Combobox: Zag's, with a `collection` that can also be its wire shape. */
export type ComboboxProps<T extends CollectionItem = CollectionItem> = Partial<
    Omit<zag.Props<T>, 'collection'>
> &
    BaseProps & {
        /** The items. On the server the wire shape, in the browser also a `ListCollection`. */
        collection?: CollectionWire<T> | ListCollection<T>;
    };

/**
 * A Combobox. Its items come from `collection` like those of a Select. The input shows the label,
 * so the form gets the values from hidden inputs the root receives, one per value.
 */
export class Combobox extends ZagComponent<ComboboxProps, zag.Api> {
    static componentName = 'combobox';
    static zag = zag;
    static control = 'input';
    static lists: Record<string, ListOf<any>> = {
        items: { in: 'list', entries: (api: zag.Api) => collectionEntries(api.collection) },
    };
    // the trigger keeps the `data-focusable` Zag resolved for it on the server
    static keys = { trigger: ['focusable'] };

    transformProps(props: ComboboxProps): ComboboxProps {
        return {
            ...props,
            collection: toListCollection(props.collection ?? { items: [] }),
            // Zag writes the label of the selected item without an event, which a Field and a form
            // learn of a change from. Not `input`: that would open the list again.
            onSelect: details => {
                dispatchChange(this.hydrator.query('input'));
                props.onSelect?.(details);
            },
        };
    }

    /** Changes props at runtime. A `collection` can be its wire shape here too. */
    updateProps(props: Partial<ComboboxProps>): void {
        super.updateProps(
            props.collection ? { ...props, collection: toListCollection(props.collection) } : props
        );
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        if (part === 'input') {
            // the input holds the label or free text, the hidden inputs submit the value
            const { name, form, ...props } = super.getPartProps(part, args) ?? {};
            return props;
        }
        return collectionPartProps(this, part, args, partArgs =>
            super.getPartProps(part, partArgs)
        );
    }

    render(): void {
        super.render();
        labelGroups(this.hydrator);
        this.#syncHiddenInputs();
    }

    // TODO(zag discussion #3333): Zag submits the label of the input, not the value
    #syncHiddenInputs() {
        const root = this.hydrator.query('root');
        if (!root) return;
        const name: string | undefined = this.machine.prop('name');
        const form: string | undefined = this.machine.prop('form');

        // with `allowCustomValue`, free text that matches no item is the value
        const { value, inputValue, valueAsString } = this.api;
        const custom =
            this.machine.prop('allowCustomValue') &&
            inputValue.trim() !== '' &&
            inputValue !== valueAsString;
        const values = !name ? [] : value.length > 0 ? value : custom ? [inputValue] : [];

        const inputs = this.hydrator.queryAll<HTMLInputElement>('hiddenInput', root);
        while (inputs.length > values.length) inputs.pop()!.remove();
        while (inputs.length < values.length) {
            const input = this.hydrator.doc.createElement('input');
            input.type = 'hidden';
            this.hydrator.stamp(input, 'hiddenInput');
            root.append(input);
            inputs.push(input);
        }
        inputs.forEach((input, index) => {
            input.name = name!;
            input.value = values[index];
            input.disabled = this.api.disabled;
            if (form) input.setAttribute('form', form);
            else input.removeAttribute('form');
        });
    }
}
