import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import YAML from 'yaml';
import routes from '../src/routes/index.js';
import { config } from '../src/config.js';

// NFR-10: setiap endpoint di router terdokumentasi di docs/openapi.yaml
describe('OpenAPI', () => {
  it('semua route Express ada di openapi.yaml dengan method yang sama', () => {
    const spec = YAML.parse(fs.readFileSync(config.openapiPath, 'utf8'));
    const missing = [];
    for (const layer of routes.stack) {
      if (!layer.route) continue;
      const path = layer.route.path.replace(/:([a-z_]+)/g, '{$1}');
      for (const m of Object.keys(layer.route.methods)) {
        if (m === '_all') continue;
        if (!spec.paths[path]?.[m]) missing.push(`${m.toUpperCase()} ${path}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
