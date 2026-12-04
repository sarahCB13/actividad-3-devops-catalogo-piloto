# Unidad 3 · Actividad 1

**Sarah Cano Balanta**

Fundamentos DevOps · Universidad de La Sabana

## Flujo CI/CD

1. GitHub Actions descarga la revisión, instala versiones del archivo de bloqueo, compila el catálogo, ejecuta pruebas unitarias y HTTP y comprueba tipos y sintaxis. El job conserva el XML JUnit.
2. Un job independiente analiza el código TypeScript y JavaScript con SonarQube Community Build y consulta el riesgo de dependencias con npm audit. Se archivan el estado de la puerta de calidad, los hallazgos del analizador y el informe de dependencias. El análisis se realiza en una instancia local al runner.
3. En la rama unidad-3 se inicia la entrega cuando CI y seguridad aprueban la misma revisión. El job de Jenkins obtiene de GitHub el Jenkinsfile y el código de ese SHA, construye la imagen y la etiqueta con el SHA. Kind carga la imagen en el clúster de laboratorio. Jenkins aplica los manifiestos y verifica el rollout, /health y el filtro de ropa a través del servicio Kubernetes.
4. Prometheus recoge métricas del kubelet, del estado de Kubernetes y del catálogo. Grafana carga el origen de datos, el dashboard y una alerta de disponibilidad desde archivos que se guardan en el repositorio.

| Componente | Propósito |
| --- | --- |
| [GitHub Actions](../.github/workflows/ci.yml) | Disparos automáticos por cambios y resultados asociados a la revisión de GitHub. |
| [Jenkins](../Jenkinsfile) y [Docker](../Dockerfile) | Separan el empaquetado y el despliegue del flujo de CI. El SHA identifica la imagen exacta. |
| [Kubernetes con kind](../deploy/catalog) | Entorno local reproducible. El Deployment define límites y sondas, y el Service ofrece acceso interno. |
| [SonarQube](../sonar-project.properties) y npm audit | Revisan problemas del código y alertas de dependencias. La rúbrica admite SonarQube y/o Snyk. |
| [Prometheus y Grafana](../deploy/monitoring) | Separan la medición operativa de su visualización y conservan los paneles y la alerta como archivos versionados. |

## Dashboard

| Panel | Fuente e interpretación |
| --- | --- |
| CPU por pod | cAdvisor. Tasa de consumo medida en núcleos durante el último minuto. |
| Memoria por pod | cAdvisor. Memoria working set del contenedor del catálogo. |
| Estado de los pods | kube-state-metrics. Presenta el nombre y la fase activa del pod. |
| Solicitudes HTTP | Incremento estimado del contador del catálogo en el intervalo seleccionado. Excluye /health y /metrics. |

La alerta **Catálogo sin pods listos** evalúa el valor de disponibilidad cada 30 segundos. Se activa cuando ningún pod está listo durante un minuto. Se consulta en Grafana; el laboratorio carece de un canal externo de notificación. Los servicios de Grafana y Prometheus son de tipo ClusterIP. Las capturas se toman por port-forward en 127.0.0.1. El clúster temporal del runner se descarta al terminar la ejecución.

## Reproducción local

En Linux x64 o WSL con un motor Docker activo, kind 0.31, kubectl 1.35, Node.js 24, OpenSSL, jq, Python y Chrome:

1. Ejecutar npm ci, npm run build, npm test y npm run validate.
2. Ejecutar bash lab/security.sh. El script levanta SonarQube en 127.0.0.1:19000 con una credencial temporal y guarda los resultados en reports/seguridad.
3. Instalar Playwright con python -m pip install playwright==1.58.0. Definir LAB_REPO_URL, LAB_REPO_REF y LAB_SHA con la URL y el SHA aprobado. Un repositorio privado requiere LAB_REPO_TOKEN con permiso de lectura. Las variables se establecen fuera del repositorio.
4. Ejecutar bash lab/cd.sh. Los archivos de evidencia se guardan en reports/despliegue. Mientras el clúster sigue activo, abrir Grafana con un túnel local.

    kubectl -n unidad3 port-forward --address 127.0.0.1 service/grafana 13001:3000

URL del dashboard local: http://127.0.0.1:13001/d/catalogo-u3

## Evidencia y reflexión

GitHub Actions conserva artefactos separados para pruebas, seguridad y despliegue. El documento de entrega enlaza las ejecuciones verificadas y reúne las capturas.

Los controles tempranos reducen el diagnóstico manual y evitan desplegar revisiones que no superan CI o seguridad. El etiquetado por SHA permite relacionar cada commit con la imagen y el despliegue. Las sondas detectan problemas de disponibilidad durante el rollout y el dashboard relaciona el estado de los pods con el tráfico y los recursos. El clúster efímero simplifica la reproducción, por lo que las evidencias se archivan antes de que termine el job.
