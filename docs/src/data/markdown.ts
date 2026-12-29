// The Markdown version of a page, from its rendered HTML. The components of the docs know about it by
// `Astro.locals.markdown` and leave out what only works in a browser.
import TurndownService from 'turndown';

/** The Markdown URL of a page: `/why#top` is `/why.md#top`. Any other URL stays as it is. */
export function markdownUrl(url: string): string {
    const [, path, suffix] = url.match(/^(\/(?!\/)[^#?]*)(.*)$/) ?? [];
    if (!path || /\.\w+$/.test(path)) return url;
    return `${path === '/' ? '/index' : path.replace(/\/$/, '')}.md${suffix}`;
}

// longer than any run of backticks inside
const fenceOf = (code: string, min: number) =>
    '`'.repeat(Math.max(min, ...[...code.matchAll(/`+/g)].map(([run]) => run.length + 1)));

const turndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-' });
// the text of the docs is written as Markdown already, such as the `code` in the descriptions of Zag
turndown.escape = text => text;
turndown.remove(['script', 'style', 'button']);
turndown.addRule('codeBlock', {
    filter: 'pre',
    replacement: (_, node) => {
        const code = (node.textContent ?? '').trimEnd();
        const fence = fenceOf(code, 3);
        const lang = (node as HTMLElement).getAttribute('data-language') ?? '';
        return `\n\n${fence}${lang}\n${code}\n${fence}\n\n`;
    },
});
turndown.addRule('key', { filter: 'kbd', replacement: content => `\`${content}\` ` });
turndown.addRule('link', {
    filter: node => node.nodeName === 'A' && node.hasAttribute('href'),
    replacement: (content, node) =>
        `[${content}](${markdownUrl((node as HTMLElement).getAttribute('href')!)})`,
});
turndown.addRule('cell', {
    filter: ['th', 'td'],
    replacement: content =>
        ` ${content
            .trim()
            .replace(/\s*\n\s*/g, ' ')
            .replaceAll('|', '\\|')} |`,
});
turndown.addRule('row', {
    filter: 'tr',
    replacement: (content, node) => {
        const isHead = node.parentNode?.nodeName === 'THEAD';
        return `|${content}\n${isHead ? `|${' --- |'.repeat(node.childNodes.length)}\n` : ''}`;
    },
});
turndown.addRule('tableSection', { filter: ['thead', 'tbody'], replacement: content => content });
turndown.addRule('table', { filter: 'table', replacement: content => `\n\n${content}\n\n` });

/** The `<article>` of a page as Markdown. */
export function toMarkdown(html: string): string {
    const article = html.slice(html.indexOf('<article'), html.lastIndexOf('</article>'));
    if (!article) throw new Error('The page has no <article>.');
    return `${turndown.turndown(article).trim()}\n`;
}
