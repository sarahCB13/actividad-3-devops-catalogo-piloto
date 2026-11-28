# Documentación técnica · Actividad 3

**Autora:** Sarah Cano Balanta

**Curso:** Fundamentos DevOps · Universidad de La Sabana

## 1. Alcance y relación con la arquitectura base

El catálogo piloto toma el caso de la tienda de tecnología y hogar de la Actividad 2. Es un servicio sin estado, con una página web, una API JSON y una ruta de salud. Las pruebas cubren el contrato del catálogo y la respuesta HTTP. El piloto permite comprobar cambios pequeños y detectar regresiones antes de publicar una imagen. Los escenarios de carga de temporada, carrito, pagos y recomendaciones corresponden a fases posteriores.

El diseño original usaba GitHub Actions para integrar y publicar imágenes. En este laboratorio, GitHub Actions se encarga de la integración y Jenkins define el empaquetado y publicación que pide la guía. Se conserva GitHub Container Registry (GHCR). La referencia OCI por digest permite que un repositorio GitOps fije exactamente el contenido que consumirían Argo CD y Kubernetes, con independencia del proveedor. En la arquitectura objetivo, Argo Rollouts y Prometheus controlan el canary, y Kubernetes escala réplicas y nodos. Esa operación, k6, Trivy, Dependabot, Unleash y las herramientas transversales siguen descritas en la Actividad 2.

```mermaid
flowchart LR
    A["Push o pull request"] --> B["GitHub Actions: instalar, compilar, probar y validar"]
    B --> C["Informe JUnit y compilado"]
    B -->|"SHA aprobado por el operador"| D["Jenkins: checkout y build Docker"]
    D -. "Publicación opcional" .-> E["GHCR: etiqueta SHA y referencia por digest"]
    E -. "Fase posterior" .-> F["Repositorio GitOps → Argo CD → Kubernetes"]
```

## 2. Reproducir y revisar CI

1. Ejecuta `npm ci`, `npm run build`, `npm test` y `npm run validate` con Node.js 24.
2. En GitHub, abre **Actions → CI del catálogo**. Comprueba el evento, el SHA y el job **Compilar, probar y validar**. El workflow se activa ante cada `push` y `pull_request`.
3. Abre el paso de pruebas para ver los casos y descarga **informe-pruebas** para consultar el XML JUnit. **catalogo-compilado** contiene los módulos JavaScript y los archivos web compilados o copiados desde el código fuente.
4. Para validar el disparador de revisión, abre un pull request desde una rama del mismo repositorio y comprueba que aparezca tanto la ejecución de `push` como la de `pull_request`. En un PR, GitHub puede probar el commit de fusión de la revisión. Para publicar usa el SHA de la ejecución exitosa de `push` sobre la rama de entrega.

| Etapa | Implementación y propósito |
| --- | --- |
| Checkout | Descarga la revisión del evento con permisos de lectura. |
| Dependencias | `npm ci` usa el lockfile para reproducir la instalación. |
| Compilación | `tsc` compila TypeScript y el script copia los recursos web a `dist/`. |
| Pruebas | Tres pruebas unitarias cubren el catálogo y tres pruebas HTTP ejecutan el servidor compilado en un puerto efímero. |
| Validación | TypeScript comprueba los tipos en modo estricto y Node comprueba la sintaxis del script web. |
| Evidencia | JUnit conserva los resultados de las pruebas y el artefacto compilado se publica tras un job exitoso. |

## 3. Definición de entrega con Jenkins

El Jenkinsfile está pensado para un job **Pipeline script from SCM** con Git, un agente Linux etiquetado `docker`, Docker CLI con acceso al daemon, y los complementos Pipeline, Git y Credentials Binding. El job apunta al repositorio, a la rama `*/main` y al archivo `Jenkinsfile`. Para un repositorio privado, configura en el SCM credenciales de lectura.

