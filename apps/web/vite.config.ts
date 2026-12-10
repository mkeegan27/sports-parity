import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** The headers public/_headers gives every page (its `/*` block), as name/value pairs. */
function siteHeaders(): Record<string, string> {
  const lines = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split('\n');
  const start = lines.indexOf('/*');
  const headers: Record<string, string> = {};
  for (const line of lines.slice(start + 1)) {
    const match = /^\s+([\w-]+):\s*(.+)$/.exec(line);
    if (!match) break;
    headers[match[1]!] = match[2]!;
  }
  return headers;
}

export default defineConfig({
  plugins: [react()],
  server: {
    // Exposed on the LAN so a phone on the same Wi-Fi can load the dev server.
    host: true,
  },
  // The e2e tests run against `vite preview`, so they see the same security headers as the site.
  preview: { headers: siteHeaders() },
});
