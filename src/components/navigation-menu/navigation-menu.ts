import * as zag from '@zag-js/navigation-menu';
import { defineComponent } from '../../core/zag-component';

export class NavigationMenu extends defineComponent('navigationMenu', zag, {
    // `current` is of one link, the links of an item share its value
    keys: { viewport: ['align'], viewportPositioner: ['align'], link: ['current'] },
}) {}
