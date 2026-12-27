import { htmlPrimitives } from 'html-primitives/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    // PHP reads the contract from there, see index.php: the package's components and the ones in
    // components/
    plugins: [htmlPrimitives({ contract: 'dist/contract.json', components: 'components/**/*.ts' })],
    build: {
        rolldownOptions: {
            input: 'main.ts',
            // one script and one stylesheet with a fixed name, for the layout
            output: { entryFileNames: '[name].js', assetFileNames: '[name][extname]' },
        },
    },
});
