import { overlay } from '../../paint/helpers';
import type { Paint } from '../../paint/runtime';

// Closed: what is hidden and what carries its state. An open one waits for the component.
export const paint: Paint = overlay(true, ['content'], ['trigger', 'indicator', 'arrow']);
