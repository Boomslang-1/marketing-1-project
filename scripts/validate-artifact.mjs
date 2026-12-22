import assert from "node:assert/strict";
import { readFileSync,existsSync } from "node:fs";
import worker from "../dist/server/index.js";
if(existsSync("dist/.openai/hosting.json")) JSON.parse(readFileSync("dist/.openai/hosting.json","utf8"));
assert.equal(typeof worker.fetch,"function");
assert.equal(typeof worker.scheduled,"function");
console.log("Artifact exports a Worker and scheduled maintenance.");
