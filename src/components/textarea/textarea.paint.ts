import { textControlChecks, textControlPaint } from '../input/text-control.paint';

// The initial state before it mounts, as its machine renders it.
export const paint = textControlPaint('textarea');
export const checks = textControlChecks;
