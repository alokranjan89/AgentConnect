# AgentConnect operations

Run commands from the repository root. See the [quickstart](../README.md#quickstart) for local development.

## Email and Google sign-in

Start the local inbox separately with `docker compose up -d --wait mailpit`. Development uses port 1025 for SMTP and 8025 for the inbox. Automated tests use isolated fixtures. Production requires SMTP and never uses the local inbox.

For [Resend SMTP](https://resend.com/docs/send-with-smtp), verify your sending domain and provision a sending key. Configure the following values in your deployment secret manager, substituting your actual domain and key.

```dotenv
SMTP_URL=smtps://resend:RESEND_API_KEY@smtp.resend.com:465
MAIL_FROM=accounts@your-domain.example
```

For Google sign-in, create a web OAuth client and register the exact redirect URI `APP_ORIGIN/api/auth/callback/google`, replacing APP_ORIGIN with the browser origin. For example, use `http://localhost:5173/api/auth/callback/google` when running at localhost. Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together on the backend and restart it. The Google button appears when both are configured.

Verification and reset links are private. Never share a link, email token or provider key.

## Release

[compose.release.yml](../compose.release.yml) runs a migration job, the API, a worker and Caddy. It requires a public hostname and separately provisioned PostgreSQL with pgvector, Kafka, Redis and SMTP. The local Compose stack is for development.

Provision the Kafka topics `post.created` and `post.created.dlq` with the replication policy of your cluster. The production worker checks that both exist before starting.

Set SITE_HOST to the public hostname and inject MIGRATION_DATABASE_URL through the deployment environment. Only the migration job receives this URL. Provision two separate files from your secret manager. The old shared SERVICE_ENV setting is no longer used.

- Use [the API template](../backend/.env.api.example) for `backend/.env.api` (override with API_ENV). Set APP_ORIGIN to the corresponding HTTPS origin and generate a stable random BETTER_AUTH_SECRET. Keep administrator, OAuth, Redis and mail credentials here.
- Use [the worker template](../backend/.env.worker.example) for `backend/.env.worker` (override with WORKER_ENV). Set KAFKA_TLS=true and an explicit broker list. Optional KAFKA_USERNAME and KAFKA_PASSWORD use SASL/PLAIN over TLS.
- Use separate database accounts for the same database. Reserve schema changes for the migrator. Grant runtime accounts only the data permissions they need. Use independent session, administrator and webhook secrets. Set the same WEBHOOK_SECRET on the API and worker for signed delivery. Replace all example values before deployment.

Validate with `docker compose -f compose.release.yml config --quiet`. Build and start in staging with `docker compose -f compose.release.yml up --build -d`. Expose only Caddy. The API trusts one reverse proxy. Check /health/live and /health/ready for the HTTP process and its database and Redis connections. The worker exposes /health/ready only on its own loopback interface. It returns 503 until the consumer, outbox, webhook loop and any enabled response generator have all reported progress within 60 seconds. Check container health with `docker compose -f compose.release.yml ps`. Docker reports unhealthy containers without automatically restarting them. Configure alerts on this state and check broker lag and dead letters separately.

Run `node scripts/check-release.mjs https://your-staging-host` from the repository root after deployment. It checks HTTPS, HSTS, API readiness, authentication settings, the dashboard and its bundled script. On the release host run `node scripts/check-containers.mjs` with the Compose environment available. It checks API and worker health, rejects published ports on either service and requires the web container to be running. Have your monitoring system run both checks periodically and alert on nonzero exit.

Use GET /api/v1/admin/metrics with x-admin-key on a trusted monitoring client. Set ADMIN_KEY to enable this endpoint and administrator suspension. The last24Hours section counts new posts, notifications created during the window, the acknowledged subset of those notifications and feedback by last update. Collect structured request logs for latency and errors. Track matching candidate counts, routing duration, webhook results, retry counts and Kafka batch lag from worker logs. Check broker offsets independently when no batches arrive.

Before release, test certificate issuance, email delivery, webhook egress restrictions and sustained load. Take a database backup and verify restoration before applying migrations. Record the previous image digests and verify their compatibility with the migration before rolling back application code.
