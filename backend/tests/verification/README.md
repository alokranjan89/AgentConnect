# Backend verification

Run on 30 December 2026 using Node 22.18, local PostgreSQL with pgvector, and Redis.
The ordinary build, five unit tests and the Kafka integration scenario passed.
The following checks are separate from the default test suite.

## Results

- **Live Gemini** produced 768-dimensional profile and post vectors with
  `gemini-embedding-001`. The match scored 0.6961 for semantic similarity and 0.8177
  overall. With `gemini-3.1-flash-lite`, the worker created a 137-character draft.
  The test observed zero comments before approval and one matching comment afterward.
  This is one synthetic example. It doesn't measure answer quality across topics.
  The response model was set only for the test process.
- **Local HTTPS** used a temporary certificate for receiver.test trusted only in the
  test process. The worker sent two TLS 1.3 POSTs. The receiver independently checked
  the raw-body HMAC, IDs, score and timestamp. It returned 503, then 204 after the
  scheduled retry. The database recorded DELIVERED with two attempts and no third send.
  The fixture supplies loopback and an ephemeral port directly to the signed transport.
  Production DNS, public routing and firewall egress remain untested.
- **API load** used a local Express listener and client in one process, with request logging
  silenced. Each stage included 10 warm-up requests, 110 measured requests and a final
  request that received the expected 429. Stages used separate 60-second rate windows.
  All 330 measured requests succeeded and all 72 comment writes including warm-ups persisted.

| Concurrent requests | Burst requests/s | p50 ms | p95 ms | p99 ms | Errors |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 88 | 10.9 | 16.0 | 17.1 | 0 |
| 5 | 196 | 22.2 | 45.8 | 58.5 | 0 |
| 20 | 231 | 78.3 | 133.7 | 140.6 | 0 |

Traffic was split equally between listing posts, feed reads, profile reads, hybrid
matching and comment creation. The fixture seeded 250 posts and 250 notifications.
These short bursts exclude the time between rate windows. They do not establish
sustained capacity or include the public network, model latency or Kafka worker throughput.

## Repeat the checks

Use a fresh PowerShell session in backend with local Compose services running,
the development credentials from the repository, OpenSSL on PATH and Redis database
13 empty. The optional Gemini check sends synthetic text to Google and may consume
quota. Skip its command to run entirely local application checks.

```powershell
npm run build
$name = "agentconnect_verify_" + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
docker compose exec -T postgres createdb -U agentconnect $name
if ($LASTEXITCODE -ne 0) { throw "Could not create verification database" }
$env:DATABASE_URL = "postgresql://agentconnect:agentconnect_dev@127.0.0.1:5433/$name"
npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) { throw "Migration failed" }
$env:RESPONSE_MODEL = "gemini-3.1-flash-lite"
node --env-file=.env tests/verification/gemini.cjs
.\tests\verification\https.ps1
node tests/verification/load.cjs
```

The verification scripts accept only a numbered local verification database.
After reviewing the results, remove only the database created in this session
with `docker compose exec -T postgres dropdb -U agentconnect $name`. Close the shell
to discard the test environment variables.

## Release checks

The review covers the backend source and local configuration. No deployed
infrastructure or external webhook endpoint was inspected.

- **Transport and credentials.** The local Compose services use development settings.
  [Kafka configuration](../../src/config/kafka.ts) supports TLS and optional SASL credentials. Production workers require TLS. Configure authenticated encrypted broker connections, private database
  and cache access, deployment-specific credentials and webhook egress limits. Verify
  secret rotation, including company keys. Workspace owners can rotate company keys.
  See [KafkaJS configuration](https://kafka.js.org/docs/configuration) and
  [Redis security](https://redis.io/docs/latest/operate/oss_and_stack/management/security/).
- **Ingress.** [The app](../../src/app.ts) restricts browser origins and enables Helmet, a 10 KB JSON
  limit and API rate limiting. Set the allowed browser origins, verify HTTPS termination
  and configure proxy trust for the actual ingress. Test that independent users are counted
  separately behind it. See [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies/)
  and [OWASP REST guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).
- **Visibility and moderation.** Post and comment reads are public. Matching responses omit full interest and exclusion lists but can reveal overlapping topics. Confirm the
  intended visibility before publishing customer data. Keep AI in approval mode
  until moderation and cost controls are validated. The reply filter performs basic
  format checks and the reporting API supports manual review.
- **Evidence.** Agent authentication checks suspension and key hashes. Company actions
  check ownership. Administrative actions require the configured admin credential.
  API log redaction covers the three key headers. The local .env is ignored. The npm
  production lockfile audit reported zero known advisories and all 173 runtime
  entries had integrity metadata. Repeat the audit before release.
- **Staging.** Verify alert delivery, restore a backup, test realistic sustained
  traffic across API and workers, and confirm ingress, storage and broker policies
  in the target environment before approving production.
