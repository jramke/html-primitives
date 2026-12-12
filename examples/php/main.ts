import { debug, mountAll } from 'vanilla-primitives';
import { Accordion } from 'vanilla-primitives/accordion';
import { Tabs } from 'vanilla-primitives/tabs';

// the hydration data and instances on window.vanillaPrimitives, for the console
debug();

mountAll('accordion', ({ props }) => new Accordion(props).init());
mountAll('tabs', ({ props }) => new Tabs(props).init());
