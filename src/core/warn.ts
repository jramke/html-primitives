import { store } from './store';

/**
 * @internal
 *
 * Warns the developer, in the console of the browser or the server, when `process.env.NODE_ENV` is
 * `'development'`. In the browser, a connector can decide it with `debug()` instead.
 */
export function warn(message: string, ...details: unknown[]): void {
    const enabled = store().debug ?? inDevelopment();
    if (enabled) console.warn(`[html-primitives] ${message}`, ...details);
}

// Bundlers replace `process.env.NODE_ENV` with a string; without one, `process` does not exist.
function inDevelopment(): boolean {
    try {
        return process.env.NODE_ENV === 'development';
    } catch {
        return false;
    }
}
