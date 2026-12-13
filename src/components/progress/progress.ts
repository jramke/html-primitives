import * as zag from '@zag-js/progress';
import { defineComponent } from '../../core/zag-component';

export class Progress extends defineComponent('progress', zag, {
    texts: { valueText: api => api.valueAsString },
}) {}
