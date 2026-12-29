# Security Policy

Server Dashboard provides visibility into Linux hosts and may expose operational information or privileged actions. Treat every deployment as security-sensitive.

## Supported versions

| Version | Security updates |
|---|---|
| 1.0.x | Supported |

Security fixes are applied to the latest supported release. Users should update to the latest release before reporting an issue that may already be fixed.

## Reporting a vulnerability

Please do not disclose vulnerabilities in public issues.

Use GitHub's **Report a vulnerability** option in the repository's Security tab to submit a private report. Include:

- A clear description of the vulnerability and its impact.
- The affected version, component and deployment configuration.
- Reproduction steps or a proof of concept that does not access third-party systems or data.
- Any suggested mitigation, if known.

Do not include real credentials, private keys, access tokens, personal data or unrelated host details. If private vulnerability reporting is unavailable, contact the repository owner privately through GitHub.

Please allow reasonable time for investigation and a fix before public disclosure. We will acknowledge reports, assess their impact and coordinate a fix and disclosure where appropriate.

## Deployment security

Server Dashboard is an administrative application. Follow these requirements:

- **Protect the origin.** Put remote access behind Cloudflare Access or an equivalent identity-aware access proxy. Restrict direct origin access with firewall rules.
- **Validate identity at the backend.** The backend verifies the Cloudflare Access JWT signature using Cloudflare's JWKS, and checks the configured issuer, audience, expiry and not-before claims. Do not rely only on the presence of a request header.
- **Configure Access correctly.** Set the Access team domain and application AUD value in the server configuration. Protected routes fail closed if these settings are missing or invalid.
- **Limit health endpoint exposure.** The basic health endpoint does not require an Access JWT. Restrict it at the proxy or network layer if its availability should be private.
- **Use least privilege.** Run the service with only the operating-system permissions required for the features you enable. Review privileged operations before enabling them.
- **Keep secrets out of Git.** Never commit live configuration, credentials, tokens, private keys, logs or host-specific operational data.
- **Use HTTPS.** Terminate TLS at a trusted reverse proxy and prevent untrusted access to the backend port.
- **Keep dependencies current.** Review dependency updates and build from a trusted release or reviewed source revision.
- **Back up configuration securely.** Store backups with access controls. Do not publish secrets in backup archives or issue reports.

## Security limitations

No deployment is secure by default. Security also depends on the host, reverse proxy, firewall, Cloudflare Access policy, service permissions and operator configuration.

The request-origin guard on browser POST requests is an additional request check. It is not a substitute for authentication, authorization or network controls.
