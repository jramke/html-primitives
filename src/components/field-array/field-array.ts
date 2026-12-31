import type { AnatomyPartName } from '@zag-js/anatomy';
import { normalizeProps } from '@zag-js/vanilla';
import { Machine } from '../../core/machine';
import { destroyWithin } from '../../core/mount';
import { Template } from '../../core/template';
import { ZagComponent } from '../../core/zag-component';
import { anatomy } from './field-array.anatomy';
import { connect } from './field-array.connect';
import { machine } from './field-array.machine';
import { splitProps } from './field-array.props';
import type { FieldArrayApi, FieldArrayProps } from './field-array.types';

export type {
    FieldArrayAnnounceInfo,
    FieldArrayAnnounceTranslation,
    FieldArrayApi,
    FieldArrayProps,
} from './field-array.types';

/**
 * Rows of fields the user adds and removes, such as the guests of a booking: a new row is a clone
 * of the `itemTemplate`, and every row after a removed one moves up, names included.
 */
export class FieldArray extends ZagComponent<
    FieldArrayProps,
    FieldArrayApi,
    AnatomyPartName<typeof anatomy>
> {
    static componentName = 'fieldArray';
    static keys = { item: ['value'] };
    static zag = { anatomy, machine, connect: () => undefined, splitProps };

    initMachine(props: FieldArrayProps & { id: string }): Machine<any> {
        const [machineProps] = splitProps(props);
        return new Machine(machine, machineProps);
    }

    initApi(): FieldArrayApi {
        return connect(this, normalizeProps);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
        // `aria-disabled`, not `disabled`: a disabled button cannot keep the focus a removal moves onto it
        if (part === 'removeTrigger') {
            const index = Number(args.value);
            return Number.isNaN(index) ? undefined : this.api.getRemoveTriggerProps(index);
        }
        return super.getPartProps(part, args, el);
    }

    /**
     * Creates the element of a new row, a clone of the `itemTemplate` with ids and hydration data of
     * its own. Override it when your templates need more than `Template` does.
     *
     * @param index - The index of the row.
     * @returns The element, or `null` without a template.
     */
    createRow(index: number): HTMLElement | null {
        const template = this.optionalPart<HTMLTemplateElement>('itemTemplate');
        return template && new Template(template, { value: String(index) }).root;
    }

    /** Destroys the components inside a row that is about to leave the page. */
    destroyRow(row: HTMLElement): void {
        destroyWithin(row);
    }

    render(): void {
        super.render();
        const emptyStateEl = this.optionalPart('emptyState');
        if (emptyStateEl) emptyStateEl.hidden = this.parts('item').length > 0;
    }
}
