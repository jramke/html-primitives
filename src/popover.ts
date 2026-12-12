import * as zag from '@zag-js/popover';
import { defineComponent } from './core/zag-component';

export class Popover extends defineComponent('popover', zag) {
    // a title or description without a value of its own belongs to the content around it
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> {
        const args = super.getPartArgs(part, el);
        if ((part === 'title' || part === 'description') && args.value === undefined) {
            const value = el.closest(this.selector('content'))?.getAttribute('data-value');
            if (value != null) args.value = value;
        }
        return args;
    }
}
