#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source lab/common.sh

evidence=reports/seguridad
mkdir -p "$evidence"
sonar=http://127.0.0.1:19000
container=unidad3-sonar
password="Sonar3!$(openssl rand -hex 20)"
mask_secret "$password"

audit_status=0
npm audit --audit-level=high --json >"$evidence/npm-audit.json" || audit_status=$?

cleanup() {
    if [[ $1 != 0 ]]; then docker logs --tail 60 "$container" >"$evidence/sonarqube-servicio.log" 2>&1 || true; fi
    docker rm -f "$container" >/dev/null 2>&1 || true
}
trap 'cleanup $?' EXIT

docker run -d --name "$container" -p 127.0.0.1:19000:9000 \
    -e SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true \
    sonarqube:25.11.0.114957-community >/dev/null

for ((n = 0; n < 120; n++)); do
    status=$(curl -fsS "$sonar/api/system/status" 2>/dev/null | jq -r '.status' || true)
    if [[ $status == UP ]]; then break; fi
    sleep 3
done
[[ $status == UP ]] || { echo "SonarQube no terminó de iniciar: $status"; exit 1; }

echo "Inicializando credenciales efímeras de SonarQube."
curl --fail-with-body -sS -u admin:admin -X POST "$sonar/api/users/change_password" \
    --data-urlencode login=admin --data-urlencode previousPassword=admin \
    --data-urlencode "password=$password" >/dev/null
token=$(curl -fsS -u "admin:$password" -X POST "$sonar/api/user_tokens/generate" \
    --data-urlencode name=unidad3-scan | jq -er '.token')
mask_secret "$token"

export SONAR_TOKEN="$token"
docker run --rm --network host --user "$(id -u):$(id -g)" \
    -e SONAR_USER_HOME=/tmp/.sonar -e SONAR_HOST_URL="$sonar" -e SONAR_TOKEN -v "$PWD:/usr/src" \
    sonarsource/sonar-scanner-cli:12.5.0.4351_8.5.0 \
    -Dsonar.working.directory=/tmp/sonar-unidad3-work -Dsonar.qualitygate.wait=true -Dsonar.qualitygate.timeout=300 2>&1 | tee "$evidence/sonar-scanner.log" \
    || scanner_status=$?

api() {
    curl -fsS -H "Authorization: Bearer $token" "$sonar/$1"
}
api 'api/qualitygates/project_status?projectKey=catalogo-u3' >"$evidence/quality-gate.json"
api 'api/issues/search?componentKeys=catalogo-u3&ps=100' >"$evidence/sonar-incidencias.json"
api 'api/hotspots/search?projectKey=catalogo-u3&ps=100' >"$evidence/sonar-hotspots.json"

python lab/security-report.py "$evidence"
if [[ -n ${GITHUB_STEP_SUMMARY:-} ]]; then cat "$evidence/informe.md" >>"$GITHUB_STEP_SUMMARY"; fi
[[ ${scanner_status:-0} == 0 && $audit_status == 0 ]]
