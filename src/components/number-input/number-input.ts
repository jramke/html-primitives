import * as zag from '@zag-js/number-input';
import { defineComponent } from '../../core/zag-component';

export class NumberInput extends defineComponent('numberInput', zag, {
    control: 'input',
    texts: { valueText: api => api.formattedValue },
}) {}
