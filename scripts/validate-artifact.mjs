import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const workerPath = resolve(projectRoot, "dist/server/index.js");
const manifestPath = resolve(projectRoot, "dist/.openai/hosting.json");

const [source, manifest] = await Promise.all([
  readFile(workerPath, "utf8"),
  readFile(manifestPath, "utf8"),
]);
JSON.parse(manifest);

// A data URL forces ESM parsing even though the generated output has no package.json.
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const workerModule = await import(moduleUrl);
assert.equal(
  typeof workerModule.default?.fetch,
  "function",
  `${pathToFileURL(workerPath)} must export default.fetch`,
);

const pkg = JSON.parse(await readFile(resolve(projectRoot, "package.json"), "utf8"));
let expectedRevision = "unknown";
try {
  const git = (...args) => execFileSync("git", ["-C", projectRoot, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  if (git("rev-parse", "--show-toplevel") === projectRoot && !git("status", "--porcelain", "--untracked-files=normal")) {
    const head = git("rev-parse", "--verify", "HEAD");
    if (/^[0-9a-f]{40}$/.test(head)) expectedRevision = head;
  }
} catch { /* Archive or unavailable Git: revision remains unknown. */ }
const offline = () => { throw new Error("Artifact verification must not contact Nomi"); };
const rpc = async (method, params = {}) => {
  const response = await workerModule.handleRequest(new Request("https://bridge.test/mcp", {
    method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }), {}, offline);
  assert.equal(response.status, 200);
  return (await response.json()).result;
};
assert.equal((await rpc("initialize", { protocolVersion: "2026-07-28" })).serverInfo.version, pkg.version);
const names = (await rpc("tools/list")).tools.map(tool => tool.name);
assert.deepEqual(names, ["list_nomis", "message_nomi", "list_rooms", "create_room", "message_room", "request_room_reply",
  "get_nomi", "get_room", "update_room", "delete_room", "get_nomi_avatar"]);
const response = await workerModule.handleRequest(new Request("https://bridge.test/"), {}, offline);
assert.equal(response.status, 200);
const html = await response.text();
assert.ok(html.includes(`Version: <code>${pkg.version}</code>`));
assert.ok(html.includes(`Source revision: <code>${expectedRevision}</code>`));
assert.ok(html.includes("Nomi API tools: 11/11"));
console.log(`Artifact verified: version ${pkg.version}, revision ${expectedRevision}, 11 tools and private status page (mock/offline only)`);
