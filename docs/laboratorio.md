# Documentación técnica · Actividad 3

**Integrantes:** Jean Luis Guerra Hernández y Sarah Cano Balanta

**Curso:** Fundamentos DevOps · Universidad de La Sabana

## 1. Alcance y relación con la arquitectura base

El catálogo piloto toma el caso de la tienda de tecnología y hogar de la Actividad 2. Es un servicio sin estado, con una página web, una API JSON y una ruta de salud. El catálogo filtra productos por Tecnología, Hogar y Ropa. Las pruebas cubren el contrato del catálogo y la respuesta HTTP. El piloto permite comprobar cambios pequeños y detectar regresiones antes de publicar una imagen. Los escenarios de carga de temporada, carrito, pagos y recomendaciones corresponden a fases posteriores.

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

El [Jenkinsfile](../Jenkinsfile) contiene la definición declarativa del pipeline. La configuración prevista es un job **Pipeline script from SCM** para la rama `*/main`, con un agente Linux de etiqueta `docker` y acceso a Git y Docker. Se requieren los complementos Pipeline, Git y Credentials Binding.

| Stage | Comportamiento |
| --- | --- |
| Clonar repositorio | Limpia el workspace, ejecuta `checkout scm`, obtiene el SHA y etiqueta la imagen como `sha-<sha>`. Una publicación exige que `SHA_VALIDADO` coincida con el checkout y que `IMAGEN_GHCR` tenga una ruta válida. |
| Construir imagen Docker | El Dockerfile multietapa compila con Node.js 24 y copia el compilado a una imagen final que ejecuta como usuario `node`. |
| Publicar imagen en GHCR | Se ejecuta solo con `PUBLICAR=true`. Usa credenciales de Jenkins, emite el digest y archiva `imagen-publicada.txt`. Utiliza la referencia por digest en la promoción GitOps porque una etiqueta de registro puede reasignarse. |

**Contrato de publicación.** La etapa requiere `PUBLICAR=true`, la ruta de destino en `IMAGEN_GHCR` y el SHA completo de un `push` exitoso de `main` en `SHA_VALIDADO`. La verificación del estado de CI corresponde al operador y la coincidencia del SHA corresponde al Jenkinsfile. La credencial `ghcr-publisher` representa el usuario y un token de GitHub con permiso `write:packages` y acceso al destino. La promoción al clúster pertenece al flujo GitOps previsto en la arquitectura base.

![Tres etapas del Jenkinsfile: clonar el repositorio, construir la imagen Docker y publicarla en GHCR](evidencias/jenkinsfile-etapas.png)

*Fragmentos del Jenkinsfile que muestran la definición declarativa de las tres etapas del pipeline.*

### Ejecución en Jenkins

El pipeline se ejecutó en un Jenkins 2.580.3 local, levantado en un contenedor Docker. El nodo de Jenkins tiene la etiqueta `docker` y usa el daemon de Docker del equipo. El job `catalogo-piloto-cd` es de tipo **Pipeline script from SCM**, toma el Jenkinsfile de la rama `*/main` del repositorio público y se ejecutó con `PUBLICAR=false`.

La ejecución **#2** clonó el commit `6becff0`, construyó la imagen `catalogo-piloto:sha-6becff0…` con el Dockerfile multietapa y comprobó que la imagen trae Node.js v24.22.3. La etapa de publicación se omitió por la condición `when`, como define el Jenkinsfile. El resultado fue **SUCCESS**.

![Stage View de Jenkins con las tres etapas del pipeline y dos ejecuciones exitosas](evidencias/jenkins-etapas.png)

*Stage View del job: las ejecuciones #1 y #2 completan Clonar repositorio y Construir imagen Docker; Publicar imagen en GHCR queda omitida.*

![Inicio de la consola de Jenkins con el checkout del commit 6becff0 desde GitHub](evidencias/jenkins-consola-inicio.png)

*Inicio de la consola: Jenkins obtiene el Jenkinsfile desde GitHub y hace checkout de `6becff0` en `refs/remotes/origin/main`.*

