import * as zag from '@zag-js/scroll-area';
import { defineComponent } from './core/zag-component';

export class ScrollArea extends defineComponent('scrollArea', zag) {
    // the `data-orientation` Zag writes on a scrollbar and its thumb is also what tells them apart
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> {
        if (part === 'scrollbar' || part === 'thumb') {
            return { orientation: el.getAttribute('data-orientation') ?? undefined };
        }
        return super.getPartArgs(part, el);
    }
}
