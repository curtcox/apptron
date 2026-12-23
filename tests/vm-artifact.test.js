import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The VM's site ships only the kit modules it uses. One left out stops its service worker, and the VM never boots.
test('the VM artifact ships every kit module its own modules import', () => {
  const source = readFileSync('scripts/package-site.mjs', 'utf8');
  const [, list, kit] = source.match(/for\(const file of (\['LICENSE'[^\]]*\])\)\{const to=output\+'\/(vendor\/fragment-kit-v[\d.]+)\/'/);
  const shipped = JSON.parse(list.replaceAll("'", '"')).filter(file => file.endsWith('.js'));
  assert.ok(shipped.length > 2);
  for (const file of shipped) {
    for (const [, specifier] of readFileSync(`${kit}/${file}`, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from\s*'(\.[^']+)'/gm)) {
      const needed = new URL(specifier, `file:///${file}`).pathname.slice(1);
      assert.ok(shipped.includes(needed), `${file} imports ${needed}`);
    }
  }
});
