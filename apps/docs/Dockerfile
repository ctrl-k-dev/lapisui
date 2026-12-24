# Docs site image, published to ghcr.io/ctrl-k-dev/lapis-docs by
# .github/workflows/docs-image.yml and served at https://lapis.zuern.dev.
#
# Build the site first (`pnpm --filter "@ctrl-k/lapis-docs..." build`); the
# image only copies dist/ into nginx, so Node and pnpm versions stay those in
# mise.toml.
FROM nginxinc/nginx-unprivileged:1.31-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY dist /usr/share/nginx/html
EXPOSE 8080
