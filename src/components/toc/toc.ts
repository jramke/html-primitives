import * as zag from '@zag-js/toc';
import type { Attrs } from '@zag-js/vanilla';
import { defineComponent } from '../../core/zag-component';

/**
 * A table of contents. Its `items` are plain data, so they travel. An item and its link find
 * their item by `data-value`. `scrollEl` is a function: pass it in the browser.
 */
export class Toc extends defineComponent('toc', zag) {
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        const args = super.getPartArgs(part, el);
        if (!args || (part !== 'item' && part !== 'link')) return args;
        const item = this.api.items.find(entry => entry.value === args.value);
        return item ? { ...args, item } : null;
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        if (part !== 'item' && part !== 'link') return super.getPartProps(part, args, el);
        const value = (args.item as zag.TocItem | undefined)?.value ?? args.value;
        const item = this.api.items.find(entry => entry.value === value);
        if (!item) return undefined;
        return { ...super.getPartProps(part, { item }, el), 'data-value': item.value };
    }
}
