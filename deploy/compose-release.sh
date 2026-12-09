#!/usr/bin/env bash
set -euo pipefail
umask 077

mode=${1:?Choose build, check or apply}
source_dir=${2:?Provide the checked-out release path}
live_dir=${3:-}
revision=$(git -C "$source_dir" rev-parse HEAD)
test "$revision" = f90278a9e39015bc2f169f3f55e95795618ad269
test -z "$(git -C "$source_dir" status --porcelain)"
tag=${revision:0:7}
scratch=/var/tmp/joorkon-release-$tag
frontend=joorkonberim-frontend:$tag
backend=joorkonberim-backend:$tag
project=joorkonberim-next
candidate=joorkon-candidate-$tag
compose=(docker compose -p "$project")
paths=(/journal/rudkhan-castle-day-trip /journal/oudlajan-walking-guide /journal/choosing-a-day-tour)

verify_pages() {
    local base=$1 path
    curl -fsS --max-time 12 "$base/robots.txt" | grep -F 'Sitemap: https://joorkonberim.ir/sitemap.xml'
    curl -fsS --max-time 12 "$base/sitemap.xml" > "$scratch/sitemap.xml"
    curl -fsS --max-time 12 "$base/" > "$scratch/home.html"
    grep -qF 'name="robots" content="index, follow"' "$scratch/home.html"
    for path in "${paths[@]}"; do
        grep -qF "https://joorkonberim.ir$path" "$scratch/sitemap.xml"
        curl -fsS --max-time 12 "$base$path" > /dev/null
    done
}

case "$mode" in
    build)
        mkdir -p "$scratch"
        if [[ ! -f "$scratch/release/frontend/.next-deploy/BUILD_ID" ]]; then
        docker run --rm --name joorkon-builder-"$tag" --memory 400m --memory-swap 1400m --cpus 0.8 \
            -v "$source_dir:/source:ro" -v "$scratch:/out" -w /build/frontend \
            -e NODE_OPTIONS=--max-old-space-size=768 -e API_INTERNAL_URL=http://backend:8000 \
            -e NEXT_TELEMETRY_DISABLED=1 -e NEXT_PUBLIC_SITE_INDEXING=1 -e DEPLOY_STANDALONE=1 \
            node:24-alpine sh -ec '
              mkdir -p /build/backend
              cp -a /source/frontend/. .
              cp /source/backend/catalog.json /build/backend/
              npm ci --no-audit --no-fund
              npm run build
              cp -a .next-deploy/standalone /out/release
              mkdir -p /out/release/frontend/.next-deploy
              cp -a .next-deploy/static /out/release/frontend/.next-deploy/
              cp -a public /out/release/frontend/
            '
        fi
        docker build --label "org.opencontainers.image.revision=$revision" -t "$frontend" -f - "$scratch" <<'EOF'
FROM node:24-alpine
COPY --chown=node:node release /release
WORKDIR /app/frontend
ENV API_INTERNAL_URL=http://backend:8000 NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", "/release/frontend/server.js"]
EOF
        test "$(docker exec "$project-backend-1" sha256sum /app/catalog.json | cut -d ' ' -f1)" = "$(sha256sum "$source_dir/backend/catalog.json" | cut -d ' ' -f1)"
        old_backend=$(docker inspect "$project-backend-1" --format '{{.Config.Image}}')
        printf 'FROM %s\nCOPY --chown=django:django apps/content/api.py /app/apps/content/api.py\n' "$old_backend" |
            docker build --label "org.opencontainers.image.revision=$revision" -t "$backend" -f - "$source_dir/backend"
        echo RELEASE-IMAGES-READY
        ;;
    check)
        docker run --rm -d --name "$candidate" --network "${project}_default" \
            -e CATALOG_PROXY_HTTPS=1 -p 127.0.0.1:3211:3000 "$frontend" >/dev/null
        trap 'docker stop "$candidate" >/dev/null' EXIT
        for i in {1..20}; do
            if curl -fsS http://127.0.0.1:3211/robots.txt > /dev/null 2>&1; then break; fi
            sleep 1
        done
        verify_pages http://127.0.0.1:3211
        touch "$scratch/candidate-passed"
        echo CANDIDATE-PASSED
        ;;
    apply)
        test -f "$scratch/candidate-passed"
        cd "${live_dir:?Provide the existing Compose directory}"
        test -f docker-compose.override.yml
        docker image inspect "$frontend" "$backend" >/dev/null
        backup=$(mktemp -d "$scratch/backup.XXXXXXXX")
        "${compose[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup/database.dump"
        test -s "$backup/database.dump"
        "${compose[@]}" exec -T db pg_restore --list < "$backup/database.dump" > "$backup/database.list"
        "${compose[@]}" exec -T backend tar -C /app -czf - media private-media > "$backup/media.tar.gz"
        tar -tzf "$backup/media.tar.gz" > "$backup/media.list"
        cp -p docker-compose.override.yml "$backup/previous.yml"
        effective=$("${compose[@]}" config --hash=*)
        for service in backend frontend; do
            id=$("${compose[@]}" ps -q "$service")
            live_hash=$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.config-hash" }}' "$id")
            expected=$(awk -v svc="$service" '$1 == svc {print $2}' <<< "$effective")
            if [[ "$live_hash" != "$expected" ]]; then
                echo "Effective configuration differs for $service. Review required." >&2
                exit 1
            fi
            test "$(docker inspect -f '{{.Config.Image}}' "$id")" = "joorkonberim-$service:3a7e92f"
        done
        echo EFFECTIVE-CONFIG-MATCHES
        sed 's/:3a7e92f/:f90278a/g' docker-compose.override.yml > "$backup/override.yml"
        "${compose[@]}" -f docker-compose.yml -f "$backup/override.yml" config --quiet
        refresh() {
            "${compose[@]}" up -d --no-build --no-deps --wait --wait-timeout 100 backend frontend
            "${compose[@]}" restart proxy
        }
        rollback() {
            local status=$?
            trap - EXIT
            if (( status != 0 )); then
                cp -p "$backup/previous.yml" docker-compose.override.yml
                refresh || echo ROLLBACK-REQUIRES-CHECK >&2
                echo ROLLED-BACK >&2
            fi
            exit "$status"
        }
        install -m 600 "$backup/override.yml" docker-compose.override.yml
        trap rollback EXIT
        refresh
        sleep 2
        curl() { command curl --resolve joorkonberim.ir:443:127.0.0.1 "$@"; }
        curl -fsS --retry 3 --retry-delay 2 --max-time 12 https://joorkonberim.ir/api/health | grep -q '"ok"'
        verify_pages https://joorkonberim.ir
        curl -fsS --max-time 12 https://joorkonberim.ir/api/articles > "$scratch/articles.json"
        grep -qF 'rudkhan-castle-day-trip' "$scratch/articles.json"
        "${compose[@]}" ps
        trap - EXIT
        echo RELEASE-ACTIVE
        ;;
    *) exit 64 ;;
esac