| Stage | Comportamiento |
| --- | --- |
| Clonar repositorio | Limpia el workspace, ejecuta `checkout scm`, obtiene el SHA y etiqueta la imagen como `sha-<sha>`. Una publicación exige que `SHA_VALIDADO` coincida con el checkout y que `IMAGEN_GHCR` tenga una ruta válida. |
| Construir imagen Docker | El Dockerfile multietapa compila con Node.js 24 y copia el compilado a una imagen final que ejecuta como usuario `node`. |
| Publicar imagen en GHCR | Se ejecuta solo con `PUBLICAR=true`. Usa credenciales de Jenkins, emite el digest y archiva `imagen-publicada.txt`. Utiliza la referencia por digest en la promoción GitOps porque una etiqueta de registro puede reasignarse. |

**Ejecución de verificación opcional.** Con los valores predeterminados, inicia el job y revisa **Console Output**. Los stages de clonado y construcción se ejecutan con un agente Docker disponible y el de publicación queda omitido. Una captura del gráfico de etapas y de la consola documentaría esta ejecución.

**Publicación opcional.** Crea en Jenkins una credencial **Username with password** con ID `ghcr-publisher`, el usuario de GitHub y un personal access token (classic) con permiso `write:packages` y acceso al namespace. Verifica primero el `push` exitoso de `main` en Actions, copia el SHA completo en `SHA_VALIDADO`, indica `ghcr.io/propietario/catalogo-piloto` en `IMAGEN_GHCR` y activa `PUBLICAR`. El operador verifica el estado del CI. El Jenkinsfile verifica la correspondencia del SHA. La etapa finaliza en el registro y deja el digest disponible para una futura promoción.

## 4. Evidencia y rúbrica

| Criterio | Evidencia |
| --- | --- |
| Automatización de la integración continua | [Workflow de CI](../.github/workflows/ci.yml), [pruebas unitarias](../test/catalog.test.mjs) y [pruebas HTTP](../test/http.test.mjs). |
| Definición de los stages de CD | [Jenkinsfile](../Jenkinsfile), [Dockerfile](../Dockerfile) y justificación de etapas en la sección 3. |
| Herramientas relevantes | GitHub Actions se integra con las revisiones de código, npm mantiene la instalación reproducible, Jenkins define las etapas y Docker con GHCR proporciona un artefacto portable. |
| Documentación técnica | Esta guía y el [README](../README.md). |
| Organización del repositorio | Código en `src/`, pruebas en `test/`, CI en `.github/workflows/` y archivos de CD en la raíz. |

La actividad evalúa la definición de Jenkins. Su ejecución depende de un agente con Docker y, si se opta por publicar, de credenciales con acceso a GHCR.

### Resultados verificados

La ejecución inicial en `main` terminó con estado **Success** el 28 de noviembre de 2026. La disparó un `push` del commit `077d3964f3fee9168dc421b53e0377629d698b17`. GitHub registró como exitosas la instalación, la compilación, las pruebas y la validación y conservó los artefactos `informe-pruebas` y `catalogo-compilado`. [Ejecución de GitHub Actions](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/46160639212) · [Detalle del job](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/46160639212/job/141026951523).

En la ejecución local con Node.js 24 pasaron los seis casos de prueba y la validación estática. La entrega de Jenkins consta del Jenkinsfile declarativo y de la definición de sus etapas en la sección 3.

## Fuentes

- Universidad de La Sabana. *Guía de actividades, Unidad 2*, Actividad 3, pp. 7–10.
- Guerra Hernández, J. L. y Cano Balanta, S. *Arquitectura de herramientas DevOps para una tienda en línea con picos de demanda*, Actividad 2, secciones 2–4.
- [Sintaxis de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).
- [Sintaxis declarativa de Jenkins Pipeline](https://www.jenkins.io/doc/book/pipeline/syntax/).
- [Autenticación y publicación en GitHub Container Registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry).
