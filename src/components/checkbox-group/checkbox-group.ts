import type { AnatomyPartName } from '@zag-js/anatomy';
import { normalizeProps } from '@zag-js/vanilla';
import { ZagComponent, type FieldContext } from '../../core/zag-component';
import { anatomy } from './checkbox-group.anatomy';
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
export class CheckboxGroup extends ZagComponent<
    CheckboxGroupProps,
    CheckboxGroupApi,
    AnatomyPartName<typeof anatomy>
> {
    static componentName = 'checkboxGroup';
    static zag = { anatomy, machine, connect, splitProps };
    static control = 'root';

    initApi(): CheckboxGroupApi {
        return connect(this.machine.service, normalizeProps);
    }

    fieldContext(): FieldContext {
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
