import * as zag from '@zag-js/password-input';
import { defineComponent } from '../../core/zag-component';

export class PasswordInput extends defineComponent('passwordInput', zag, { control: 'input' }) {}
