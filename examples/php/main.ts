import '../shared/styles.css';
import { debug, mountAll } from 'html-primitives';
import { Accordion } from 'html-primitives/accordion';
import { Tabs } from 'html-primitives/tabs';
import { Like } from './components/like/like';

// the hydration data and instances on window.htmlPrimitives, for the console
debug();

mountAll('accordion', ({ props }) => new Accordion(props).init());
mountAll('like', ({ props }) => new Like(props).init());
mountAll('tabs', ({ props }) => new Tabs(props).init());
