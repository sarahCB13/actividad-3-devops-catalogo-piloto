# Actividad 1 · Unidad 3 de Fundamentos DevOps

Jean Luis Guerra Hernández y Sarah Cano Balanta · Universidad de La Sabana

El laboratorio continúa el catálogo de tecnología, hogar y ropa de la Unidad 2. GitHub Actions compila y prueba la aplicación y ejecuta un análisis de SonarQube con auditoría npm. Jenkins construye una imagen del commit aprobado, la carga en un clúster local de Kubernetes y verifica el servicio. Prometheus y Grafana muestran las métricas del despliegue.

## Ejecutar el catálogo

Con Node.js 24:

    npm ci
    npm run build
    npm test
    npm run validate
    npm start

La aplicación local escucha en el puerto 3000. Los endpoints son /health, /api/products y /metrics.

## Reproducir el laboratorio

La configuración y el procedimiento se detallan en [la guía técnica](docs/unidad-3.md). Las ejecuciones se consultan en [GitHub Actions](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions).

La entrega de la Unidad 2 se conserva en [la rama main](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/tree/main).
