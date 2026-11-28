import { createCatalogServer } from './server.js';

const port = Number(process.env.PORT ?? '3000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT debe ser un puerto válido entre 1 y 65535.');
}

createCatalogServer().listen(port, '0.0.0.0', () => {
  console.log('Catálogo disponible en http://localhost:' + port);
});
