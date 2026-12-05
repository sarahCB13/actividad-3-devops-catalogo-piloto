# Unidad 3 · Actividad 1 · Laboratorio técnico

**Jean Luis Guerra Hernández y Sarah Cano Balanta**

Fundamentos DevOps · Universidad de La Sabana

El laboratorio usa el catálogo piloto de tecnología, hogar y ropa de la Unidad 2. El código, los pipelines y las evidencias están en la [rama unidad-3 del repositorio público](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/tree/unidad-3).

## Flujo de integración y entrega continua

1. GitHub Actions se activa con cambios en GitHub. Instala las dependencias del archivo de bloqueo, compila el catálogo, ejecuta pruebas unitarias y HTTP y valida tipos y sintaxis. El job conserva los resultados en formato JUnit.
2. Un job independiente analiza el código con SonarQube Community Build y audita las dependencias con npm. Se guardan los hallazgos y la puerta de calidad. Una falla de CI o de seguridad impide iniciar el despliegue.
3. Los cambios aprobados en `unidad-3` pasan a Jenkins. Se verifica el SHA exacto, se construye la imagen Docker con ese identificador y se carga en el clúster kind. Jenkins aplica los manifiestos de Kubernetes, confirma el rollout, espera hasta 30 segundos a que un EndpointSlice del Service tenga al menos un endpoint listo y comprueba el endpoint `/health` y el filtro de ropa a través del servicio interno.
4. Prometheus recolecta métricas del catálogo y de Kubernetes. Grafana carga el origen de datos, el dashboard y la regla de disponibilidad a partir de los archivos versionados.

| Herramienta | Uso y justificación |
| --- | --- |
| [GitHub Actions](../.github/workflows/ci.yml) | Registra las verificaciones junto al commit y automatiza su ejecución al recibir un cambio. |
| [Jenkins](../Jenkinsfile) y [Docker](../Dockerfile) | Jenkins se ejecuta en un contenedor dentro del runner de GitHub Actions, lo que permite reproducir el entorno. Docker identifica la imagen desplegada por su SHA. |
| [Kubernetes con kind](../deploy/catalog) | Crea un clúster reproducible. El Deployment declara recursos y sondas, y el Service mantiene el acceso dentro del clúster. |
| [SonarQube](../sonar-project.properties) y npm audit | Cubren el análisis estático y los avisos de dependencias. Se usa npm audit en lugar de Snyk porque el proyecto solo usa dependencias npm y la auditoría no requiere un token externo. |
| [Prometheus y Grafana](../deploy/monitoring) | Separan la recolección de métricas y su visualización. El dashboard y la regla se recrean con los manifiestos. |

## Evidencia de CI y CD

La [ejecución de GitHub Actions](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47250901078) corresponde al commit `f07850b`. El [job Compilar, probar y validar](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47250901078/job/144766041948) completó siete pruebas sin fallos. El [XML JUnit](evidencias/unidad-3/ci-tests.xml) también se puede descargar en `evidencia-ci`, en la sección **Artifacts** de la ejecución.

![GitHub Actions muestra la compilación, las pruebas y la validación completadas](evidencias/unidad-3/github-actions-ci.png)

La [ejecución exitosa 47535685303](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47535685303), del commit `af88ad1`, verificó el despliegue en el [job Jenkins, Kubernetes y Grafana](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47535685303/job/145722951450). La compilación construyó la imagen del SHA aprobado y Kubernetes dejó una réplica disponible. Las capturas y registros se conservan en `evidencia-jenkins-grafana` y las capturas de la entrega también están versionadas.

![Jenkins muestra las cuatro etapas del despliegue](evidencias/unidad-3/jenkins-etapas.png)

La [consola de Jenkins](evidencias/unidad-3/jenkins-consola.txt) registra el SHA, el rollout, el EndpointSlice listo y el resultado `SUCCESS`. Salud y filtro devolvieron HTTP 200 en el primer intento.

La [ejecución de `f8db0c8`](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47251915899) falló de forma intermitente en **Verificar servicio**. Se corrigió en [`e718217`](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/commit/e7182172ecbdb8b6805a25a25479ecfc1c7bef7b) con reintentos acotados. La [propuesta de postmortem de la Actividad 2](propuesta-postmortem.md) documenta la hipótesis y la verificación posterior.

## Evidencia de seguridad

La puerta de calidad pasó. SonarQube reportó dos incidencias de calidad y accesibilidad y cero puntos sensibles de seguridad. npm audit reportó cero vulnerabilidades en las dependencias evaluadas. El [informe de seguridad](seguridad-unidad-3.md) describe cada hallazgo, su recomendación y la ubicación de los archivos originales.

La captura corresponde a un reanálisis local del commit `ea17166` con SonarQube Community Build. La vista **Overall Code** muestra la puerta **Passed** y dos incidencias abiertas de mantenibilidad. SonarQube no recibió un informe de cobertura en este análisis. El XML JUnit conserva el resultado de las pruebas de CI.

