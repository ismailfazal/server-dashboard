# Server Dashboard

**Version:** 1.0.0  
**Status:** Initial source release  
**Primary stack:** Rust, Axum, HTML/CSS/JavaScript

A self-hosted dashboard for viewing server health and operational information from a browser. This repository contains the recovered VPS source snapshot for the dashboard, including the Rust API, the current dashboard interface, the separate production interface, and the operations helper.

## Repository contents

| Path | Purpose |
|---|---|
| `frontend/index.html` | Dashboard interface from the staging source snapshot |
| `rust-backend/` | Rust/Axum backend and locked dependencies |
| `rust-toolchain.toml` | Rust toolchain used by the project |
| `server-dashboard.config.example.json` | Example runtime configuration |
| `deployments/production/index.html` | Separate interface recovered from the production deployment |
| `ops-dashboard.mjs` | Operations helper recovered from the production deployment |

The duplicate staging copy at `server-dashboard-dash-test/app/index.html` was byte-identical to `server-dashboard-dash-test/src/index.html`; it is represented once in this repository.

## Features

The recovered backend provides endpoints for server health and overview data, CPU and memory, disk usage, network activity, services, listening ports, processes, Docker, configured sites, server location, speed tests, package updates, restart checks, and controlled restart operations.

The frontend is a static HTML application served by the Rust backend. The backend defaults to port `8788` and binds to `127.0.0.1`.

## Requirements

- Linux host with the system tools required by the enabled dashboard endpoints.
- Rust toolchain specified in `rust-toolchain.toml`.
- A reverse proxy if the dashboard must be reached remotely.
- Appropriate operating-system permissions for the information and operations that the backend must access.

## Build and run

From the repository root:

```sh
cd rust-backend
cargo build --release
```

Copy the frontend file beside the backend executable (or run the backend with a working directory that contains `index.html`):

```sh
cp ../frontend/index.html ./index.html
cp ../server-dashboard.config.example.json ./server-dashboard.config.json
```

Review and edit `server-dashboard.config.json` for the target host. The backend reads the configuration path from `SERVER_DASHBOARD_CONFIG`; if it is not set, it looks for `server-dashboard.config.json` in the working directory.

Run:

```sh
./target/release/server-dashboard
```

The default listen address is `127.0.0.1:8788`. Keep the service behind a properly configured reverse proxy for remote access.

## Security notice

This dashboard exposes sensitive host inventory and includes privileged operational endpoints. Treat it as an administrative application.

- Do not expose the backend directly to the public internet.
- Restrict origin access at the firewall and reverse proxy. Use a strong identity-aware access layer such as Cloudflare Access.
- The current `/api/security-status` endpoint only reports whether the Cloudflare Access JWT header is present. **It does not validate the JWT signature, issuer, audience, or expiry.** Do not treat that endpoint as authentication.
- The POST request-origin guard is a browser request check, not user authentication or authorization.
- Run the service with the minimum operating-system privileges required. Review every command and endpoint before enabling update or restart functions.
- Keep live configuration, credentials, tokens, private keys, logs, and host-specific data out of Git.
- Review the deployment and security model before using this snapshot in production.

## Release notes — v1.0.0

This is the first source snapshot published from the VPS backup created on 29 December 2026. It preserves the recovered source files and adds repository documentation. It does not change or redeploy the running VPS services.

## Source snapshot

Backup archive: `server-dashboard-vps-code-20261229.tar.gz`  
SHA-256: `9dd775bc22fd9cc6ba76f3177b816739c69e31f624947cd066f1dcd858ca9c12`

