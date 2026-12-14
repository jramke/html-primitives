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
    expect(window.croquis).toBeDefined();

    resetPage();
    debug(false);
    mountAll('tabs', () => {});
    expect(window.croquis).toBeUndefined();
});

it('stays off outside development', () => {
    vi.stubEnv('NODE_ENV', 'production');
    mountAll('tabs', () => {});
    expect(window.croquis).toBeUndefined();
});
