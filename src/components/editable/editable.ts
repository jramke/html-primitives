import * as zag from '@zag-js/editable';
import { defineComponent } from '../../core/zag-component';

export class Editable extends defineComponent('editable', zag, {
    control: 'input',
    texts: { preview: api => api.valueText },
}) {}
