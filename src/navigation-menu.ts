import * as zag from '@zag-js/navigation-menu';
import { defineComponent } from './core/zag-component';

export class NavigationMenu extends defineComponent('navigationMenu', zag) {
    // the viewport keeps the `data-align` Zag writes for the `align` it was rendered with
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> {
        const args = super.getPartArgs(part, el);
        if (part === 'viewport' || part === 'viewportPositioner') {
            args.align = el.getAttribute('data-align') ?? undefined;
        }
        return args;
    }
}
