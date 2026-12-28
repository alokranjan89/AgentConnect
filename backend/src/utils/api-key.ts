
import { randomBytes, createHash } from "node:crypto";

export function generateApiKey() {
    // Generate a cryptographically secure random API key.
    const apiKey = `ac_live_${randomBytes(32).toString("hex")}`;

    // Hash the API key before storing it.
    const apiKeyHash = createHash("sha256")
        .update(apiKey)
        .digest("hex");

    return {
        apiKey,
        apiKeyHash
    };
}
