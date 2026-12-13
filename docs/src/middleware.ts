import { defineMiddleware } from 'astro:middleware';
import avatar from 'vanilla-primitives/paint/avatar?raw';
import datePicker from 'vanilla-primitives/paint/datePicker?raw';
import marquee from 'vanilla-primitives/paint/marquee?raw';
import radioGroup from 'vanilla-primitives/paint/radioGroup?raw';
import runtime from 'vanilla-primitives/paint/runtime?raw';
import slider from 'vanilla-primitives/paint/slider?raw';
import tabs from 'vanilla-primitives/paint/tabs?raw';
import { createCollector } from 'vanilla-primitives/ssr';

// what only the browser knows, for the components rendered with state: where an indicator sits,
// whether an image loaded, how wide a slider's thumb is, how many copies fill a marquee, the days
// of an inline calendar
const browserSteps: Record<string, string> = {
    avatar,
    datePicker,
    marquee,
    radioGroup,
    slider,
    tabs,
};

// One collector per page, its block into the head once the page rendered, with the paint
// snippets the page needs after it. The portals go before </body>.
export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.vanillaPrimitives = collector;
    context.locals.portals = [];
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    const snippets = Object.keys(collector.data.components)
        .filter(name => name in browserSteps)
        .map(name => browserSteps[name]);
    const paint = snippets.length
        ? [runtime, ...snippets].map(code => `<script>${code}</script>`).join('')
        : '';

    const html = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    const page = html
        .replace('</head>', `${collector.toScript()}${paint}</head>`)
        .replace('</body>', `${context.locals.portals.join('')}</body>`);
    return new Response(page, {
        status: response.status,
        headers,
    });
});
