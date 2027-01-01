import { afterEach, expect, it, vi } from 'vitest';
import { debug, mount, mountAll, mountWithin } from '../src';
import { resetPage } from './helpers';

afterEach(() => {
    vi.unstubAllEnvs();
    resetPage();
});

it('turns debug() on in development, and debug(false) keeps it off', () => {
    vi.stubEnv('NODE_ENV', 'development');
    mountAll('tabs', () => {});
    expect(window.htmlPrimitives).toBeDefined();

    resetPage();
    debug(false);
    mountAll('tabs', () => {});
    expect(window.htmlPrimitives).toBeUndefined();
});

it('stays off outside development', () => {
    vi.stubEnv('NODE_ENV', 'production');
    mountAll('tabs', () => {});
    expect(window.htmlPrimitives).toBeUndefined();
});

const mistakes = () => {
    mountWithin(document.createElement('div'));
    return mount('tabs', 'missing', () => {});
};

it('keeps the warnings about a wrong mount() or mountWithin() out of production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    vi.stubEnv('NODE_ENV', 'production');
    expect(mistakes()).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();

    vi.stubEnv('NODE_ENV', 'development');
    mistakes();
    expect(warn.mock.calls.flat()).toEqual([
        expect.stringContaining('[html-primitives] mountWithin()'),
        expect.stringContaining('no hydration data for tabs "missing"'),
    ]);
    warn.mockRestore();
});
