import json
import os
from pathlib import Path
import re
import sys

from playwright.sync_api import expect, sync_playwright


output = Path(sys.argv[1])
jenkins = os.environ["LAB_JENKINS_URL"]
grafana = os.environ["LAB_GRAFANA_URL"]

with sync_playwright() as tool:
    browser = tool.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1460, "height": 950}, device_scale_factor=1)
    page.goto(f"{jenkins}/login", wait_until="domcontentloaded")
    page.locator('input[name="j_username"]').fill(os.environ["LAB_JENKINS_USER"])
    page.locator('input[name="j_password"]').fill(os.environ["LAB_JENKINS_PASSWORD"])
    page.locator('form[action*="security_check"] button[type="submit"], form[action*="security_check"] input[type="submit"]').first.click()
    page.goto(f"{jenkins}/job/catalogo-u3/", wait_until="domcontentloaded")
    expect(page.get_by_text("Desplegar en Kubernetes", exact=True).first).to_be_visible(timeout=35_000)
    page.screenshot(path=output / "jenkins-etapas.png", full_page=True)

    page.goto(f"{grafana}/d/catalogo-u3?from=now-5m&to=now&theme=light", wait_until="domcontentloaded")
    for title in ("CPU por pod", "Memoria por pod", "Estado de los pods", "Solicitudes HTTP"):
        expect(page.get_by_text(title, exact=True).first).to_be_visible(timeout=45_000)
    expect(page.get_by_text(re.compile(r"catalogo-.+Running")).first).to_be_visible(timeout=45_000)
    page.screenshot(path=output / "grafana-dashboard.png", full_page=True)

    rule_response = page.request.get(f"{grafana}/api/v1/provisioning/alert-rules/catalogo-sin-pods")
    if not rule_response.ok:
        raise RuntimeError(f"Grafana no entregó la regla de disponibilidad: HTTP {rule_response.status}")
    rule = rule_response.json()
    if rule.get("title") != "Catálogo sin pods listos" or rule.get("for") != "1m":
        raise RuntimeError("La regla de disponibilidad de Grafana no coincide con la configuración.")
    (output / "grafana-regla.json").write_text(json.dumps(rule, ensure_ascii=False, indent=2), encoding="utf-8")
    browser.close()
