# Propuesta de revisión del postmortem · Actividad 2

**Jean Luis Guerra Hernández y Sarah Cano Balanta**

Texto para incorporar en el PDF de entrega.

## 1. Resumen e impacto

**Severidad baja.** El fallo afectó una ejecución de entrega continua del catálogo en el clúster de laboratorio. CI y SonarQube aprobaron. Kubernetes informó que el despliegue estaba listo y Jenkins recibió `ECONNREFUSED` al verificar el Service. El impacto registrado fue un CD fallido en el laboratorio.

| Hora de Bogotá, 3 de diciembre de 2026 | Incidente original |
| --- | --- |
| 21:32:41.611 | Kubernetes confirmó el rollout de `f8db0c8`. |
| 21:32:42.155 | Jenkins detectó el primer rechazo de conexión. |
| 21:34:04 | Se registró el commit `e718217` con reintentos acotados. |
| 21:37:47.646 | El chequeo corregido confirmó salud y filtro de ropa. |

La detección ocurrió **0,544 s después del rollout**. Desde el rechazo hasta la primera comprobación satisfactoria transcurrieron **5 min 5,491 s**. Este intervalo mide la recuperación del pipeline. [Ejecución fallida](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47251915899/job/144770374727) · [Corrección](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/commit/e7182172ecbdb8b6805a25a25479ecfc1c7bef7b) · [Ejecución exitosa](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47252594731/job/144772616702)

## 2. Simulación

Se dejó temporalmente sin endpoints al Service de una copia del catálogo mediante su selector. El pod siguió listo. Sin reintentos, Jenkins terminó en `FAILURE`. Con reintentos, se restauró el selector tras el primer rechazo, el segundo intento de salud devolvió HTTP 200 y Jenkins terminó en `SUCCESS`. El ZIP de la Actividad 2 conserva las consolas y los estados de Kubernetes.

## 3. Hallazgos y acciones de mejora

La hipótesis principal es una ventana entre la disponibilidad del pod y la programación de la ruta del Service. El EndpointSlice pudo tardar en reflejar el endpoint listo o kube-proxy pudo tardar en aplicar sus reglas. La misma aplicación y el mismo Jenkinsfile habían pasado en `f07850b`. En `f8db0c8`, el rechazo llegó menos de un segundo después del rollout. El laboratorio reprodujo el rechazo con un Service sin endpoints. Para confirmar la hipótesis en una recurrencia, se deben correlacionar las horas del rollout, de las actualizaciones del EndpointSlice, del primer HTTP 200 y, si persiste la brecha, de la sincronización de kube-proxy (Kubernetes, s. f.).

La verificación a través del Service detectó una condición que CI y el estado del pod no cubrían. Fue útil conservar el error e incorporar reintentos de transporte. Un *smoke test* posdespliegue valida que la aplicación se puede usar desde la ruta prevista (Humble y Farley, 2010). Spotify estandarizó la configuración con sus *Golden Paths* y reemplazó más de 200 instancias independientes de Jenkins con Tingle. Para el catálogo, esa experiencia respalda ofrecer una verificación común a otros servicios (Jernström y Palmer, 2020). Medir la ventana de recuperación facilita revisar el cambio con evidencia (Murphy et al., 2018).

| Acción | Responsable propuesto | Prioridad | Criterio de cierre |
| --- | --- | --- | --- |
| Esperar un endpoint listo y registrar cada reintento. | Jean Luis · CD | Alta | El job registra el intento, verifica la API y falla si se agota el plazo. |
| Archivar los cambios del EndpointSlice. | Sarah · monitoreo | Alta | El artefacto permite ordenar rollout, endpoint listo y primera respuesta HTTP con marcas UTC. |
| Reutilizar el smoke test en otro servicio. | Ambos | Media | Dos servicios pueden ejecutar la misma verificación parametrizada. |

## 4. Evolución de DevOps a MLOps

| Dimensión | DevOps del catálogo | MLOps para pronóstico semanal |
| --- | --- | --- |
| Artefactos | Código e imagen identificada por SHA. | Código, datos versionados y modelo registrado. |
| Pruebas | Unitarias, API y smoke test. | Pruebas de código, calidad de datos y evaluación temporal por categoría. |
| Disparador | Cambio de código. | Datos nuevos o deriva validada activan el entrenamiento continuo (CT). |
| Qué significa que funcione | HTTP 200 y contenido correcto. | HTTP 200 y error aceptable frente a ventas reales y al modelo vigente. |
| Herramientas | GitHub Actions, Jenkins y Kubernetes. | DVC para datos, MLflow para modelos y Kubeflow Pipelines para orquestación. |

El candidato se promueve si cumple el umbral de error absoluto medio por categoría en un período posterior al entrenamiento. De lo contrario, se conserva el modelo vigente (Google for Developers, s. f.).

## 5. Figura

Leyenda propuesta: **Las flechas diagonales conectan cada práctica DevOps con su adaptación para modelos.** Rotular el bucle derecho **Entrenamiento continuo (CT)**. Indicar que la deriva inicia una revisión y que todo candidato vuelve a evaluarse.

## Referencias

- DVC. (s. f.). [*Versioning data and models*](https://doc.dvc.org/example-scenarios/versioning-data-and-models).
- Google for Developers. (s. f.). [*ML pipelines*](https://developers.google.com/machine-learning/managing-ml-projects/pipelines).
- Humble, J., y Farley, D. (2010). [*Continuous delivery: Reliable software releases through build, test, and deployment automation*](https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919). Addison-Wesley Professional.
- Jernström, M., y Palmer, J. (2020, 27 de agosto). [*How we improved developer productivity for our DevOps teams*](https://engineering.atspotify.com/2020/08/how-we-improved-developer-productivity-for-our-devops-teams/). Spotify Engineering.
- Kubeflow. (s. f.). [*Overview of Kubeflow Pipelines*](https://www.kubeflow.org/docs/components/pipelines/overview/).
- Kubernetes. (s. f.). [*Service*](https://kubernetes.io/docs/concepts/services-networking/service/).
- MLflow. (s. f.). [*MLflow Model Registry*](https://www.mlflow.org/docs/latest/registry/).
- Murphy, N. R., Fong-Jones, L., y Beyer, B. (2018). [How SRE relates to DevOps](https://sre.google/workbook/how-sre-relates/). En B. Beyer, N. R. Murphy, D. K. Rensin, K. Kawahara y S. Thorne (Eds.), *The site reliability workbook*. O’Reilly Media.
