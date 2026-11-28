import assert from 'node:assert/strict';
import test from 'node:test';
import { listProducts } from '../dist/catalog.js';

test('el catálogo tiene cuatro productos con IDs únicos y precios enteros positivos en COP', () => {
  const products = listProducts(null);
  assert.equal(products.length, 4);
  assert.equal(new Set(products.map(product => product.id)).size, products.length);
  assert.ok(products.every(product => Number.isInteger(product.priceCop) && product.priceCop > 0));
});

test('cada categoría devuelve únicamente los productos correspondientes', () => {
  assert.deepEqual(listProducts('hogar').map(product => product.id), ['hog-01']);
  assert.deepEqual(listProducts('tecnologia').map(product => product.id), ['tec-01', 'tec-02']);
  assert.deepEqual(listProducts('ropa').map(product => product.id), ['rop-01']);
});

test('rechaza categorías desconocidas', () => {
  assert.throws(() => listProducts('otra'), RangeError);
});
