import assert from 'node:assert/strict';
import test from 'node:test';
import { listProducts } from '../dist/catalog.js';

test('el catálogo tiene cinco productos con IDs únicos y precios enteros positivos en COP', () => {
  const products = listProducts(null);
  assert.equal(products.length, 5);
  assert.equal(new Set(products.map(product => product.id)).size, products.length);
  for (const { id, priceCop } of products) {
    assert.ok(Number.isInteger(priceCop) && priceCop > 0, `${id}: el precio debe ser un entero positivo en COP (actual: ${priceCop})`);
  }
});

test('cada categoría devuelve únicamente los productos correspondientes', () => {
  assert.deepEqual(listProducts('hogar').map(product => product.id), ['hog-01']);
  assert.deepEqual(listProducts('tecnologia').map(product => product.id), ['tec-01', 'tec-02']);
  assert.deepEqual(listProducts('ropa').map(product => product.id), ['rop-01', 'rop-02']);
});

test('rechaza categorías desconocidas', () => {
  assert.throws(() => listProducts('otra'), RangeError);
});
