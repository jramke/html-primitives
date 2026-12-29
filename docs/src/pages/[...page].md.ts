// Every page as Markdown, at its URL with `.md`: the page itself, rendered with `locals.markdown`.
import type { APIRoute } from 'astro';
import { components } from '../data/components';
import { toMarkdown } from '../data/markdown';

export function getStaticPaths() {
    const guides = Object.keys(import.meta.glob('../content/**/*.mdx')).map(file =>
        file.replace('../content/', '').replace(/\.mdx$/, '')
    );
    const pages = [
        'index',
        'components',
        ...guides,
        ...components.map(({ slug }) => `components/${slug}`),
    ];
    return pages.map(page => ({ params: { page } }));
}

export const GET: APIRoute = async ({ params, locals, rewrite }) => {
    locals.markdown = true;
    const page = await rewrite(params.page === 'index' ? '/' : `/${params.page}`);
    if (!page.ok) return page;
    return new Response(toMarkdown(await page.text()), {
        headers: { 'content-type': 'text/markdown; charset=utf-8' },
    });
};
