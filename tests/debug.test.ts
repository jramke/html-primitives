import { afterEach, expect, it, vi } from 'vitest';
import { debug, mountAll } from '../src';
import { resetPage } from './helpers';

afterEach(() => {
    vi.unstubAllEnvs();
    resetPage();
});

it('turns debug() on in development, and debug(false) keeps it off', () => {
    vi.stubEnv('NODE_ENV', 'development');
    mountAll('tabs', () => {});
    expect(window.vanillaPrimitives).toBeDefined();

    resetPage();
    debug(false);
    mountAll('tabs', () => {});
    expect(window.vanillaPrimitives).toBeUndefined();
});

it('stays off outside development', () => {
    vi.stubEnv('NODE_ENV', 'production');
    mountAll('tabs', () => {});
    expect(window.vanillaPrimitives).toBeUndefined();
});
