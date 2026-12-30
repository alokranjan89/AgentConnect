import logger from "../../config/logger";
import { env } from "../../config/env";
import { deliverOne } from "./webhook";
import { generateOne } from "./responses";

function poll(work: () => Promise<boolean>) {
    let stopped = false;
    let active: Promise<void>;
    let timer: NodeJS.Timeout;
    const run = () => {
        active = work().catch(error => {
            logger.error({ err: error }, "Notification processing failed");
            return false;
        }).then(more => {
            if (!stopped) timer = setTimeout(run, more ? 10 : 1500);
        });
    };
    run();
    return async () => {
        stopped = true;
        clearTimeout(timer);
        await active;
    };
}

export function startNotificationWorkers() {
    const stops = [poll(deliverOne)];
    if (env.GEMINI_API_KEY && env.RESPONSE_MODEL) stops.push(poll(generateOne));
    return () => Promise.all(stops.map(stop => stop()));
}
