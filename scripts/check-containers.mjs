import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const compose = fileURLToPath(new URL("../compose.release.yml", import.meta.url));
const output = execFileSync("docker", ["compose", "-f", compose, "ps", "--all", "--format", "json"],
    { encoding: "utf8", timeout: 15000 }).trim();
const rows = output.startsWith("[") ? JSON.parse(output) :
    output.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));

for (const name of ["api", "worker", "web"]) {
    const instances = rows.filter(row => row.Service === name);
    if (!instances.length) {
        console.error(`Missing service ${name}`);
        process.exitCode = 1;
    }
    for (const row of instances) {
        const healthy = row.State === "running" && (name === "web" || row.Health === "healthy");
        const published = row.Publishers?.some(port => port.PublishedPort > 0);
        if (!healthy || (name !== "web" && published)) {
            console.error(`${name} failed its health or port publication check`);
            process.exitCode = 1;
        }
    }
}
if (!process.exitCode) console.log("Release containers are running with expected service isolation");
