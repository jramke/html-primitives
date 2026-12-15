import { defineMiddleware } from 'astro:middleware';
import measure from 'html-primitives/measure.iife.js?raw';
import { createCollector } from 'html-primitives/ssr';

// One collector per page, its block into the head once the page rendered. After it, the script that
// places the tab indicators and builds the calendar before the page shows. The portals go before </body>.
export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.collector = collector;
    context.locals.portals = [];
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    const html = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    const page = html
        .replace('</head>', () => `${collector.toScript()}<script>${measure}</script></head>`)
        .replace('</body>', () => `${context.locals.portals.join('')}</body>`);
    return new Response(page, {
        status: response.status,
        headers,
    });
});
