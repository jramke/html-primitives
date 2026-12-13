// FCP, LCP and CLS of a page of components rendered without state, in Chrome on a slow phone:
// without the paint script, with it inlined, and with it as a file. The flash of a page without
// paint shows up as layout shift (CLS) once the components mount. Run `pnpm build` first.
//
// node bench/vitals.js [runs] [groups]

import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { build } from 'rolldown';
import { composePaint, paintPlan } from '../src/paint/compose.ts';

const runs = Number(process.argv[2] ?? 7);
const groups = Number(process.argv[3] ?? 5);
const chrome =
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const require = createRequire(import.meta.url);

// the page: a heading, text, and `groups` times nine components, each with its props in the block
const text =
    'Some text around the components, as a real page has it, long enough to wrap twice in a column of this width and give the largest paint a text block.';
const components = {};
const add = (name, id, props) => ((components[name] ??= {})[id] = { props: { id, ...props } });
let body = `<h1>Benchmark</h1><p>${text}</p>`;
for (let g = 0; g < groups; g++) {
    const t = `t${g}`,
        a = `a${g}`,
        c = `c${g}`,
        cb = `cb${g}`,
        sw = `sw${g}`,
        sl = `sl${g}`,
        se = `se${g}`,
        d = `d${g}`,
        pr = `pr${g}`;
    add('tabs', t, { defaultValue: 'b' });
    body += `<div data-tabs-root="${t}"><div data-tabs-list="${t}">${['a', 'b', 'c'].map(v => `<button data-tabs-trigger="${t}" data-value="${v}">Tab ${v}</button>`).join('')}</div>`;
    body +=
        ['a', 'b', 'c']
            .map(
                v =>
                    `<div data-tabs-content="${t}" data-value="${v}"><p>${text}</p><p>${text}</p></div>`
            )
            .join('') + '</div>';
    add('accordion', a, { defaultValue: ['a'] });
    body += `<div data-accordion-root="${a}">${['a', 'b', 'c'].map(v => `<div data-accordion-item="${a}" data-value="${v}"><h3 data-accordion-item-header="${a}"><button data-accordion-item-trigger="${a}">Item ${v}</button></h3><div data-accordion-item-content="${a}"><p>${text}</p></div></div>`).join('')}</div>`;
    add('collapsible', c, {});
    body += `<div data-collapsible-root="${c}"><button data-collapsible-trigger="${c}">More</button><div data-collapsible-content="${c}"><p>${text}</p><p>${text}</p></div></div>`;
    add('checkbox', cb, { defaultChecked: true, name: 'terms' });
    body += `<label data-checkbox-root="${cb}"><span data-checkbox-control="${cb}"><span data-checkbox-indicator="${cb}">✓</span></span><span data-checkbox-label="${cb}">Accept</span><input data-checkbox-hidden-input="${cb}"></label>`;
    add('switch', sw, { defaultChecked: true });
    body += `<label data-switch-root="${sw}"><span data-switch-control="${sw}"><span data-switch-thumb="${sw}"></span></span><span data-switch-label="${sw}">Notify</span><input data-switch-hidden-input="${sw}"></label>`;
    add('slider', sl, { defaultValue: [40] });
    body += `<div data-slider-root="${sl}"><div data-slider-control="${sl}"><div data-slider-track="${sl}"><div data-slider-range="${sl}"></div></div><div data-slider-thumb="${sl}" data-index="0"><input data-slider-hidden-input="${sl}" data-index="0"></div></div></div>`;
    const items = ['Apple', 'Banana', 'Carrot', 'Date'].map(label => ({
        value: label.toLowerCase(),
        label,
    }));
    add('select', se, { collection: { items }, defaultValue: ['banana'] });
    body += `<div data-select-root="${se}"><div data-select-control="${se}"><button data-select-trigger="${se}"><span data-select-value-text="${se}">Pick</span></button></div><div data-select-positioner="${se}"><div data-select-content="${se}"><div data-select-list="${se}">${items.map(item => `<div data-select-item="${se}" data-value="${item.value}"><span data-select-item-text="${se}">${item.label}</span></div>`).join('')}</div></div></div><select data-select-hidden-select="${se}"></select></div>`;
    add('dialog', d, {});
    body += `<button data-dialog-trigger="${d}">Open</button><div data-dialog-backdrop="${d}"></div><div data-dialog-positioner="${d}"><div data-dialog-content="${d}"><h2 data-dialog-title="${d}">Dialog</h2><p>${text}</p></div></div>`;
    add('progress', pr, { defaultValue: 60 });
    body += `<div data-progress-root="${pr}"><div data-progress-track="${pr}"><div data-progress-range="${pr}"></div></div></div>`;
}
const data = { components };
const count = Object.values(components).reduce(
    (sum, instances) => sum + Object.keys(instances).length,
    0
);
const fragments = JSON.parse(readFileSync(require.resolve('../dist/paint/fragments.json'), 'utf8'));
const paint = composePaint(fragments, paintPlan(data));

