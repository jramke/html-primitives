import * as zag from '@zag-js/switch';
import { defineComponent } from '../../core/zag-component';

export class Switch extends defineComponent('switch', zag, { control: 'hiddenInput' }) {}
