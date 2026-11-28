const products = [
  { id: 'tec-01', name: 'Audífonos inalámbricos', category: 'tecnologia', priceCop: 149900 },
  { id: 'hog-01', name: 'Lámpara de escritorio', category: 'hogar', priceCop: 89900 },
  { id: 'tec-02', name: 'Teclado compacto', category: 'tecnologia', priceCop: 119900 },
  { id: 'rop-01', name: 'Camiseta de algodón', category: 'ropa', priceCop: 49900 },
  { id: 'rop-02', name: 'Buzo de algodón', category: 'ropa', priceCop: 89900 }
] as const;

const categories = new Set(['tecnologia', 'hogar', 'ropa']);

export function listProducts(category: string | null) {
  if (category !== null && !categories.has(category)) {
    throw new RangeError('Categoría inválida. Usa tecnologia, hogar o ropa.');
  }

  return products.filter(product => category === null || product.category === category);
}
