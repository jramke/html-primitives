import * as zag from '@zag-js/checkbox';
import { defineComponent } from '../../core/zag-component';

export class Checkbox extends defineComponent('checkbox', zag, { control: 'hiddenInput' }) {}