![Final de la consola de Jenkins con la imagen construida, la etapa de publicación omitida y Finished: SUCCESS](evidencias/jenkins-consola-final.png)

*Final de la consola: la imagen queda etiquetada con el SHA, `node --version` responde v24.22.3, la publicación se omite y el build termina en SUCCESS.*

![Formulario Build with Parameters con PUBLICAR, SHA_VALIDADO e IMAGEN_GHCR](evidencias/jenkins-parametros.png)

*Parámetros del pipeline. Para publicar se marca `PUBLICAR` y se indican el SHA validado en Actions y la ruta de GHCR.*

## 4. Evidencia y rúbrica

| Criterio | Evidencia |
| --- | --- |
| Automatización de la integración continua | [Workflow de CI](../.github/workflows/ci.yml), [pruebas unitarias](../test/catalog.test.mjs) y [pruebas HTTP](../test/http.test.mjs). |
| Definición de los stages de CD | [Jenkinsfile](../Jenkinsfile), [Dockerfile](../Dockerfile), justificación de etapas y ejecución exitosa en Jenkins en la sección 3. |
| Herramientas relevantes | GitHub Actions se integra con las revisiones de código, npm mantiene la instalación reproducible, Jenkins define las etapas y Docker con GHCR proporciona un artefacto portable. |
| Documentación técnica | Esta guía y el [README](../README.md). |
| Organización del repositorio | Código en `src/`, pruebas en `test/`, CI en `.github/workflows/` y archivos de CD en la raíz. |

### Evidencias de GitHub Actions

Ambas ejecuciones registraron **6 pruebas aprobadas y 0 fallos o errores** en los informes JUnit de GitHub Actions. Las capturas muestran la interfaz original de GitHub Actions en Opera GX, con el evento, el estado **Success**, el job y los artefactos. Los enlaces abren cada ejecución en GitHub.

#### Ejecución por `push` sobre `main`

![Captura de GitHub Actions con la ejecución exitosa por push, el job y sus dos artefactos](evidencias/ci-push.png)

[Ejecución original por push](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/46160808240).

#### Ejecución por `pull_request`

![Captura de GitHub Actions con la ejecución exitosa por pull request, el job y sus dos artefactos](evidencias/ci-pull-request.png)

[Ejecución original por pull request](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/46160751997).

### Demostración de fallo y corrección

Se hicieron dos `push` en la rama [`catalogo-ropa`](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/tree/catalogo-ropa) para observar cómo responde el mismo CI ante un precio inválido y su corrección.

| Commit | Cambio | Resultado |
| --- | --- | --- |
| `e6901ef` · Agrega buzo al catálogo | Agrega `rop-02` con precio de 0 COP. Compila y falla la prueba que exige un precio entero positivo. | **5 pruebas aprobadas y 1 fallida.** Actions conserva el informe JUnit y omite la validación estática y la carga del compilado. [Registro del job fallido](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/46164491759/job/141038900405). |
| `c02227c` · Corrige precio del buzo | Cambia el precio a 89.900 COP. | **6 pruebas aprobadas y 0 fallos.** Actions completa la validación y conserva el informe JUnit y el compilado. [Ejecución corregida](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/46164570323). |

#### Resultado del primer push

![Resumen original de Actions con el resultado Failure y el informe de pruebas de la ejecución 10](evidencias/ci-buzo-fallo.png)

GitHub también envió un correo que identificó la rama `catalogo-ropa`, el commit `e6901ef` y el job fallido. El correo remitió a la ejecución, donde se consultó el diagnóstico de la prueba. La captura del correo acompaña el PDF de entrega.

#### Resultado del segundo push

![Resumen original de Actions con el resultado Success y los dos artefactos de la ejecución 11](evidencias/ci-buzo-correccion.png)

## Referencias técnicas

- [Sintaxis de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).
- [Sintaxis declarativa de Jenkins Pipeline](https://www.jenkins.io/doc/book/pipeline/syntax/).
- [Autenticación y publicación en GitHub Container Registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry).
