import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createCatalogServer } from '../dist/server.js';

let server;
let baseUrl;

before(async () => {
  server = createCatalogServer();
  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('la página y su JavaScript salen del paquete compilado', async () => {
  const page = await fetch(baseUrl);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  const html = await page.text();
  assert.match(html, /Catálogo de tecnología, hogar y ropa/);
  assert.match(html, /<option value="ropa">Ropa<\/option>/);
  const script = await fetch(baseUrl + '/catalog.js');
  assert.equal(script.status, 200);
  assert.match(await script.text(), /\/api\/products/);
});

test('la API devuelve el catálogo y filtra por categoría', async () => {
  const catalog = await fetch(baseUrl + '/api/products');
  assert.equal(catalog.status, 200);
  assert.equal((await catalog.json()).length, 4);
  for (const [category, expectedIds] of [['hogar', ['hog-01']], ['ropa', ['rop-01']]]) {
    const filtered = await fetch(baseUrl + '/api/products?category=' + category);
    assert.equal(filtered.status, 200);
    assert.deepEqual((await filtered.json()).map(product => product.id), expectedIds);
  }
});

test('la ruta de salud responde y las solicitudes inválidas tienen el estado esperado', async () => {
  const health = await fetch(baseUrl + '/health');
  assert.equal(health.status, 200);
  assert.match(health.headers.get('content-type'), /^application\/json/);
  assert.deepEqual(await health.json(), { status: 'ok' });

  for (const [path, method, expected] of [
    ['/api/products?category=otra', 'GET', 400],
    ['/inexistente', 'GET', 404],
    ['/api/products', 'POST', 405]
  ]) {
    const response = await fetch(baseUrl + path, { method });
    assert.equal(response.status, expected);
    assert.equal(typeof (await response.json()).error, 'string');
    if (expected === 405) assert.equal(response.headers.get('allow'), 'GET');
  }
});

test('Prometheus cuenta solicitudes del catálogo y excluye las sondas', async () => {
  async function readCount() {
    const response = await fetch(baseUrl + '/metrics');
    assert.equal(response.status, 200);
    const payload = await response.text();
    return Number(payload.match(/^catalogo_http_requests_total (\d+)$/m)?.[1]);
  }

  const previous = await readCount();
  await fetch(baseUrl + '/health');
  const query = await fetch(baseUrl + '/api/products');
  assert.equal(query.status, 200);
  assert.equal(await readCount(), previous + 1);
});
