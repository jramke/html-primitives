import { createAnatomy } from '@zag-js/anatomy';

export const anatomy = createAnatomy('field-array').parts(
    'root',
    'itemGroup',
    'item',
    'itemTemplate',
    'emptyState',
    'addTrigger',
    'removeTrigger'
);
export const parts = anatomy.build();
