import { textControlChecks, textControlPaint } from './text-control.paint';

// The initial state before it mounts, as its machine renders it.
export const paint = textControlPaint('input');
export const checks = textControlChecks;
