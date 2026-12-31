import type { CollectionItem } from '@zag-js/collection';
import * as zag from '@zag-js/select';
import type { Attrs } from '@zag-js/vanilla';
import {
    CollectionComponent,
    itemsIn,
    type CollectionProps,
} from '../../core/collection-component';
import { translation, type WithTexts } from '../../core/translations';
import type { PartsOf } from '../../core/zag-component';

const translations = {
    itemAnnouncement: translation(
        ({ label, value }: zag.ItemAnnouncementDetails) => ({ label, value }),
        ({ selected }) => (selected ? 'selected' : 'other')
    ),
};

/** The props of a Select: Zag's, with a `collection` that can also be its wire shape. */
export type SelectProps<T extends CollectionItem = CollectionItem> = CollectionProps<
    WithTexts<zag.Props<T>, typeof translations>,
    T
>;

/**
 * A Select, see `CollectionComponent` for its items. Render the options of the hidden `<select>`
 * yourself, Zag selects them.
 */
export class Select extends CollectionComponent<SelectProps, zag.Api, PartsOf<typeof zag>> {
    static componentName = 'select';
    static zag = zag;
    static translations = translations;
    static control = 'trigger';
    static lists = itemsIn('list');
    static texts = { valueText: (api: zag.Api) => api.valueAsString };

    render(): void {
        const valueText = this.optionalPart('valueText');
        const before = valueText?.textContent;
        super.render();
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

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        const props = super.getPartProps(part, args, el);
        if (part !== 'hiddenSelect' || !props) return props;
        // Zag selects the options itself. Its `value` here would select the empty option of an
        // empty select again, which a form submits instead of leaving the select out.
        const { value, ...rest } = props;
        return rest;
    }
}
