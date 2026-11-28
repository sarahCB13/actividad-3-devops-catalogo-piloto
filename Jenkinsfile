pipeline {
    agent { label 'docker' }

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timeout(time: 20, unit: 'MINUTES')
    }

    parameters {
        booleanParam(name: 'PUBLICAR', defaultValue: false,
            description: 'Publicar la imagen en GHCR. Requiere credenciales y el SHA con CI exitosa.')
        string(name: 'SHA_VALIDADO', defaultValue: '', trim: true,
            description: 'SHA completo que el operador verificó en GitHub Actions.')
        string(name: 'IMAGEN_GHCR', defaultValue: '', trim: true,
            description: 'Ruta en minúsculas, por ejemplo ghcr.io/mi-cuenta/catalogo-piloto.')
    }

    stages {
        stage('Clonar repositorio') {
            steps {
                deleteDir()
                checkout scm
                script {
                    env.GIT_REVISION = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                    if (params.PUBLICAR && params.SHA_VALIDADO != env.GIT_REVISION) {
                        error('El commit obtenido no coincide con SHA_VALIDADO. Verifica la CI y el checkout.')
                    }
                    if (params.PUBLICAR && !(params.IMAGEN_GHCR ==~ /ghcr[.]io\/[a-z0-9]+(?:[._-][a-z0-9]+)*\/[a-z0-9]+(?:[._-][a-z0-9]+)*/)) {
                        error('IMAGEN_GHCR debe tener el formato ghcr.io/propietario/imagen en minúsculas.')
                    }
                    env.IMAGE_REPOSITORY = params.PUBLICAR ? params.IMAGEN_GHCR : 'catalogo-piloto'
                    env.IMAGE_REF = "${env.IMAGE_REPOSITORY}:sha-${env.GIT_REVISION}"
                    echo "Commit: ${env.GIT_REVISION}"
                }
            }
        }

        stage('Construir imagen Docker') {
            steps {
                sh '''
                    docker build --tag "$IMAGE_REF" --label "org.opencontainers.image.revision=$GIT_REVISION" .
                    docker run --rm --entrypoint node "$IMAGE_REF" --version
                '''
            }
        }

        stage('Publicar imagen en GHCR') {
            when {
                expression { params.PUBLICAR }
            }
            steps {
                withCredentials([usernamePassword(credentialsId: 'ghcr-publisher',
                    usernameVariable: 'GHCR_USER', passwordVariable: 'GHCR_TOKEN')]) {
                    sh '''
                        set +x
                        export DOCKER_CONFIG="$(mktemp -d)"
                        trap 'rm -rf -- "$DOCKER_CONFIG"' EXIT

                        printf '%s' "$GHCR_TOKEN" | docker login ghcr.io --username "$GHCR_USER" --password-stdin
                        docker push "$IMAGE_REF"
                        digests="$(docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$IMAGE_REF")"
                        digest_ref="$(printf '%s\\n' "$digests" | awk -v prefix="$IMAGE_REPOSITORY@sha256:" 'index($0, prefix) == 1 {print; exit}')"
                        test -n "$digest_ref"
                        printf '%s\\n' "$digest_ref" > imagen-publicada.txt
                        printf 'Imagen publicada: %s\\n' "$digest_ref"
                    '''
                }
                archiveArtifacts artifacts: 'imagen-publicada.txt', fingerprint: true
            }
        }
    }
}
