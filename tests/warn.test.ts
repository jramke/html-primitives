// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { debug } from '../src';
import { Accordion } from '../src/components/accordion/accordion';
import { createCollector } from '../src/ssr';

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    // neither turned on nor off, as in a new process
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('html-primitives')];
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

/** Makes both mistakes the server warns about, and returns the block. */
function renderWithMistakes(): string {
    const collector = createCollector();
    Accordion.ssr(collector, { id: 'faq' });
    const accordion = Accordion.ssr(collector, { id: 'faq' });
    const script = collector.toScript();
    accordion.item({ value: 'late', disabled: true });
    return script;
}

const messages = () => warn.mock.calls.map(([message]: any[]) => message);
const both = [
    expect.stringContaining('[html-primitives] Two accordion instances have the id "faq"'),
    expect.stringContaining('after toScript()'),
];

describe('the warnings of the server', () => {
    it('follow NODE_ENV', () => {
        vi.stubEnv('NODE_ENV', 'production');
        // a positive control: it did render
        expect(renderWithMistakes()).toContain('"faq"');
        expect(messages()).toEqual([]);

        vi.stubEnv('NODE_ENV', 'development');
        renderWithMistakes();
        expect(messages()).toEqual(both);
    });

    it('follow debug() over NODE_ENV', () => {
        vi.stubEnv('NODE_ENV', 'production');
        debug();
        renderWithMistakes();
        expect(messages()).toEqual(both);

        warn.mockClear();
        vi.stubEnv('NODE_ENV', 'development');
        debug(false);
        expect(renderWithMistakes()).toContain('"faq"');
        expect(messages()).toEqual([]);
    });
});
