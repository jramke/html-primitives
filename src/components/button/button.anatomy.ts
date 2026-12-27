import { createAnatomy } from '@zag-js/anatomy';

export const anatomy = createAnatomy('button').parts('root', 'indicator');
export const parts = anatomy.build();
