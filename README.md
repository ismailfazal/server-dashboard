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

## Install on Ubuntu or Debian

The following single command installs the required packages, installs the Rust toolchain specified by this repository, builds the dashboard, creates a systemd service, and starts it.

Run it as a **normal sudo-enabled user**. Do not run the command from a root shell.

```bash
bash <<'INSTALL'
set -euo pipefail

REPO="https://github.com/ismailfazal/server-dashboard.git"
BRANCH="main"
INSTALL_DIR="/opt/server-dashboard"
SERVICE_NAME="server-dashboard"
RUST_VERSION="1.101.0"

if [ "$(id -u)" -eq 0 ]; then
  echo "Run this installer as a normal user with sudo access, not as root."
  exit 1
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "This installer supports Ubuntu and Debian only."
  exit 1
fi

echo "==> Installing system packages"
sudo apt-get update
sudo apt-get install -y ca-certificates curl git build-essential pkg-config

echo "==> Installing Rust"
if ! command -v rustup >/dev/null 2>&1; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --default-toolchain none
fi
# Load Cargo for this shell.
. "$HOME/.cargo/env"

rustup toolchain install "$RUST_VERSION" --profile minimal
rustup default "$RUST_VERSION"

echo "==> Downloading source"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
git clone --depth 1 --branch "$BRANCH" "$REPO" "$WORK_DIR/source"

echo "==> Building release binary"
cd "$WORK_DIR/source/rust-backend"
cargo +"$RUST_VERSION" build --locked --release

echo "==> Installing application files"
sudo install -d -m 0755 "$INSTALL_DIR/rust-backend"
sudo install -d -m 0755 "$INSTALL_DIR/deployments/production"
sudo install -m 0644 "$WORK_DIR/source/frontend/index.html" "$INSTALL_DIR/index.html"
sudo install -m 0644 "$WORK_DIR/source/server-dashboard.config.example.json" "$INSTALL_DIR/server-dashboard.config.json"
sudo install -m 0644 "$WORK_DIR/source/deployments/production/index.html" "$INSTALL_DIR/deployments/production/index.html"
sudo install -m 0755 "$WORK_DIR/source/rust-backend/target/release/server-dashboard" "$INSTALL_DIR/rust-backend/server-dashboard"

echo "==> Setting ownership"
sudo chown -R "$(id -u):$(id -g)" "$INSTALL_DIR"

echo "==> Creating systemd service"
sudo tee "/etc/systemd/system/$SERVICE_NAME.service" >/dev/null <<UNIT
[Unit]
Description=Server Dashboard
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$(id -un)
Group=$(id -gn)
WorkingDirectory=$INSTALL_DIR
Environment=SERVER_DASHBOARD_CONFIG=$INSTALL_DIR/server-dashboard.config.json
ExecStart=$INSTALL_DIR/rust-backend/server-dashboard
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now "$SERVICE_NAME"

echo
echo "Installation complete."
echo "Dashboard URL: http://127.0.0.1:8788"
echo "Service status:"
sudo systemctl --no-pager --full status "$SERVICE_NAME" || true
echo
echo "Check the API: curl -fsS http://127.0.0.1:8788/api/health"
echo "Configuration: $INSTALL_DIR/server-dashboard.config.json"
echo "Logs: sudo journalctl -u $SERVICE_NAME -f"
INSTALL
```

### After installation

- The service listens on `127.0.0.1:8788`. It is not exposed directly to the internet.
- Review `/opt/server-dashboard/server-dashboard.config.json` and set the disk roots, sites, and services for your server.
- To view logs: `sudo journalctl -u server-dashboard -f`
- To restart: `sudo systemctl restart server-dashboard`
- To stop: `sudo systemctl stop server-dashboard`
- To check health: `curl -fsS http://127.0.0.1:8788/api/health`

For remote access, configure a reverse proxy and an identity-aware access layer such as Cloudflare Access. Do not expose port 8788 directly. The dashboard's current JWT-header status endpoint does not validate JWT signatures, issuer, audience, or expiry. The service runs as the installing user and does not grant itself root privileges; some host-management operations may therefore be unavailable unless you separately design and review a least-privilege permission model.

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

Set `accessTeamDomain` to your Cloudflare Zero Trust team URL (for example, `https://YOUR-TEAM.cloudflareaccess.com`) and `accessAudience` to the AUD tag for this dashboard's Access application. Find the AUD tag under **Zero Trust → Access controls → Applications → your dashboard application → Additional settings**. Both values are required. The example file contains placeholders; replace them before starting the service. The dashboard will reject protected requests if they are missing or invalid.

Run:

```sh
./target/release/server-dashboard
```

The default listen address is `127.0.0.1:8788`. Keep the service behind a properly configured reverse proxy for remote access.

## Security notice

This dashboard exposes sensitive host inventory and includes privileged operational endpoints. Treat it as an administrative application.

- Do not expose the backend directly to the public internet.
- Restrict origin access at the firewall and reverse proxy. Use a strong identity-aware access layer such as Cloudflare Access.
- The backend validates the `Cf-Access-Jwt-Assertion` header on every dashboard route (except the minimal health endpoint). It verifies the RS256 signature against Cloudflare's rotating JWKS, checks the configured issuer and application audience, and enforces token expiry and not-before claims. If validation settings are missing or signing keys cannot be loaded, protected routes fail closed.
- The POST request-origin guard is a browser request check, not user authentication or authorization.
- Run the service with the minimum operating-system privileges required. Review every command and endpoint before enabling update or restart functions.
- Keep live configuration, credentials, tokens, private keys, logs, and host-specific data out of Git.
- Review the deployment and security model before using this snapshot in production.

## Release notes — v1.0.0

This is the first source snapshot published from the VPS backup created on 29 December 2026. It preserves the recovered source files and adds repository documentation. It does not change or redeploy the running VPS services.

## Source snapshot

Backup archive: `server-dashboard-vps-code-20261229.tar.gz`  
SHA-256: `9dd775bc22fd9cc6ba76f3177b816739c69e31f624947cd066f1dcd858ca9c12`

