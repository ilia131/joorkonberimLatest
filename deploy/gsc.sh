#!/usr/bin/env bash
set -euo pipefail
umask 077
revision=9ceeba92579d9a2978665c0677697998ffec9f89
tag=${revision:0:7}
project=joorkonberim-next
frontend=joorkonberim-frontend:$tag
previous=joorkonberim-frontend:093c49b
old_backend=joorkonberim-backend:f90278a
scratch=/var/tmp/joorkon-release-$tag
candidate=joorkon-candidate-$tag
source_dir=$(realpath "${2:?Provide source checkout}")
test "$(git -C "$source_dir" rev-parse HEAD)" = "$revision"
test -z "$(git -C "$source_dir" status --porcelain)"
compose=(docker compose -p "$project")
mkdir -p "$scratch"

verify() {
    local base=$1
    local flags=()
    if [[ $base == https:* ]]; then
        flags=(--resolve joorkonberim.ir:443:127.0.0.1)
    fi
    curl -fsS --max-time 20 "${flags[@]}" "$base/" > "$scratch/home.html"
    grep -qF '/compact/brand.webp' "$scratch/home.html"
    grep -qF '/compact/800-iran-train.webp' "$scratch/home.html"
    for name in brand 800-iran-train 480-qeshm; do
      curl -fsS --max-time 15 "${flags[@]}" "$base/compact/$name.webp" > "$scratch/$name.webp"
      test "$(head -c 4 "$scratch/$name.webp")" = RIFF
    done
    test "$(wc -c < "$scratch/brand.webp")" -lt 150000
    curl -fsS --max-time 15 "${flags[@]}" "$base/tours" > "$scratch/tours.html"
    grep -qF 'تاریخ حرکت، قیمت و رزرو' "$scratch/tours.html"
    grep -qF 'name="robots" content="index, follow"' "$scratch/tours.html"
    curl -fsS --max-time 15 "${flags[@]}" "$base/tours/kashan-rose" > "$scratch/detail.html"
    grep -qF 'class="hero-advice"' "$scratch/home.html"
    grep -qF 'id="tour-help-title"' "$scratch/tours.html"
    grep -qF 'class="tour-jumps"' "$scratch/detail.html"
    for city in kashan yazd; do
      curl -fsS --max-time 20 "${flags[@]}" "$base/destinations/$city" > "$scratch/$city.html"
      grep -qF 'id="guide-title"' "$scratch/$city.html"
    done
    grep -qF 'href="#destination-tours"' "$scratch/kashan.html"
    grep -qF '/journal/yazd-weekend' "$scratch/yazd.html"
    grep -qF 'name="google-site-verification" content="3asX7HsIM1IeeTuhYvhj7wYkqsVswc5zDUpLoiOT-O0"' "$scratch/home.html"
    grep -qF 'property="og:title"' "$scratch/home.html"
    grep -qF 'application/ld+json' "$scratch/home.html"
    curl -fsS --max-time 20 "${flags[@]}" "$base/journal/yazd-weekend" > "$scratch/story.html"
    grep -qF 'BlogPosting' "$scratch/story.html"
    grep -qF 'BreadcrumbList' "$scratch/story.html"
    grep -qF 'id="booking"' "$scratch/detail.html"
    curl -fsS --max-time 15 "${flags[@]}" "$base/api/settings" > "$scratch/settings.json"
    python3 -c 'import json,sys; d=json.load(sys.stdin); assert d.get("whatsapp")' < "$scratch/settings.json"
    curl -fsS --max-time 15 "${flags[@]}" "$base/sitemap.xml" > "$scratch/sitemap.xml"
    grep -qF 'https://joorkonberim.ir/journal/rudkhan-castle-day-trip' "$scratch/sitemap.xml"
}

