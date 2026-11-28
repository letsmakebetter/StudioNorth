# Studio North — Security Baseline

## Identity and authorization

- Use server-maintained identity and session state.
- Never accept a role or actor identity from a mutation request as proof of authorization.
- Check role and workspace membership at the server boundary.
- An Observer must be rejected by mutation handlers, even if a request bypasses the UI.
- Return only records the current user is authorized to access.

## Input and database safety

- Validate mutation inputs with Zod on the server.
- Use Prisma queries and parameterized database operations.
- Enforce relational integrity with database constraints.
- Use a transaction for task status changes and their activity events.
- Do not expose stack traces, connection strings or secrets to clients.

## Secrets

- Keep database credentials in local environment configuration.
- Commit only placeholder values in .env.example.
- Never commit .env, .env.local or real credentials.
- Use a database account with only the privileges required by the application.

## Errors and logging

- Give users clear, non-sensitive error messages.
- Do not report a save as successful unless it actually succeeded.
- Avoid recording passwords, session tokens or other secrets in logs.

## Public release gate

- The classroom accounts and shared demo password are for local development only. Demo sign-in and demo seeding fail closed when `NODE_ENV=production`.
- The current project does not have production account creation/invitations, password reset, account recovery, or persistent rate limiting. Do not deploy it as a public service until those flows and a real identity lifecycle are implemented and reviewed.
- Set a unique `SESSION_SECRET` of at least 32 characters in every environment. Never reuse the example value.
- Configure HTTPS at the deployment edge. The session cookie is HTTP-only, SameSite=Lax, and secure in production.
- The app sets baseline browser protections (content-type sniffing, framing, referrer, and browser feature policies). A deployment-specific Content Security Policy and HTTPS policy still need to be designed and verified before launch.

## Review boundary

This baseline is a source review and local behavior check, not a penetration test or a production security certification. No automated attack scanner or load test has been run.

## Dependency audit — 19 October 2026

The initial full npm audit reported five high-severity findings
in the development dependency tree, involving braces@3.0.3 through
the ESLint dependency chain. The production-only audit reported
zero vulnerabilities.

The upstream advisory currently lists no patched braces release.
Do not use npm audit fix --force to downgrade unrelated framework
packages. Re-run the full audit after dependency changes and review
the advisory for an upstream fix.
