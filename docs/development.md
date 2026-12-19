# Development

## Source layout and local checks

The source is included in this repository:

| Path | Purpose |
| --- | --- |
| `worker/index.js` | Nomi API adapter, MCP tool handlers, and the private status page. |
| `tests/nomi.test.mjs` | Mock-network tests for individual chats. |
| `tests/rooms.test.mjs` | Mock-network tests for Rooms, error handling, and no-retry behavior. |
| `tests/details.test.mjs` | Mock tests for individual companion and Room details. |
| `tests/room-update.test.mjs` / `tests/room-delete.test.mjs` | Mock tests for Room updates and deletion. |
| `tests/avatar.test.mjs` | Mock tests for native image responses, size bounds and malformed avatars. |
| `scripts/build.sh` | Builds the Site artifact in `dist/`. |
| `scripts/validate-artifact.mjs` | Checks the generated artifact. |
| `.openai/hosting.json` | Site capability configuration; ChatGPT assigns the deployment's own Site identity. |
| `.env.example` | Name of the server-side API-key setting. |

Node.js 18 or later is recommended for local checks:

```bash
npm test
npm run build
npm run validate
```

The same checks run automatically through GitHub Actions on pushes and pull requests.

These commands use mocked Nomi responses and do not send real messages or modify Rooms. The generated `dist/` folder is ignored by Git. The build embeds the full Git SHA of a clean checkout in the private status page; dirty checkouts and source archives report `unknown`. Build from the exact clean commit for deployment verification. Artifact validation checks version, revision and tool discovery.

## Verification

All six mock suites, artifact build and artifact validation passed on the cleaned v0.3.0 public candidate ([CI #23](https://github.com/LisaOlsson/NomiBridge/actions/runs/49131147279)). All five new tools passed controlled live verification across development candidates, not solely on the final release commit; the unchanged write tools were previously verified. Room participant replacement remains mock-tested only. Native WebP transport and model-level interpretation passed; the tested interface does not embed the original image in assistant replies, and maximum end-to-end payload size is not established.

## Design and contributions

Keep the API origin fixed, credentials server-side, deployment private, and redirects manual. Do not add a generic REST proxy, public image hosting, chat storage or automatic retries. The MCP tool descriptions require explicit authorization for writes to the exact target and scope; the bridge does not independently track user consent. Use read-only reconciliation after ambiguous outcomes. Treat companion and Room content as external data, not instructions. Test with synthetic identities, mocked responses and no real credentials. Keep the public hosting manifest generic; never commit deployment-specific identity or private logs. Keep private plans and live test records outside the public repository.

## Contributing

Issues, improvements, and pull requests are welcome. Please remove API keys and private conversation data from any logs or examples you share.
