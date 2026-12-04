#!/usr/bin/env bash
wait_url() {
    local url=$1 attempts=${2:-90}
    for ((n = 0; n < attempts; n++)); do
        if curl -fsS --max-time 5 "$url" >/dev/null 2>&1; then return 0; fi
        sleep 2
    done
    printf 'El servicio no respondió: %s\n' "$url" >&2
    return 1
}

mask_secret() {
    if [[ ${GITHUB_ACTIONS:-} == true ]]; then
        printf '::add-mask::%s\n' "$1"
    fi
}
