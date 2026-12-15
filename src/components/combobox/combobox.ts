import type { CollectionItem } from '@zag-js/collection';
import * as zag from '@zag-js/combobox';
import type { Attrs } from '@zag-js/vanilla';
import {
    CollectionComponent,
    itemsIn,
    type CollectionProps,
} from '../../core/collection-component';
import { dispatchChange } from '../../core/dispatch-change';

/** The props of a Combobox: Zag's, with a `collection` that can also be its wire shape. */
export type ComboboxProps<T extends CollectionItem = CollectionItem> = CollectionProps<
    zag.Props<T>,
    T
>;

/**
 * A Combobox, see `CollectionComponent` for its items. The input shows the label, so the form gets
 * the values from hidden inputs the root receives, one per value.
 */
export class Combobox extends CollectionComponent<ComboboxProps, zag.Api> {
    static componentName = 'combobox';
    static zag = zag;
    static control = 'input';
    static lists = itemsIn('list');
    // the trigger keeps the `data-focusable` Zag resolved for it on the server
    static keys = { trigger: ['focusable'] };

    transformProps(props: ComboboxProps): ComboboxProps {
        return {
            ...super.transformProps(props),
            // Zag writes the label of the selected item without an event, which a Field and a form
            // learn of a change from. Not `input`: that would open the list again.
            onSelect: details => {
                dispatchChange(this.hydrator.query('input'));
                props.onSelect?.(details);
            },
        };
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        const props = super.getPartProps(part, args);
        if (part !== 'input' || !props) return props;
        // the input holds the label or free text, the hidden inputs submit the value
        const { name, form, ...rest } = props;
        return rest;
    }

    render(): void {
        super.render();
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
