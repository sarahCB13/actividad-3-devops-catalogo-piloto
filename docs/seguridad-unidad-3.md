# Informe de seguridad · Unidad 3

**Jean Luis Guerra Hernández y Sarah Cano Balanta**

El job [Seguridad con SonarQube](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47250901078/job/144766042341) ejecutó SonarQube Community Build sobre TypeScript y JavaScript y consultó el registro npm con `npm audit`. Ambos resultados corresponden al commit `f07850b26acdbb5d8bfb04c31eddc2c09171de41`.

| Comprobación | Resultado |
| --- | --- |
| [Puerta de calidad de SonarQube](evidencias/unidad-3/sonar-quality-gate.json) | OK |
| Incidencias de SonarQube | 2 |
| Puntos sensibles de seguridad | 0 |
| Vulnerabilidades en dependencias npm | 0 |
| Vulnerabilidades altas y críticas en npm | 0 |

La [captura del reanálisis local](evidencias/unidad-3/sonarqube-puerta-calidad.jpg) muestra la puerta aprobada y las dos incidencias abiertas de mantenibilidad. Corresponde a `ea17166`.

## Hallazgos y recomendaciones

| Hallazgo | Acción recomendada |
| --- | --- |
| `javascript:S7785` en [catalog.js](../src/web/catalog.js). La llamada inicial a `refresh()` puede esperar explícitamente su resultado. | Evaluar `await refresh()` en el módulo del navegador y comprobar la carga inicial y el cambio de categoría. |
| `Web:S6819` en [index.html](../src/web/index.html). Se recomienda un elemento semántico para el mensaje de estado. | Usar `<output>` para el mensaje y confirmar que la lectura accesible y los avisos de error se mantienen. |

Las dos incidencias corresponden a calidad y accesibilidad. La auditoría de npm cubre las dependencias del catálogo según los avisos conocidos al momento de la ejecución. Para conservar esa cobertura, se recomienda actualizar el archivo de bloqueo ante nuevas alertas y repetir el análisis en el siguiente cambio.

En la sección **Artifacts** de la [ejecución de GitHub Actions](https://github.com/sarahCB13/actividad-3-devops-catalogo-piloto/actions/runs/47250901078) se conserva el paquete `informe-seguridad` con la puerta de calidad, los hallazgos, los puntos sensibles, la auditoría npm y el informe generado.
