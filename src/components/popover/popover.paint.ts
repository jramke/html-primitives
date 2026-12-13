import { overlay, OVERLAY_CHECKS } from '../../paint/overlay';
import type { Paint, PaintChecks } from '../../paint/runtime';

// Closed: what is hidden and what carries its state. An open one waits for the component.
export const paint: Paint = overlay(true, ['content'], ['trigger', 'indicator', 'arrow']);

export const checks: PaintChecks = OVERLAY_CHECKS;
