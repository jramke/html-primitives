// The prebuilt dist/paint.iife.js: every paint function, painting from the head.
import { paints } from './components';
import { startPainting } from './runtime';

startPainting(paints);
