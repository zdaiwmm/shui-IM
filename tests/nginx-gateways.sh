#!/bin/sh
# Run with sh tests/nginx-gateways.sh from any checkout.
set -eu
if [ "${1:-}" != --container ]; then
    root=$(cd "$(dirname "$0")/.." && pwd)
    exec docker run --rm --network none --mount "type=bind,src=$root,dst=/repo,readonly" \
        nginx:stable-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3 \
        sh /repo/tests/nginx-gateways.sh --container
fi
test -f /.dockerenv
cd /repo
work=$(mktemp -d)
chmod 755 "$work"
mkdir "$work/home"
sed -e "s@/run/quiet-room-home-gateway@$work/home@g" \
    -e "s@/var/lib/quiet-room-deploy/maintenance@$work/maintenance@g" \
    deploy/home/gateway.conf > "$work/home.conf"
# Use plain HTTP on loopback in place of the site certificates.
plain_http() {
    sed -e 's/listen 443 ssl;/listen 127.0.0.1:18443;/' \
        -e 's/listen 80;/listen 127.0.0.1:18080;/' \
        -e "s@/var/lib/quiet-room-deploy/maintenance@$work/maintenance@g" \
        -e '/ssl_certificate\|include \/etc\/letsencrypt\|ssl_dhparam/d' "$1"
}
plain_http deploy/nginx-ai.shui.click.conf > "$work/main.conf"
for admin_site in admin.shui.click admin.mijiu.cloud; do
    plain_http "deploy/nginx-$admin_site.conf" > "$work/$admin_site.conf"
done
cat > "$work/proxies.conf" <<CONF
events {}
http {
    access_log off;
    include $work/main.conf;
    include $work/admin.*.conf;
    # Tokyo's public API forwards through the FRP loopback listener to home.
    server { listen 127.0.0.1:18443; server_name mijiu.cloud;
        location ^~ /api/ {
            proxy_set_header Host mijiu.cloud;
            proxy_set_header X-Forwarded-For \$remote_addr;
            proxy_pass http://127.0.0.1:18886;
            include /repo/deploy/home/tokyo-api-body-limits.conf;
        }
    }
    server { listen 127.0.0.1:18886; client_max_body_size 9m;
        location / { proxy_set_header Host \$host; proxy_set_header X-Forwarded-For \$http_x_forwarded_for; proxy_pass http://127.0.0.1:18085; }
    }
    server { listen 127.0.0.1:8080; client_max_body_size 9m;
        add_header Cache-Control public always;
        location / { return 200 '\$request_method \$host \$content_length'; }
    }
}
CONF
nginx -t -c "$work/proxies.conf"
nginx -t -c "$work/home.conf"
nginx -c "$work/proxies.conf"
nginx -c "$work/home.conf" &
room=/api/rooms/00000000-0000-4000-8000-000000000001
follow=$room/chamber-history-recovery/00000000-0000-4000-8000-000000000002
for size in 4300000 4300001 8388608 8388609 8192 8193; do
    # JSON with insignificant whitespace up to the exact transport boundary.
    printf '{}' > "$work/body-$size"
    head -c "$((size - 2))" /dev/zero | tr '\0' ' ' >> "$work/body-$size"
done
check() {
    status=$(curl -sS --max-time 15 -o "$work/response" -w '%{http_code}' \
        -H "Host: $site" -H 'Content-Type: application/json' -H 'Expect:' \
        -X "$1" --data-binary "@$work/body-$3" "http://127.0.0.1:18443$2")
    if [ "$status" != "$4" ]; then echo "$site $1 $2 ($3 bytes): expected $4, got $status" >&2; exit 1; fi
    if [ "$4" = 200 ]; then [ "$(cat "$work/response")" = "$1 $site $3" ]; fi
}
for site in ai.shui.click mijiu.cloud; do
    check PATCH /api/browser-access-catalogs/xxxxxxxxxxxxxxxxxxxxxx 4300000 200
    check PATCH /api/browser-access-catalogs/xxxxxxxxxxxxxxxxxxxxxx 4300001 413
    check PUT "$room/private-archives/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/00000000-0000-4000-8000-000000000001" 4300000 200
    check PUT "$room/chamber-history/item" 4300000 200
    check POST "$room/pending-deletion" 4300000 200
    check DELETE "$room" 4300000 200
    check POST "$room/chamber-history-recovery" 8388608 200
    check POST "$room/chamber-history-recovery" 8388609 413
    check POST "$follow" 8192 200
    check POST "$follow" 8193 413
    touch "$work/maintenance"
    check PUT "$room/chamber-history/item" 4300000 503
    check POST "$room/chamber-history-recovery" 8388608 503
    check POST "$follow" 8192 503
    rm "$work/maintenance"
    echo "$site: request boundaries and maintenance passed"
done

for site in admin.shui.click admin.mijiu.cloud; do
    check_admin() {
        status=$(curl -sS --max-time 5 -D "$work/headers" -o /dev/null -w '%{http_code}' \
            -H "Host: $site" "http://127.0.0.1:18443$1")
        [ "$status" = "$2" ]
        tr -d '\r' < "$work/headers" > "$work/normalized"
        grep -Fxiq 'Strict-Transport-Security: max-age=31536000' "$work/normalized"
        [ "$(grep -ic '^Cache-Control:' "$work/normalized")" = 1 ]
        grep -Fxiq 'Cache-Control: no-store' "$work/normalized"
    }
    check_admin / 200
    check_admin /admin-api/expressions 200
    check_admin /ws 404
    for attempt in 1 2 3 4 5 6 7 8; do check_admin /admin-api/login 200; done
    check_admin /admin-api/login 429
    check_admin / 200
    touch "$work/maintenance"
    check_admin /admin-api/expressions 503
    rm "$work/maintenance"
    echo "$site: HSTS and no-store passed"
done
