import * as zag from '@zag-js/clipboard';
import { defineComponent } from '../../core/zag-component';

export class Clipboard extends defineComponent('clipboard', zag, {
    keys: { indicator: ['copied'] },
}) {}
