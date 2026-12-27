import { createAnatomy } from '@zag-js/anatomy';

export const anatomy = createAnatomy('input').parts('root', 'label', 'input', 'wordCount');
export const parts = anatomy.build();