case ${1:?Provide build or apply} in
  build)
    if ! docker image inspect "$frontend" >/dev/null 2>&1; then
      docker run --rm --name joorkon-builder-"$tag" --memory 400m --memory-swap 1400m --cpus 0.8 \
        -v "$source_dir:/source:ro" -v "$scratch:/out" -w /build/frontend \
        -e NODE_OPTIONS=--max-old-space-size=768 -e API_INTERNAL_URL=http://backend:8000 \
        -e NEXT_TELEMETRY_DISABLED=1 -e NEXT_PUBLIC_SITE_INDEXING=1 -e DEPLOY_STANDALONE=1 \
        node:24-alpine sh -ec '
          mkdir -p /build/backend
          cp -a /source/frontend/. .
          cp /source/backend/catalog.json /build/backend/
          npm ci --no-audit --no-fund --fetch-retries=1
          npm run build
          mkdir -p /out/release.new
          cp -a .next-deploy/standalone/. /out/release.new/
          mkdir -p /out/release.new/frontend/.next-deploy
          cp -a .next-deploy/static /out/release.new/frontend/.next-deploy/
          cp -a public /out/release.new/frontend/
          mv -T /out/release.new /out/release
        '
      docker build --label "org.opencontainers.image.revision=$revision" -t "$frontend" -f - "$scratch" <<'DOCKERFILE'
FROM node:24-alpine
COPY --chown=node:node release /release
WORKDIR /app/frontend
ENV API_INTERNAL_URL=http://backend:8000 NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", "/release/frontend/server.js"]
DOCKERFILE
    fi
    docker run --rm -d --name "$candidate" --network "${project}_default" \
      -e CATALOG_PROXY_HTTPS=1 -p 127.0.0.1:3211:3000 "$frontend" >/dev/null
    trap 'docker stop "$candidate" >/dev/null' EXIT
    for i in {1..20}; do
      if curl -fsS --max-time 3 http://127.0.0.1:3211/robots.txt >/dev/null 2>&1; then break; fi
      sleep 1
    done
    verify http://127.0.0.1:3211
    touch "$scratch/candidate-passed"
    echo CANDIDATE-PASSED
    ;;
  apply)
    test -f "$scratch/candidate-passed"
    cd "${3:?Provide live Compose directory}"
    test "$(docker inspect --format '{{.Config.Image}}' "$project-frontend-1")" = "$previous"
    test "$(docker inspect --format '{{.Config.Image}}' "$project-backend-1")" = "$old_backend"
    test "$(docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$frontend")" = "$revision"
    backup=$(mktemp -d "$scratch/backup.XXXXXXXX")
    cp -p docker-compose.override.yml "$backup/original.yml"
    sed "s|image: $previous\$|image: $frontend|" "$backup/original.yml" > "$backup/updated.yml"
    grep -qF "image: $frontend" "$backup/updated.yml"
    "${compose[@]}" config --format json > "$backup/before.json"
    "${compose[@]}" -f docker-compose.yml -f "$backup/updated.yml" config --format json > "$backup/after.json"
    python3 - "$backup" "$previous" "$frontend" <<'PYTHON'
import json, pathlib, sys
directory, previous, frontend = sys.argv[1:]
before, after = [json.loads((pathlib.Path(directory) / f"{name}.json").read_text()) for name in ("before", "after")]
assert before["services"]["frontend"]["image"] == previous
assert after["services"]["frontend"]["image"] == frontend
before["services"]["frontend"]["image"] = frontend
assert before == after, "Unexpected Compose configuration drift"
PYTHON
    refresh() {
      "${compose[@]}" up -d --no-build --no-deps --wait --wait-timeout 100 frontend
      "${compose[@]}" restart proxy
    }
    rollback() {
      local status=$?
      trap - EXIT
      if (( status != 0 )); then
        cp -p "$backup/original.yml" docker-compose.override.yml.next
        mv -T docker-compose.override.yml.next docker-compose.override.yml
        if refresh; then echo ROLLED-BACK; else echo ROLLBACK-REQUIRES-CHECK >&2; fi
      fi
      exit "$status"
    }
    cp -p "$backup/updated.yml" docker-compose.override.yml.next
    trap rollback EXIT
    mv -T docker-compose.override.yml.next docker-compose.override.yml
    refresh
    for i in {1..15}; do
      if curl -fsS --resolve joorkonberim.ir:443:127.0.0.1 --max-time 4 https://joorkonberim.ir/api/health >/dev/null 2>&1; then break; fi
      sleep 2
    done
    verify https://joorkonberim.ir
    "${compose[@]}" ps
    trap - EXIT
    echo "RELEASE-ACTIVE; rollback config at $backup/original.yml"
    ;;
  *) exit 64 ;;
esac