const { output } = await build({
    input: 'bench/app.ts',
    platform: 'browser',
    logLevel: 'warn',
    write: false,
    output: { format: 'esm', minify: true },
});
const app = output[0].code;

const style = `<style>body{font:16px/1.5 system-ui;max-width:40rem;margin:2rem auto}[data-slider-control]{position:relative;height:1rem}[data-slider-track]{height:4px;background:#ddd}[data-progress-track]{height:4px;background:#ddd}[data-progress-range]{height:4px;background:#36f}</style>`;
const page = variant =>
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">${style}` +
    `<script type="application/json" data-vanilla-primitives>${JSON.stringify(data)}</script>` +
    (variant === 'inline'
        ? `<script>${paint}</script>`
        : variant === 'file'
          ? '<script src="/paint.js"></script>'
          : '') +
    `<script type="module" src="/app.js"></script></head><body>${body}</body></html>`;

const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    const [type, content] =
        path === '/app.js'
            ? ['text/javascript', app]
            : path === '/paint.js'
              ? ['text/javascript', paint]
              : ['text/html', page(path.slice(1))];
    res.writeHead(200, {
        'content-type': type,
        'content-encoding': 'gzip',
        'cache-control': 'no-store',
    });
    res.end(gzipSync(content));
}).listen(0);
const origin = `http://localhost:${server.address().port}`;

const vitals = readFileSync('node_modules/web-vitals/dist/web-vitals.iife.js', 'utf8');
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const variants = ['none', 'inline', 'file'];
const results = Object.fromEntries(variants.map(v => [v, []]));
for (let run = 0; run < runs; run++) {
    for (const variant of variants) {
        const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
        const tab = await context.newPage();
        const cdp = await context.newCDPSession(tab);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', {
            offline: false,
            latency: 150,
            downloadThroughput: (1.6 * 1024 * 1024) / 8,
            uploadThroughput: (750 * 1024) / 8,
        });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await tab.addInitScript({
            content: `window.__v={};${vitals};for(const [k,f] of [['fcp','onFCP'],['lcp','onLCP'],['cls','onCLS']])webVitals[f](m=>window.__v[k]=m.value,{reportAllChanges:true});`,
        });
        await tab.goto(`${origin}/${variant}`, { waitUntil: 'load' });
        await tab.waitForFunction(
            n =>
                Object.values(globalThis[Symbol.for('vanilla-primitives')]?.instances ?? {}).reduce(
                    (s, i) => s + Object.keys(i).length,
                    0
                ) >= n,
            count,
            { timeout: 60_000 }
        );
        const mounted = await tab.evaluate(() => performance.now());
        await tab.waitForTimeout(500);
        results[variant].push({ ...(await tab.evaluate(() => window.__v)), mounted });
        await context.close();
    }
}
await browser.close();
server.close();

const median = list => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];
const html = gzipSync(page('inline')).length - gzipSync(page('none')).length;
console.log(
    `${count} components, ${runs} runs, slow phone (4x CPU, 150 ms RTT, 1.6 Mbit/s); paint script ${paint.length} B, +${html} B gzipped in the HTML`
);
console.log('variant   FCP ms   LCP ms   CLS     mounted ms');
for (const variant of variants) {
    const rows = results[variant];
    const m = key => median(rows.map(row => row[key] ?? 0));
    console.log(
        `${variant.padEnd(8)} ${String(Math.round(m('fcp'))).padStart(6)} ${String(Math.round(m('lcp'))).padStart(8)}   ${m('cls').toFixed(3)}  ${String(Math.round(m('mounted'))).padStart(8)}`
    );
}
