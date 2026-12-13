import * as zag from '@zag-js/scroll-area';
import { defineComponent } from '../../core/zag-component';

export class ScrollArea extends defineComponent('scrollArea', zag, {
    keys: { scrollbar: ['orientation'], thumb: ['orientation'] },
}) {}
