import * as zag from '@zag-js/clipboard';
import type { Attrs } from '@zag-js/vanilla';
import { defineComponent } from './core/zag-component';

/**
 * A Clipboard. Its indicator exists twice, one for `{ copied: true }` and one for
 * `{ copied: false }`, told apart by `data-value="copied"` or `"idle"`.
 */
export class Clipboard extends defineComponent('clipboard', zag) {
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> {
        if (part === 'indicator') return { copied: el.getAttribute('data-value') === 'copied' };
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        const props = super.getPartProps(part, args);
        if (part !== 'indicator' || !props) return props;
        return { ...props, 'data-value': args.copied ? 'copied' : 'idle' };
    }
}
