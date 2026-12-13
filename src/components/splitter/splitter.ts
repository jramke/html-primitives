import * as zag from '@zag-js/splitter';
import { defineComponent } from '../../core/zag-component';

export class Splitter extends defineComponent('splitter', zag, {
    keys: { panel: ['id'], resizeTrigger: ['id'] },
}) {}
