# Contributing to Server Dashboard

Thank you for your interest in contributing to Server Dashboard. Contributions of all sizes are welcome, including bug reports, documentation improvements, tests, accessibility fixes and feature proposals.

## Before you start

- Check the [open issues](https://github.com/ismailfazal/server-dashboard/issues) to see whether the work is already being discussed.
- For a significant change, open an issue first to discuss the proposed approach.
- Keep changes focused. Submit separate pull requests for unrelated fixes.
- Do not include credentials, access tokens, private keys, live configuration files, server addresses or other sensitive operational data.

## Development setup

You need:
- Ubuntu or Debian, or another compatible development environment.
- Git.
- The Rust toolchain specified in rust-toolchain.toml.
- Cargo and the system build dependencies required by Rust crates.

Clone the repository:

```bash
git clone https://github.com/ismailfazal/server-dashboard.git
cd server-dashboard
```

Build and check the Rust backend:

```bash
cd rust-backend
cargo check --locked
cargo build --locked --release
```

The frontend is in frontend/index.html. Keep the interface responsive and test changes at both mobile and desktop widths.

## Code and documentation guidelines

- Follow the existing project structure and coding style.
- Prefer clear, maintainable changes over unnecessary complexity.
- Add or update tests when changing application behaviour.
- Update the README and relevant documentation when configuration, installation, features or security behaviour changes.
- Keep examples safe to copy. Use placeholders for domains, credentials and environment-specific values.
- Do not weaken authentication, authorization, request validation or other security controls to make a change easier.
- Do not add dependencies without a clear need. Explain new dependencies in the pull request.

## Pull request process

1. Create a branch from the latest main branch.
2. Make your changes and keep commits focused.
3. Run the relevant checks and build before submitting.
4. Update documentation where needed.
5. Open a pull request against main.
6. Describe the problem, the solution, testing performed and any configuration or deployment impact.
7. Include screenshots for user-interface changes when useful. Remove private information from screenshots.

A pull request may require changes before it can be merged. Please respond to review feedback and keep the discussion constructive.

## Reporting bugs

Open a [GitHub issue](https://github.com/ismailfazal/server-dashboard/issues) for bugs that do not involve a security vulnerability. Include:
- The affected version and operating system.
- The steps needed to reproduce the issue.
- Expected and actual behaviour.
- Relevant, sanitised logs or screenshots.

For security vulnerabilities, do not open a public issue. Follow the private reporting instructions in [SECURITY.md](SECURITY.md).

## License

By submitting a contribution, you agree that it will be released under the project's [MIT License](LICENSE). You confirm that you have the right to submit the contribution under these terms.

## Code of conduct

Be respectful, constructive and considerate. Harassment, discrimination, personal attacks and abusive behaviour are not acceptable. Project maintainers may moderate discussions and contributions to keep the community welcoming and productive.

Thank you for helping improve Server Dashboard.