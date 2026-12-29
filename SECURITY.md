# Security Policy

## Scope

This repository contains a server administration dashboard. It can expose host inventory and provide operations that affect the host. Treat it as privileged software.

## Reporting a vulnerability

Do not publish credentials, private keys, access tokens, or exploitable host details in a public issue. Report suspected vulnerabilities privately to the repository owner through GitHub's private vulnerability reporting feature, if enabled.

## Deployment requirements

- Keep the backend bound to a loopback interface unless a reviewed deployment explicitly requires otherwise.
- Place remote access behind an identity-aware access proxy and restrict direct origin access.
- The current security-status endpoint checks only for the presence of a Cloudflare Access JWT header. It does not validate the JWT.
- The request-origin check is not authentication or authorization.
- Use least-privilege service permissions and review privileged operations before enabling them.
- Never commit live configuration, secrets, logs, or host-specific operational data.
