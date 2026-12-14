import { debug, mountAll } from '@croquis/ui';
import { Accordion } from '@croquis/ui/accordion';
import { Tabs } from '@croquis/ui/tabs';

// the hydration data and instances on window.croquis, for the console
debug();

mountAll('accordion', ({ props }) => new Accordion(props).init());
mountAll('tabs', ({ props }) => new Tabs(props).init());
