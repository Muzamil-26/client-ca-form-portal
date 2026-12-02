const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { Store } = require('../src/store');
const { seed } = require('../src/seed');

test('serves built frontend from staticDir with SPA fallback, API still works', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ca-static-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Client-CA Form Portal</title>');
  const store = new Store(':memory:');
  seed(store);
  const app = createApp(store, { staticDir: dir });
  const server = app.listen(0);
  await new Promise(r => server.on('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const home = await fetch(base + '/');
    assert.strictEqual(home.status, 200);
    assert.match(await home.text(), /Client-CA Form Portal/);
    const spa = await fetch(base + '/some/client/route');
    assert.strictEqual(spa.status, 200);
    const health = await fetch(base + '/api/health');
    assert.strictEqual(health.status, 200);
    const apiMiss = await fetch(base + '/api/nope');
    assert.strictEqual(apiMiss.status, 404);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
