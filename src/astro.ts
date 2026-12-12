import { createCollector, type Collector } from './core/collector';

declare global {
    namespace App {
        interface Locals {
            /** Collects the hydration data of the page, pass it to `ssr()`. */
            vanillaPrimitives: Collector;
        }
    }
}

/**
 * Astro middleware: puts a collector on `Astro.locals.vanillaPrimitives`, renders the page and
 * writes the hydration data block before `</head>`. Astro runs it for prerendered pages too. It
 * reads the whole page before it answers, so a page rendered on demand no longer streams.
 *
 * @example
 * ```ts
 * // src/middleware.ts
 * export { onRequest } from 'vanilla-primitives/astro';
 * ```
 */
export async function onRequest(
    context: { locals: object },
    next: () => Promise<Response>
): Promise<Response> {
    const collector = createCollector();
    (context.locals as App.Locals).vanillaPrimitives = collector;
    const response = await next();
    if (!response.headers.get('content-type')?.includes('text/html')) return response;

    // the body renders while it is read, so the collector is complete only afterwards
    const html = await response.text();
    const script = collector.toScript();
    const at = html.indexOf('</head>');
    const body = !script
        ? html
        : at === -1
          ? html + script
          : html.slice(0, at) + script + html.slice(at);

    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
