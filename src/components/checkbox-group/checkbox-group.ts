import { normalizeProps } from '@zag-js/vanilla';
import { provide, type Provision } from '../../core/context';
import { ZagComponent, type FieldContext } from '../../core/zag-component';
import { connect } from './checkbox-group.connect';
import { machine } from './checkbox-group.machine';
import { splitProps } from './checkbox-group.props';
import type { CheckboxGroupApi, CheckboxGroupProps } from './checkbox-group.types';

export type { CheckboxGroupApi, CheckboxGroupProps } from './checkbox-group.types';

/**
 * Checkboxes that share one name and one value, a list of the `value`s of the checked ones. Each
 * Checkbox inside takes its `checked` state, `name`, `disabled`, `readOnly` and `invalid` from the
 * group, and a Field around the group describes the group, not every checkbox.
 */
export class CheckboxGroup extends ZagComponent<CheckboxGroupProps, CheckboxGroupApi> {
    static componentName = 'checkboxGroup';
    static zag = { machine, connect, splitProps };
    static control = 'root';

    #provision: Provision<FieldContext> | undefined;

    init(): this {
        super.init();
        const rootEl = this.hydrator.query('root');
        if (rootEl) {
            this.#provision = provide(rootEl, 'field', this.#context());
            this.machine.subscribe(() => this.#provision?.update(this.#context()));
        }
        return this;
    }

    initApi(): CheckboxGroupApi {
        return connect(this.machine.service, normalizeProps);
    }

    destroy(): void {
        this.#provision?.remove();
        super.destroy();
    }

    #context(): FieldContext {
        const api = this.api;
        return {
            props: component => {
                const value = String(component.userProps.value ?? 'on');
                const item = api.getItemProps({ value });
                return {
                    checked: item.checked,
                    onCheckedChange: () => item.onCheckedChange(),
                    name: item.name,
                    disabled: item.disabled,
                    readOnly: item.readOnly,
                    invalid: item.invalid,
                };
            },
        };
    }
}
