FROM caddy:2-alpine

# Baked in so the image works on its own; compose mounts docker/caddy over /etc/caddy.
COPY Caddyfile /etc/caddy/Caddyfile

EXPOSE 80 443 443/udp
