const products = [
  { id: 'tec-01', name: 'Audífonos inalámbricos', category: 'tecnologia', priceCop: 149900 },
  { id: 'hog-01', name: 'Lámpara de escritorio', category: 'hogar', priceCop: 89900 },
  { id: 'tec-02', name: 'Teclado compacto', category: 'tecnologia', priceCop: 119900 }
] as const;

export function listProducts(category: string | null) {
  if (category !== null && category !== 'tecnologia' && category !== 'hogar') {
    throw new RangeError('Categoría inválida. Usa tecnologia u hogar.');
  }

  return products.filter(product => category === null || product.category === category);
}
