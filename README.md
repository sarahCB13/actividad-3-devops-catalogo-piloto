# Actividad 3 · CI/CD del catálogo piloto

**Unidad 3.** [Laboratorio CI/CD y postmortem del catálogo piloto](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/tree/unidad-3).

[![CI del catálogo](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/workflows/ci.yml)

Laboratorio técnico de Fundamentos DevOps · Universidad de La Sabana

Jean Luis Guerra Hernández y Sarah Cano Balanta

El piloto representa el servicio de catálogo de una tienda de tecnología y hogar. Muestra cuatro productos en pesos colombianos y permite filtrarlos por Tecnología, Hogar o Ropa. La interfaz, la API y el endpoint de salud funcionan en un único servicio HTTP y con datos de ejemplo.

## 1. Ejecutar el piloto

Requisito: Node.js 24 con npm.

```sh
npm ci
npm run build
npm test
npm run validate
npm start
```

Abre [el catálogo local](http://localhost:3000). La API está en `GET /api/products`, acepta `?category=tecnologia`, `?category=hogar` y `?category=ropa`, y devuelve HTTP 400 para una categoría inválida. `GET /health` devuelve `{"status":"ok"}`. El puerto se puede configurar con la variable `PORT`.

## 2. Ver el CI en GitHub Actions

En el repositorio abre **Actions → CI del catálogo** y selecciona una ejecución. Un `push` o `pull_request` dispara el workflow. El job descarga el código, instala las dependencias del lockfile, compila TypeScript, ejecuta pruebas unitarias y HTTP, y valida tipos y sintaxis. El informe JUnit aparece como artefacto si las pruebas alcanzan a generarlo. Una ejecución exitosa también conserva `catalogo-compilado`.

## 3. Revisar la entrega continua en Jenkins

El [Jenkinsfile](Jenkinsfile) declara las etapas de checkout, construcción de imagen y publicación opcional en GHCR. El parámetro `PUBLICAR` viene desactivado. La publicación exige que el checkout coincida con el SHA previamente verificado en Actions. El resultado que se entregaría al flujo GitOps es la referencia de la imagen por digest.

Consulta la [documentación técnica](docs/laboratorio.md) para ver las decisiones de arquitectura, el procedimiento de Jenkins y la evidencia de evaluación.
