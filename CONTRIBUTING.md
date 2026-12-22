# Contributing to Hexguard

Thanks for helping. Keep changes small and focused.

## Setup

```bash
npm ci
cp .env.example .env   # fill in your own test bot token, never commit it
npm run dev
```

Test in your own Discord server, not in production servers.

## Workflow

1. Branch from `main` (`fix/...`, `feat/...`, `docs/...`).
2. Make a minimal diff. Code lives in `src/`, docs in `docs/`.
3. Run before pushing:
   ```bash
   npm run typecheck && npm run lint && npm test && npm run build
   ```
4. Open a pull request using the template. CI (tests, CodeQL, gitleaks) must be green.
5. A maintainer reviews it. Security-sensitive changes get an extra review.

## Rules

- No secrets, tokens, or keys in code, issues, or PRs.
- Supabase migrations need maintainer approval before merging.
- Update `CHANGELOG.md` for user-facing changes.
- Security issues: do not open a public issue, follow [SECURITY.md](SECURITY.md).

By contributing you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
