const category = document.querySelector('#category');
const products = document.querySelector('#products');
const status = document.querySelector('#status');
const price = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
let activeRequest;

async function refresh() {
  activeRequest?.abort();
  const controller = new AbortController();
  activeRequest = controller;
  status.textContent = 'Cargando productos…';
  products.replaceChildren();

  const query = category.value ? '?' + new URLSearchParams({ category: category.value }) : '';
  try {
    const response = await fetch('/api/products' + query, { signal: controller.signal });
    if (!response.ok) throw new Error('No se pudo consultar el catálogo.');
    const items = await response.json();
    if (controller.signal.aborted) return;

    for (const item of items) {
      const entry = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = item.name;
      entry.append(name, price.format(item.priceCop));
      products.append(entry);
    }
    status.textContent = items.length === 1 ? '1 producto' : items.length + ' productos';
  } catch {
    if (!controller.signal.aborted) status.textContent = 'No se pudo cargar el catálogo.';
  }
}

category.addEventListener('change', refresh);
refresh();
