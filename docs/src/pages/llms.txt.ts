// The index of the docs for agents, see https://llmstxt.org. It links the Markdown version of each page.
import type { APIRoute } from 'astro';
import { components } from '../data/components';
import { markdownUrl } from '../data/markdown';
import { nav } from '../data/nav';

type Page = { frontmatter: { description?: string } };

const guides = Object.entries(import.meta.glob<Page>('../content/**/*.mdx', { eager: true }));
const descriptions = new Map([
    ...guides.map(
        ([file, { frontmatter }]) =>
            [file.replace('../content', '').replace(/\.mdx$/, ''), frontmatter.description] as const
    ),
    ...components.map(({ slug, summary }) => [`/components/${slug}`, summary] as const),
]);

export const GET: APIRoute = ({ site }) => {
    // absolute as soon as the Astro config has a `site`
    const urlOf = (href: string) =>
        site ? new URL(markdownUrl(href), site).href : markdownUrl(href);
    const groups = nav.map(({ label, links }) => {
        const items = links.map(link => {
            const description = descriptions.get(link.href);
            return `- [${link.label}](${urlOf(link.href)})${description ? `: ${description}` : ''}`;
        });
        return `## ${label}\n\n${items.join('\n')}\n`;
    });
    const intro =
        '# html-primitives\n\n> A way to build UI components on plain HTML, with more than 50 accessible ones to start from. ' +
        'Any server language renders the HTML, and state machines from Zag.js run it in the browser.\n';
    return new Response([intro, ...groups].join('\n'), {
        headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
};
