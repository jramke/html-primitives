import { createAnatomy } from '@zag-js/anatomy';

export const anatomy = createAnatomy('checkbox-group').parts('root', 'label');
export const parts = anatomy.build();
