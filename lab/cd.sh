#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source lab/common.sh

: "${LAB_REPO_URL:?Falta la URL de GitHub}"
: "${LAB_REPO_REF:?Falta la revisión de SCM}"
: "${LAB_SHA:?Falta el SHA validado}"
[[ "$LAB_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo 'Se requiere un SHA completo.'; exit 1; }

lab_evidence=reports/despliegue
mkdir -p "$lab_evidence"
export LAB_JENKINS_PASSWORD=${LAB_JENKINS_PASSWORD:-$(openssl rand -hex 20)}
mask_secret "$LAB_JENKINS_PASSWORD"
export LAB_REPO_TOKEN=${LAB_REPO_TOKEN:-}
if [[ -n "$LAB_REPO_TOKEN" ]]; then mask_secret "$LAB_REPO_TOKEN"; fi

jenkins=http://127.0.0.1:18080
jenkins_user=laboratorio
container=unidad3-jenkins
scratch=$(mktemp -d)
export LAB_JENKINS_URL="$jenkins" LAB_JENKINS_USER="$jenkins_user"

cleanup() {
    if [[ $1 != 0 ]]; then
        docker logs --tail 100 "$container" >"$lab_evidence/jenkins-servicio.log" 2>&1 || true
        kubectl -n unidad3 get pods -o wide >"$lab_evidence/pods-diagnostico.txt" 2>&1 || true
        kubectl -n unidad3 logs deployment/grafana --tail=70 >"$lab_evidence/grafana-servicio.log" 2>&1 || true
        kubectl -n unidad3 logs deployment/prometheus --tail=70 >"$lab_evidence/prometheus-servicio.log" 2>&1 || true
    fi
    for pid in ${grafana_pid:-} ${prometheus_pid:-} ${catalog_pid:-}; do kill "$pid" 2>/dev/null || true; done
    docker rm -f "$container" >/dev/null 2>&1 || true
    rm -f "$scratch/config" "$scratch/cookies"
    rmdir "$scratch"
}
trap 'cleanup $?' EXIT

kind create cluster --name unidad3 \
    --image kindest/node:v1.35.0@sha256:452d707d4862f52530247495d180205e029056831160e22870e37e3f6c1ac31f --wait 180s
kind get kubeconfig --name unidad3 --internal >"$scratch/config"
chmod 644 "$scratch/config"

docker build -t unidad3-jenkins lab/jenkins
docker run -d --name "$container" --network kind \
    --group-add "$(stat -c '%g' /var/run/docker.sock)" \
    -p 127.0.0.1:18080:8080 -v /var/run/docker.sock:/var/run/docker.sock \
    -v "$scratch/config:/run/lab-kubeconfig:ro" \
    -e JAVA_OPTS=-Djenkins.install.runSetupWizard=false -e KUBECONFIG=/run/lab-kubeconfig \
    -e LAB_REPO_URL -e LAB_REPO_REF -e LAB_REPO_TOKEN -e LAB_JENKINS_PASSWORD \
    unidad3-jenkins >/dev/null

wait_url "$jenkins/login"
auth=(-u "$jenkins_user:$LAB_JENKINS_PASSWORD")
crumb=$(curl -fsS "${auth[@]}" -c "$scratch/cookies" "$jenkins/crumbIssuer/api/json" \
    | jq -er '"\(.crumbRequestField): \(.crumb)"')
curl -fsS "${auth[@]}" -b "$scratch/cookies" -H "$crumb" \
    -X POST --data-urlencode "SHA_VALIDADO=$LAB_SHA" "$jenkins/job/catalogo-u3/buildWithParameters" >/dev/null

build=1
for ((n = 0; n < 200; n++)); do
    info=$(curl -fsS "${auth[@]}" "$jenkins/job/catalogo-u3/$build/api/json" 2>/dev/null || true)
    if [[ -n $info ]] && [[ $(jq -r '.building' <<<"$info") == false ]]; then break; fi
    sleep 3
done
if [[ -n $info ]]; then printf '%s\n' "$info" >"$lab_evidence/jenkins-run.json"; fi
curl -fsS "${auth[@]}" "$jenkins/job/catalogo-u3/$build/consoleText" | tee "$lab_evidence/jenkins-consola.txt"
[[ -n $info && $(jq -r '.result' <<<"$info") == SUCCESS ]] || { echo 'El despliegue no terminó en SUCCESS.'; exit 1; }

kubectl -n unidad3 get deployment,pods,service -o wide | tee "$lab_evidence/kubernetes.txt"
kubectl -n unidad3 get deployment catalogo -o json >"$lab_evidence/deployment.json"
kubectl apply -k deploy/monitoring
for app in kube-state-metrics prometheus grafana; do
    kubectl -n unidad3 rollout status deployment/"$app" --timeout=240s
done

export LAB_GRAFANA_URL=http://127.0.0.1:13001
export LAB_PROMETHEUS_URL=http://127.0.0.1:19090
catalog=http://127.0.0.1:13000
kubectl -n unidad3 port-forward --address 127.0.0.1 service/grafana 13001:3000 >"$lab_evidence/grafana-forward.log" 2>&1 &
grafana_pid=$!
kubectl -n unidad3 port-forward --address 127.0.0.1 service/prometheus 19090:9090 >"$lab_evidence/prometheus-forward.log" 2>&1 &
prometheus_pid=$!
kubectl -n unidad3 port-forward --address 127.0.0.1 service/catalogo 13000:3000 >"$lab_evidence/catalogo-forward.log" 2>&1 &
catalog_pid=$!
wait_url "$LAB_GRAFANA_URL/api/health"
wait_url "$LAB_PROMETHEUS_URL/-/ready"
wait_url "$catalog/health"

python lab/verify-metrics.py --baseline
for ((n = 0; n < 100; n++)); do
    curl -fsS --max-time 5 "$catalog/api/products" -o /dev/null
    sleep 0.20
done
python lab/verify-metrics.py
python lab/capture.py "$lab_evidence"
