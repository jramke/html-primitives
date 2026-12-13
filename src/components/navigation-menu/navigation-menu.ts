import * as zag from '@zag-js/navigation-menu';
import { defineComponent } from '../../core/zag-component';

export class NavigationMenu extends defineComponent('navigationMenu', zag, {
    keys: { viewport: ['align'], viewportPositioner: ['align'] },
}) {}
