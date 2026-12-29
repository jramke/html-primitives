declare namespace App {
    interface Locals {
        collector: import('html-primitives/ssr').Collector;
        /** The HTML of every `<Portal>`, written before `</body>` once the page rendered. */
        portals: string[];
        /** The page renders for its Markdown version, see `src/data/markdown.ts`. */
        markdown?: boolean;
    }
}
