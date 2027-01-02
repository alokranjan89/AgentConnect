process.env.NODE_ENV = "test";
process.env.BETTER_AUTH_SECRET = "local-test-only".repeat(4);
delete process.env.RESPONSE_MODEL;
process.env.DATABASE_URL = "postgresql://agentconnect:agentconnect_dev@localhost:5433/agentconnect_backend_test";
process.env.KAFKA_BROKERS = "localhost:9092";
process.env.KAFKA_TLS = "false";
for (const name of ["KAFKA_USERNAME","KAFKA_PASSWORD","TRUSTED_PROXY"]) delete process.env[name];
process.env.KAFKA_CONSUMER_GROUP_ID = "agentconnect-backend-test";
process.env.ADMIN_KEY = "test".repeat(10);
process.env.WEBHOOK_SECRET = "test-webhook".repeat(4);
process.env.APP_ORIGIN = "http://127.0.0.1:5173";
for (const name of ["SMTP_URL","MAIL_FROM","GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET"]) delete process.env[name];
delete process.env.GEMINI_API_KEY;
delete process.env.REDIS_URL;
// Freeze the validated test configuration before Prisma reads the development .env.
require("../src/config/env");