![SonarQube muestra Quality Gate Passed y dos incidencias abiertas de mantenibilidad en unidad-3](evidencias/unidad-3/sonarqube-puerta-calidad.jpg)

## Monitoreo

| Panel | Fuente e interpretación |
| --- | --- |
| CPU por pod | cAdvisor. Muestra la tasa de CPU consumida por el contenedor del catálogo. |
| Memoria por pod | cAdvisor. Muestra la memoria working set del contenedor. |
| Estado de los pods | kube-state-metrics. Muestra el nombre y la fase activa del pod. |
| Solicitudes HTTP | Contador instrumentado en el catálogo. Muestra el incremento estimado en el intervalo, sin incluir las comprobaciones de salud ni la recolección de métricas. |

La verificación generó 100 solicitudes al catálogo y comprobó que Prometheus devolviera datos para los cuatro paneles y registrara tráfico. La captura del run `47250901078` muestra 124 porque [`increase()` de Prometheus](https://prometheus.io/docs/prometheus/latest/querying/functions/#increase) extrapola el incremento entre muestras a toda la ventana de cinco minutos. Los 100 son las solicitudes generadas por el script y los 124 son una estimación del panel. El [resultado de las consultas de Prometheus](evidencias/unidad-3/metricas.json) conserva los valores de la comprobación.

![Dashboard de Grafana con CPU, memoria, estado del pod y solicitudes HTTP](evidencias/unidad-3/grafana-dashboard.png)

La regla **Catálogo sin pods listos** evalúa la disponibilidad cada 30 segundos y cambia a alerta si durante un minuto no hay pods listos. Se aprovisiona desde Kubernetes y su estado se consulta en Grafana. Los servicios se publican como `ClusterIP` y los túneles de verificación escuchan exclusivamente en `127.0.0.1`.

La regla se comprobó en Docker Desktop. Se redujo el catálogo local a cero réplicas, se verificó el estado **Alerting** y, al restaurar una réplica, se confirmó el regreso a **Normal**. El [registro de la prueba](evidencias/unidad-3/prueba-alerta-local.json) conserva los estados y las horas en UTC.

En la repetición del 5 de diciembre de 2026, el historial registró **Alerting** a las 10:47:30 y el retorno a **Normal** a las 10:48:00, hora de Bogotá, tras restaurar una réplica.

![Historial de Grafana de la regla Catálogo sin pods listos con Alerting a las 10:47:30 y Normal a las 10:48:00](evidencias/unidad-3/grafana-alerting.jpg)

## Reproducción local

1. En Linux x64 o WSL, tener Docker Desktop o un motor Docker activo, kind 0.31, kubectl 1.35, Node.js 24, OpenSSL, jq, Python y Chrome. Ejecutar `npm ci`, `npm run build`, `npm test` y `npm run validate`.
2. Ejecutar `bash lab/security.sh`. El script levanta SonarQube en el puerto local 19000 y guarda los resultados en `reports/seguridad`. El host del motor Docker debe satisfacer el requisito de Elasticsearch relativo a `vm.max_map_count`. El workflow de GitHub configura ese valor en el runner.
3. Instalar Playwright con `python -m pip install playwright==1.58.0`. Definir `LAB_REPO_URL` como la URL Git del repositorio y `LAB_REPO_REF` y `LAB_SHA` como el SHA validado. En un repositorio privado, definir además `LAB_REPO_TOKEN` de solo lectura fuera del repositorio.
4. Ejecutar `bash lab/cd.sh`. Requiere tener disponible el nombre de clúster `unidad3`. Las capturas y registros quedan en `reports/despliegue`. El runner de GitHub elimina su entorno temporal al finalizar.
5. Para ver el dashboard en un clúster activo, ejecutar estos comandos y abrir [Grafana en el equipo local](http://127.0.0.1:13001/d/catalogo-u3).

    ```sh
    kubectl -n unidad3 get pods
    kubectl -n unidad3 port-forward --address 127.0.0.1 service/grafana 13001:3000
    ```

## Reflexión sobre eficiencia operativa

En la ejecución del laboratorio, las pruebas cubrieron el filtro y la respuesta HTTP antes del empaquetado. Esa separación evita iniciar el clúster si falla una verificación temprana. Después del despliegue, el chequeo desde el servicio confirma que Kubernetes puede entregar las solicitudes a una réplica lista, que es una comprobación distinta de compilar o probar el código.

Guardar el SHA junto con la imagen, el XML de pruebas y el análisis permite rastrear qué se desplegó y dónde ocurrió un fallo. Ante un aumento de solicitudes, la lectura conjunta de CPU, memoria y estado de los pods ayuda a decidir si conviene revisar saturación o disponibilidad. La prueba usa un catálogo pequeño y un clúster efímero. En este alcance, la alerta detecta pérdida de disponibilidad y los resultados se conservan en GitHub al finalizar la ejecución. Un entorno persistente requeriría retener métricas y configurar un canal de notificación.
