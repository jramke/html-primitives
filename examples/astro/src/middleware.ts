import { defineMiddleware } from 'astro:middleware';
import { createCollector } from 'vanilla-primitives/ssr';

// One collector per request on `Astro.locals`. The page renders, then its hydration data goes into
// the head: only now is the collector complete, the body renders while it is read.
export const onRequest = defineMiddleware(async (context, next) => {
    const collector = createCollector();
    context.locals.vanillaPrimitives = collector;
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    const html = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(html.replace('</head>', `${collector.toScript()}</head>`), {
        status: response.status,
        headers,
    });
});
