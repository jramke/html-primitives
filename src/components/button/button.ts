import type { AnatomyPartName } from '@zag-js/anatomy';
import { normalizeProps } from '@zag-js/vanilla';
import type { Machine } from '../../core/machine';
import { ZagComponent } from '../../core/zag-component';
import { anatomy } from './button.anatomy';
import { connect } from './button.connect';
import { machine } from './button.machine';
import { splitProps } from './button.props';
import type { ButtonApi, ButtonProps, ButtonSchema, ButtonState } from './button.types';

export type { ButtonApi, ButtonProps, ButtonState } from './button.types';

/**
 * A button with a loading state: disabled while it loads, an indicator per state, and focusable
 * while disabled when you need it.
 */
export class Button extends ZagComponent<ButtonProps, ButtonApi, AnatomyPartName<typeof anatomy>> {
    static componentName = 'button';
    static zag = { anatomy, machine, connect: () => undefined, splitProps };

    initApi(): ButtonApi {
        return connect(this.machine as Machine<ButtonSchema>, normalizeProps);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
        if (part === 'indicator')
            return this.api.getIndicatorProps({ state: args.value as ButtonState });
        return super.getPartProps(part, args, el);
    }
}
