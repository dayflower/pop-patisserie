import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Not needed for playing. */
const NOT_CACHED = ['licenses.txt', 'sw.js'];

/** Adds the service worker to the build, with the list of files to keep for playing offline. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    // Runs after everything is on disk, including the files of public/.
    writeBundle({ dir }) {
      const files = readdirSync(dir!, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name).slice(join(dir!, '/').length).replaceAll('\\', '/'))
        .filter((f) => !NOT_CACHED.includes(f))
        .sort();
      const source = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(source);
      for (const f of files) hash.update(`\0${f}\0`).update(readFileSync(join(dir!, f)));
      writeFileSync(join(dir!, 'sw.js'), source
        .replace('__VERSION__', () => hash.digest('hex').slice(0, 12))
        .replace('__FILES__', () => JSON.stringify(files.map((f) => (f === 'index.html' ? './' : f)))));
    },
  };
}

export default defineConfig({
  // Relative, so that the build also works below a path, as on GitHub Pages.
  base: './',
  plugins: [serviceWorker()],
});
