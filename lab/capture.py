from pathlib import Path
import os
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
    page.goto(f"{jenkins}/job/catalogo-u3/1/console", wait_until="domcontentloaded")
    expect(page.get_by_text(re.compile(r"Finished: SUCCESS")).first).to_be_visible(timeout=35_000)
    page.get_by_text(re.compile(r"Finished: SUCCESS")).first.scroll_into_view_if_needed()
    page.screenshot(path=output / "jenkins-consola.png")

    page.goto(f"{grafana}/d/catalogo-u3?from=now-5m&to=now&theme=light", wait_until="domcontentloaded")
    for title in ("CPU por pod", "Memoria por pod", "Estado de los pods", "Solicitudes HTTP"):
        expect(page.get_by_text(title, exact=True).first).to_be_visible(timeout=45_000)
    expect(page.get_by_text(re.compile(r"catalogo-.+Running")).first).to_be_visible(timeout=45_000)
    page.screenshot(path=output / "grafana-dashboard.png", full_page=True)
    'page.goto(f"{grafana}/alerting/grafana/catalogo-sin-pods/view", wait_until="domcontentloaded")'
    'expect(page.get_by_text("Catálogo sin pods listos", exact=False).first).to_be_visible(timeout=45_000)'
    page.screenshot(path=output / "grafana-alerta.png", full_page=True)
    browser.close()
