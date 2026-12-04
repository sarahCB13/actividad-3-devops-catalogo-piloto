FROM docker:28.5.2-cli AS docker_cli
FROM jenkins/jenkins:lts-jdk21

USER root
COPY --from=docker_cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker_cli /usr/local/libexec/docker/cli-plugins/docker-buildx /usr/local/libexec/docker/cli-plugins/docker-buildx

ARG KIND_VERSION=v0.31.0
ARG KUBECTL_VERSION=v1.35.0
RUN set -eux; \
    curl -fsSL "https://kind.sigs.k8s.io/dl/${KIND_VERSION}/kind-linux-amd64" -o /usr/local/bin/kind; \
    curl -fsSL "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/amd64/kubectl" -o /usr/local/bin/kubectl; \
    curl -fsSL "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/amd64/kubectl.sha256" -o /tmp/kubectl.sha256; \
    echo "$(cat /tmp/kubectl.sha256)  /usr/local/bin/kubectl" | sha256sum -c -; \
    chmod 755 /usr/local/bin/kind /usr/local/bin/kubectl

USER jenkins
RUN jenkins-plugin-cli --plugins workflow-aggregator pipeline-model-definition pipeline-stage-view git credentials-binding timestamper
COPY --chown=jenkins:jenkins init.groovy /usr/share/jenkins/ref/init.groovy.d/unidad3.groovy
