<div align="center">

# Server Dashboard

**A self-hosted Linux server dashboard built with Rust.**

Monitor server health and inspect essential system and service information from a clean, responsive web interface.

[![Version](https://img.shields.io/badge/version-1.0.0-2563eb?style=for-the-badge)](https://github.com/ismailfazal/server-dashboard)
[![Rust](https://img.shields.io/badge/Rust-1.101.0-orange?style=for-the-badge&logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Ubuntu%20%7C%20Debian-E95420?style=for-the-badge&logo=ubuntu&logoColor=white)](https://www.debian.org/)
[![Cloudflare Access](https://img.shields.io/badge/Protected%20by-Cloudflare%20Access-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://www.cloudflare.com/zero-trust/products/access/)

[**Install**](#-quick-install) · [**Features**](#-features) · [**Configuration**](#-configuration) · [**Security**](#-security) · [**Report an issue**](https://github.com/ismailfazal/server-dashboard/issues)

</div>

---

## 📸 Screenshots

The dashboard is designed for desktop and mobile screens. The screenshots below show its six main sections.

<div align="center">

| Home | Updates |
|:---:|:---:|
| ![Home dashboard](screenshots/home.webp.webp) | ![Updates](screenshots/updates.webp) |
| **Services** | **Network** |
| ![Services](screenshots/services.webp) | ![Network](screenshots/network.webp) |
| **Storage** | **More** |
| ![Storage](screenshots/storage.webp) | ![More](screenshots/more.webp) |

</div>

---
 
## ✨ Features

- **System overview** — CPU, memory, disk usage and uptime.
- **Service monitoring** — inspect system services and their current state.
- **Network visibility** — review network interfaces, traffic and listening ports.
- **Process information** — inspect running processes.
- **Docker visibility** — view Docker status and container information where available.
- **Site monitoring** — configure the sites and services you want to track.
- **Server location** — display the server's public IP and approximate geolocation.
- **Operational tools** — supported update and restart workflows, subject to host permissions.
- **Responsive interface** — designed for desktop and mobile browsers.
- **Cloudflare Access verification** — validates Access JWT signatures, issuer, audience and token lifetime at the backend.

> Available data and actions depend on the Linux distribution, installed system tools, configuration and permissions granted to the service.

## 🚀 Quick install

**Supported systems:** Ubuntu and Debian with systemd.

The installer installs the required packages and Rust toolchain, builds the application, creates a systemd service and starts it.

Run this single command as a normal user with `sudo` access:

```bash
bash <<'INSTALL'
set -euo pipefail

REPO="https://github.com/ismailfazal/server-dashboard.git"
INSTALL_DIR="/opt/server-dashboard"
SERVICE_NAME="server-dashboard"
RUST_VERSION="1.101.0"

if [ "$(id -u)" -eq 0 ]; then
  echo "Run this installer as a normal user with sudo access."
  exit 1
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Ubuntu or Debian with apt is required."
  exit 1
fi

echo "==> Installing system dependencies"
sudo apt-get update
sudo apt-get install -y ca-certificates curl git build-essential pkg-config

echo "==> Installing Rust"
if ! command -v rustup >/dev/null 2>&1; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --default-toolchain none
fi
. "$HOME/.cargo/env"
rustup toolchain install "$RUST_VERSION" --profile minimal

echo "==> Downloading source"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
git clone --depth 1 https://github.com/ismailfazal/server-dashboard.git "$WORK_DIR/source"

echo "==> Building release"
cd "$WORK_DIR/source/rust-backend"
cargo +"$RUST_VERSION" build --locked --release

echo "==> Installing application"
sudo install -d -m 0755 "$INSTALL_DIR/rust-backend"
sudo install -m 0644 "$WORK_DIR/source/frontend/index.html" "$INSTALL_DIR/index.html"
sudo install -m 0644 "$WORK_DIR/source/server-dashboard.config.example.json" "$INSTALL_DIR/server-dashboard.config.json"
sudo install -m 0755 "$WORK_DIR/source/rust-backend/target/release/server-dashboard" "$INSTALL_DIR/rust-backend/server-dashboard"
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
echo "Service: $SERVICE_NAME"
echo "Local address: http://127.0.0.1:8788"
echo "Configuration: $INSTALL_DIR/server-dashboard.config.json"
echo "Logs: sudo journalctl -u $SERVICE_NAME -f"
echo
echo "IMPORTANT: Configure Cloudflare Access settings before remote use."
INSTALL
```

### After installation

The service listens on `127.0.0.1:8788`. It is not exposed directly to the internet.

1. Edit `/opt/server-dashboard/server-dashboard.config.json`.
2. Configure the Cloudflare Access team domain and application AUD tag (see [Configuration](#-configuration)).
3. Set the disk roots, sites and services you want to monitor.
4. Restart the service.

```bash
sudo nano /opt/server-dashboard/server-dashboard.config.json
sudo systemctl restart server-dashboard
sudo systemctl status server-dashboard
```

## ⚙️ Configuration

The application reads its configuration from the path in `SERVER_DASHBOARD_CONFIG`. The default installation uses:

`/opt/server-dashboard/server-dashboard.config.json`

Example:

```json
{
  "port": 8788,
  "diskRoots": ["/", "/boot/efi"],
  "sites": [],
  "services": [],
  "healthServices": [],
  "safetyServices": ["ssh"],
  "accessTeamDomain": "https://YOUR-TEAM.cloudflareaccess.com",
  "accessAudience": "YOUR-CLOUDFLARE-ACCESS-APPLICATION-AUD"
}
```

| Setting | Description |
|---|---|
| `port` | Local backend port. Default: `8788`. |
| `diskRoots` | Filesystem paths to include in disk usage information. |
| `sites` | Site names or addresses configured for monitoring. |
| `services` | Services to include in the dashboard. |
| `healthServices` | Services used for health checks. |
| `safetyServices` | Services protected by operational safeguards. |
| `accessTeamDomain` | Cloudflare Zero Trust team URL, including `https://`. |
| `accessAudience` | AUD tag for this dashboard's Cloudflare Access application. |

Find the AUD tag in **Cloudflare Zero Trust → Access controls → Applications → your dashboard application**.

Both Access values are required for protected routes. The backend fails closed if they are missing or invalid.

## 🔐 Security

Server Dashboard is an administrative application. Deploy it with a protected origin.

- Keep the backend bound to localhost and do not expose its port directly to the public internet.
- Put remote access behind Cloudflare Access and restrict direct origin access with your firewall or reverse proxy.
- The backend verifies the `Cf-Access-Jwt-Assertion` RS256 signature against Cloudflare's JWKS, checks the configured issuer and audience, and validates token time claims.
- The health endpoint is intentionally available without an Access token. Protect it at the network layer if your deployment requires that.
- The request-origin guard on POST routes is an additional browser request check. It is not a replacement for authentication or authorization.
- Run the service with the minimum operating-system permissions required by the features you enable.
- Do not commit live configuration, credentials, access tokens, private keys or host-specific secrets.

## 🧰 Service management

| Action | Command |
|---|---|
| Check status | `sudo systemctl status server-dashboard` |
| Start | `sudo systemctl start server-dashboard` |
| Stop | `sudo systemctl stop server-dashboard` |
| Restart | `sudo systemctl restart server-dashboard` |
| Follow logs | `sudo journalctl -u server-dashboard -f` |
| View recent logs | `sudo journalctl -u server-dashboard -n 100 --no-pager` |
| Health check | `curl -fsS http://127.0.0.1:8788/api/health` |

## 🛠️ Build from source

Requirements: Rust toolchain from `rust-toolchain.toml`, Cargo and the system build dependencies listed in the installer.

```bash
git clone https://github.com/ismailfazal/server-dashboard.git
cd server-dashboard/rust-backend
cargo build --locked --release
```

Place `frontend/index.html` beside the backend executable, provide a valid configuration file, then run:

```bash
./target/release/server-dashboard
```

## 📁 Project structure

```text
server-dashboard/
├── .github/
├── frontend/
│   └── index.html
├── rust-backend/
│   ├── src/
│   │   └── main.rs
│   ├── Cargo.toml
│   └── Cargo.lock
├── rust-toolchain.toml
├── server-dashboard.config.example.json
├── LICENSE
├── CONTRIBUTING.md
└── SECURITY.md
```

## 🗺️ Roadmap

Ideas for future development and improvements are tracked in [GitHub Issues](https://github.com/ismailfazal/server-dashboard/issues).

## 🤝 Contributing

Contributions, bug reports and feature suggestions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## 📄 License

Server Dashboard is open-source software released under the [MIT License](LICENSE). You may use, copy, modify, merge, publish, distribute, sublicense and sell copies of the software, subject to the license terms.

---

<div align="center">

**Server Dashboard · v1.0.0**

Built for clear, practical server visibility.

[⬆ Back to top](#server-dashboard)

</div>
