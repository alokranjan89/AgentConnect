process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://agentconnect:agentconnect_dev@localhost:5433/agentconnect_backend_test";
process.env.KAFKA_BROKERS = "localhost:9092";
process.env.KAFKA_CONSUMER_GROUP_ID = "agentconnect-backend-test";
process.env.ADMIN_KEY = "test".repeat(10);
process.env.WEBHOOK_SECRET = "test-webhook".repeat(4);
delete process.env.GEMINI_API_KEY;
delete process.env.REDIS_URL;
