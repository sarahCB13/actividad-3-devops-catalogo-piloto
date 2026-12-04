import { createServer, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { listProducts } from './catalog.js';
import { createHttpMetrics } from './metrics.js';

const webFiles = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/catalog.js', { file: 'catalog.js', type: 'text/javascript; charset=utf-8' }]
]);

function sendJson(response: ServerResponse, status: number, data: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

export function createCatalogServer() {
  const metrics = createHttpMetrics();

  return createServer(async (request, response) => {
    const path = request.url?.split('?')[0];
    if (path !== '/metrics' && path !== '/health') {
      response.once('finish', metrics.recordRequest);
    }

    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET');
      return sendJson(response, 405, { error: 'Método no permitido' });
    }

    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      if (url.pathname === '/metrics') {
        response.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
        response.end(metrics.render());
        return;
      }
      if (url.pathname === '/health') {
        return sendJson(response, 200, { status: 'ok' });
      }
      if (url.pathname === '/api/products') {
        return sendJson(response, 200, listProducts(url.searchParams.get('category')));
      }

      const asset = webFiles.get(url.pathname);
      if (!asset) {
        return sendJson(response, 404, { error: 'Ruta no encontrada' });
      }

      const body = await readFile(new URL('./web/' + asset.file, import.meta.url));
      response.writeHead(200, { 'Content-Type': asset.type });
      response.end(body);
    } catch (error) {
      if (error instanceof RangeError || (error instanceof TypeError && 'code' in error && error.code === 'ERR_INVALID_URL')) {
        return sendJson(response, 400, { error: 'Solicitud inválida' });
      }
      console.error(error);
      sendJson(response, 500, { error: 'Error interno' });
    }
  });
}
