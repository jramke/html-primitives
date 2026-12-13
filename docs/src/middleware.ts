import { defineMiddleware } from 'astro:middleware';
import fragments from 'vanilla-primitives/paint/fragments.json';
import { createCollector } from 'vanilla-primitives/ssr';

// One collector per page, its block into the head once the page rendered, with the paint script
// of the page after it. The portals go before </body>.
export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.vanillaPrimitives = collector;
    context.locals.portals = [];
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    // what the browser measures for the components rendered with state, the paint step for the rest
    const code = collector.paintScript(fragments);
    const paint = code ? `<script>${code}</script>` : '';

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
