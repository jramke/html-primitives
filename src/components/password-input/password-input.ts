import * as zag from '@zag-js/password-input';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class PasswordInput extends defineComponent('passwordInput', zag, {
    control: 'input',
    translations: {
        visibilityTrigger: translation(null, (visible: boolean) =>
            visible ? 'visible' : 'hidden'
        ),
    },
}) {}
