import { readFile } from "node:fs/promises";
import { verifyWorker, workerFiles } from "./worker-config.mjs";

const phase = process.argv[2];
const { source, built } = workerFiles(phase);
const read = async file => JSON.parse(await readFile(file, "utf8"));
verifyWorker(phase === "offline" ? "production" : phase, await read(source));
verifyWorker(phase, await read(built), true);
console.log("Verified Worker source and build for", phase);
