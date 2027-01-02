import { recordProgress } from "../../events/worker-health";
import logger from "../../config/logger";
import { env } from "../../config/env";
import { deliverOne } from "./webhook";
import { generateOne } from "./responses";

function poll(component: "webhooks" | "responses", work: () => Promise<boolean>) {
    let stopped = false;
    let active: Promise<void>;
    let timer: NodeJS.Timeout;
    const run = () => {
        active = work().then(more => {
            recordProgress(component);
            return more;
        }).catch(error => {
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
    const stops = [poll("webhooks", deliverOne)];
    if (env.GEMINI_API_KEY && env.RESPONSE_MODEL) stops.push(poll("responses", generateOne));
    return () => Promise.all(stops.map(stop => stop()));
}
