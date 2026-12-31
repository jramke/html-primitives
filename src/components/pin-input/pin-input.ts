import * as zag from '@zag-js/pin-input';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class PinInput extends defineComponent('pinInput', zag, {
    control: 'input',
    translations: {
        inputLabel: translation((index: number, count: number) => ({ number: index + 1, count })),
    },
}) {}
