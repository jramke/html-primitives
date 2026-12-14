import * as zag from '@zag-js/fieldset';
import { defineComponent } from '../../core/zag-component';

/** A group of fields with a legend, a helper text and an error text. */
export class Fieldset extends defineComponent('fieldset', zag) {}
