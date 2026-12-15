import * as zag from '@zag-js/number-input';
import type { BaseProps } from '../../core/component';
import { defineComponent } from '../../core/zag-component';
import { dispatchChange } from '../../core/dispatch-change';

type NumberInputProps = Partial<zag.Props> & BaseProps;

/** An input for a number, with steppers and a scrubber. */
export class NumberInput extends defineComponent('numberInput', zag, {
    control: 'input',
    texts: { valueText: api => api.formattedValue },
}) {
    #latestChange = 0;

    transformProps(props: NumberInputProps): NumberInputProps {
        return {
            ...props,
            // Typing fires an input event itself; a change the machine makes on its own (steppers,
            // arrow keys, the clamp on blur) needs one for the Field and the form around it. It is
            // a change, not an input event: the machine would read the text of the input back as
            // typed. It writes that text in an animation frame it requests after this callback, so
            // the event waits for it. The input shows the last value of a frame only, so only the
            // last change of one gets an event.
            onValueChange: details => {
                if (details.reason !== 'input-change') {
                    const change = ++this.#latestChange;
                    queueMicrotask(() =>
                        requestAnimationFrame(() => {
                            if (change === this.#latestChange) {
                                dispatchChange(this.hydrator.query('input'));
                            }
                        })
                    );
                }
                props.onValueChange?.(details);
            },
        };
    }
}
