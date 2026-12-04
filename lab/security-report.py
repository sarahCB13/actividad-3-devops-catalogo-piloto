from pathlib import Path
import json
import os
import sys


directory = Path(sys.argv[1])
gate = json.loads((directory / "quality-gate.json").read_text())["projectStatus"]["status"]
issues = json.loads((directory / "sonar-incidencias.json").read_text())
hotspots = json.loads((directory / "sonar-hotspots.json").read_text())
audit = json.loads((directory / "npm-audit.json").read_text())
versions = audit["metadata"]["vulnerabilities"]
result = [
    "# Resultado del análisis de seguridad",
    "",
    "**Jean Luis Guerra Hernández y Sarah Cano Balanta**",
    "",
    f"Commit: {os.environ.get('GITHUB_SHA', 'ejecución local')}",
    "",
    "| Comprobación | Resultado |",
    "| --- | --- |",
    f"| Puerta de calidad de SonarQube | {gate} |",
    f"| Incidencias detectadas por SonarQube | {issues['total']} |",
    f"| Puntos sensibles de seguridad | {hotspots['paging']['total']} |",
    f"| Vulnerabilidades en dependencias npm | {versions['total']} (altas {versions['high']}, críticas {versions['critical']}) |",
    "",
    "## Hallazgos",
]

for item in issues["issues"]:
    location = item["component"].split(":", 1)[-1]
    result.append(f"- {item['rule']} · {location}:{item.get('line', '—')} · {item['message']}")
for item in hotspots["hotspots"]:
    location = item["component"].split(":", 1)[-1]
    result.append(f"- Punto sensible · {location}:{item.get('line', '—')} · {item['message']}")
for name, item in audit.get("vulnerabilities", {}).items():
    result.append(f"- Dependencia {name} · severidad {item['severity']}.")

if not issues["total"] and not hotspots["paging"]["total"] and not versions["total"]:
    result.append("Los analizadores no reportaron hallazgos en esta ejecución.")
result.extend([
    "",
    "## Recomendaciones",
    "",
    "- Revisar y priorizar las incidencias por impacto y verificar las correcciones con una nueva ejecución de CI.",
    "- Revisar manualmente cada punto sensible identificado; un punto sensible requiere contexto antes de clasificarse como vulnerabilidad.",
    "- Mantener actualizado el archivo de bloqueo e investigar nuevas alertas de dependencias aunque este análisis resulte limpio.",
    "",
])
(directory / "informe.md").write_text("\n".join(result), encoding="utf-8")
