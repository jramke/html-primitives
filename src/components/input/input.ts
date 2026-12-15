import { connect } from './input.connect';
import { machine } from './input.machine';
import { splitProps } from './input.props';
import type { InputApi, InputProps } from './input.types';
import { TextControl } from './text-control';

export type { InputApi, InputProps } from './input.types';

/**
 * A text input with a label and a word count. Its `maxLength` can block, warn or make the Field
 * around it invalid, see `maxLengthBehavior`.
 */
export class Input extends TextControl<InputProps, InputApi> {
    static componentName = 'input';
    static zag = { machine, connect, splitProps };
    static control = 'input';
}
