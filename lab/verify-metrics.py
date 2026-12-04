from pathlib import Path
import argparse
import json
import os
import time
from urllib.parse import urlencode
from urllib.request import urlopen

parser = argparse.ArgumentParser()
parser.add_argument("--baseline", action="store_true")
options = parser.parse_args()
prometheus = os.environ["LAB_PROMETHEUS_URL"]
dashboard = json.loads(Path("deploy/monitoring/catalogo.json").read_text(encoding="utf-8"))
panels = {p["title"]: p["targets"][0]["expr"].replace("$__range", "5m") for p in dashboard["panels"]}
if options.baseline:
    panels = {"Solicitudes HTTP": "catalogo_http_requests_total"}

for _ in range(25):
    measurements = {}
    for title, expression in panels.items():
        with urlopen(prometheus + "/api/v1/query?" + urlencode({"query": expression}), timeout=10) as result:
            payload = json.load(result)
        values = payload["data"]["result"]
        if values and (title != "Solicitudes HTTP" or options.baseline or float(values[0]["value"][1]) > 0):
            measurements[title] = values
    if len(measurements) == len(panels):
        if not options.baseline:
            target = Path("reports/despliegue/metricas.json")
            target.write_text(json.dumps(measurements, ensure_ascii=False, indent=2), encoding="utf-8")
            print("Prometheus confirmó CPU, memoria, estado del pod y solicitudes HTTP.")
        break
    time.sleep(5)
else:
    missing = set(panels) - measurements.keys()
    raise SystemExit(f"Prometheus no entregó estas métricas: {', '.join(sorted(missing))}")
