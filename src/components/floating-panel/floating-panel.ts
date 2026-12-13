import * as zag from '@zag-js/floating-panel';
import { defineComponent } from '../../core/zag-component';

export class FloatingPanel extends defineComponent('floatingPanel', zag, {
    keys: { stageTrigger: ['stage'], resizeTrigger: ['placement'] },
}) {}
