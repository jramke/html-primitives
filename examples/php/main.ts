import { mountAll } from 'vanilla-primitives';
import { Accordion } from 'vanilla-primitives/accordion';
import { Tabs } from 'vanilla-primitives/tabs';

mountAll('accordion', ({ props }) => new Accordion(props).init());
mountAll('tabs', ({ props }) => new Tabs(props).init());
