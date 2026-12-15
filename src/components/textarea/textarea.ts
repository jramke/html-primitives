import { TextControl } from '../input/text-control';
import { connect } from './textarea.connect';
import { machine } from './textarea.machine';
import { splitProps } from './textarea.props';
import type { TextareaApi, TextareaProps } from './textarea.types';

export type { TextareaApi, TextareaProps } from './textarea.types';

/**
 * A text area with a label and a word count. Its `maxLength` can block, warn or make the Field
 * around it invalid, see `maxLengthBehavior`.
 */
export class Textarea extends TextControl<TextareaProps, TextareaApi> {
    static componentName = 'textarea';
    static zag = { machine, connect, splitProps };
    static control = 'textarea';
}
