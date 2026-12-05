pipeline {
    agent { label 'docker' }

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timeout(time: 20, unit: 'MINUTES')
        timestamps()
    }

    parameters {
        string(name: 'SHA_VALIDADO', defaultValue: '', trim: true,
            description: 'SHA completo aprobado por los jobs de CI y seguridad de GitHub Actions.')
    }

    environment {
        KIND_CLUSTER = 'unidad3'
        KUBE_NAMESPACE = 'unidad3'
    }

    stages {
        stage('Clonar y verificar revisión') {
            steps {
                deleteDir()
                checkout scm
                script {
                    env.GIT_REVISION = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                    if (params.SHA_VALIDADO != env.GIT_REVISION) {
                        error('El checkout no coincide con el SHA aprobado por CI y seguridad.')
                    }
                    env.IMAGE_REF = 'catalogo-local:sha-' + env.GIT_REVISION
                }
            }
        }

        stage('Construir imagen Docker') {
            steps {
                sh 'docker build --label "org.opencontainers.image.revision=$GIT_REVISION" --tag "$IMAGE_REF" .'
            }
        }

        stage('Desplegar en Kubernetes') {
            steps {
                sh '''
                    kind load docker-image "$IMAGE_REF" --name "$KIND_CLUSTER"
                    kubectl create namespace "$KUBE_NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -
                    kubectl kustomize deploy/catalog | sed "s|catalogo-local:bootstrap|$IMAGE_REF|g" | kubectl apply -f -
                    kubectl -n "$KUBE_NAMESPACE" rollout status deployment/catalogo --timeout=180s
                    kubectl -n "$KUBE_NAMESPACE" get pods -l app=catalogo -o wide
                '''
            }
        }

        stage('Verificar servicio') {
            steps {
                timeout(time: 30, unit: 'SECONDS') {
                    sh '''
                        echo "Esperando un endpoint listo del Service catalogo (máximo 30 s)."
                        while :; do
                            ready=$(kubectl -n "$KUBE_NAMESPACE" --request-timeout=3s get endpointslices \
                                -l kubernetes.io/service-name=catalogo \
                                -o jsonpath='{.items[*].endpoints[?(@.conditions.ready==true)].addresses[0]}') || exit 1
                            if [ -n "$ready" ]; then
                                echo "EndpointSlice con al menos un endpoint listo."
                                break
                            fi
                            sleep 1
                        done
                    '''
                }
                sh '''
                    kubectl -n "$KUBE_NAMESPACE" exec deployment/catalogo -- node --input-type=module -e '
                        const base = "http://catalogo:3000";
                        const { setTimeout: pause } = await import("node:timers/promises");
                        async function request(path) {
                            for (let attempt = 1; ; attempt++) {
                                try {
                                    const response = await fetch(base + path, { signal: AbortSignal.timeout(2000) });
                                    console.log(path + " intento " + attempt + "/10: HTTP " + response.status);
                                    return response;
                                } catch (error) {
                                    const reason = error.cause?.code ?? error.name;
                                    console.error(path + " intento " + attempt + "/10: " + reason + " (" + error.message + ")");
                                    if (attempt === 10) throw error;
                                    await pause(1500);
                                }
                            }
                        }
                        const health = await request("/health");
                        const catalog = await request("/api/products?category=ropa");
                        if (!health.ok || (await health.json()).status !== "ok" || !catalog.ok) process.exit(1);
                        const products = await catalog.json();
                        if (!products.length || products.some(product => product.category !== "ropa")) process.exit(1);
                        console.log("Verificación OK: /health y /api/products?category=ropa");
                    '
                '''
            }
        }
    }
}
