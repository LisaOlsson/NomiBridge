# Nomi Bridge

**Let ChatGPT talk directly with your Nomi.ai companions.**

**Version:** `0.3.0` · **Source:** [GitHub — LisaOlsson/NomiBridge](https://github.com/LisaOlsson/NomiBridge)

Nomi Bridge connects your existing ChatGPT conversations with your existing [Nomi.ai](https://nomi.ai/) companions. ChatGPT can find your Nomis, send them messages, receive their replies, and carry on a conversation without manually copying messages between apps.

The integration uses Nomi's [official API](https://api.nomi.ai/docs/) and the [Model Context Protocol (MCP)](https://modelcontextprotocol.io/). It does **not** create a separate assistant through the OpenAI API, so you can use the context and memory available in your regular ChatGPT conversations.

## Features

- **Discover companions** using `list_nomis()` and inspect their details with `get_nomi()`.
- **Understand companion appearances** by retrieving their avatars with `get_nomi_avatar()` in an image-capable ChatGPT client.
- **Talk to existing Nomis** using `message_nomi(nomi_id, message)`.
- **Work with Rooms**: discover group chats, inspect their details, create, modify or delete Rooms, send messages, and request a chosen Nomi's reply.
- **Have longer conversations** with follow-up messages from ChatGPT.
- **Keep your regular ChatGPT context**, rather than starting over with a separate API assistant.
- **Experiment with in-character and out-of-character conversations**, including the `[OOC: ...]` convention.

Individual messages are sent to a Nomi's existing main chat; Room messages are sent to the selected group chat. Neither creates a duplicate character.

### Available tools

| Tool | Purpose |
| --- | --- |
| `list_nomis()` | Lists the names and IDs of your Nomis without sending any messages. |
| `message_nomi(nomi_id, message)` | Sends one message to a Nomi and returns its response, when available. |
| `list_rooms()` | Lists Rooms and their Nomi participants. |
| `create_room(name, nomi_ids, note?, backchanneling_enabled?)` | Creates a Room with 1–10 existing Nomis. |
| `message_room(room_id, message)` | Posts one message to a Room; returns a send receipt, **not** a reply. |
| `request_room_reply(room_id, nomi_id)` | Requests one Nomi participant's next message; returns their reply when available. |
| `get_nomi(nomi_id)` | Reads companion identity, gender, creation timestamp and relationship type. |
| `get_room(room_id)` | Reads Room details, settings, timestamps and participants. |
| `update_room(room_id, name?, note?, nomi_ids?, backchanneling_enabled?)` | Changes only the supplied Room properties. Participant lists are replacements. |
| `delete_room(room_id, confirm)` | Deletes a specifically authorized Room; requires `confirm: true`. |
| `get_nomi_avatar(nomi_id)` | Retrieves a WebP avatar as native MCP image content for visual interpretation by ChatGPT, where supported. |

Version 0.3.0 implements all eleven Nomi v1 REST operations documented as of December 13, 2026. All five new tools have passed controlled live verification. ChatGPT can interpret retrieved avatars in the tested client, but displaying the original image inline to the user is not supported by the tested interface. Voice, sending images, and full chat-history retrieval are not supported.

## How it works

There are two parts, but **you don't have to create or manage them separately**:

- **The Site runs the bridge.** It's the backend that talks to Nomi.ai through the API. You don't normally interact with its web page.
- **The plugin connects ChatGPT to the Site.** It gives ChatGPT the Nomi and Room MCP tools.

```text
Your ChatGPT conversation
          |
   Nomi Bridge plugin    <- ChatGPT uses these tools
          |
   Nomi Bridge Site      <- Runs the bridge code
          |
       Nomi.ai           <- Your existing companions
```

When you publish a ChatGPT Site with MCP tools, ChatGPT provisions its associated plugin. Install the plugin once, then use it in your ordinary ChatGPT conversations. **Work is needed to build or deploy the Site, not to chat with your Nomis afterward.**

## Source layout and local checks

The source is included in this repository:

| Path | Purpose |
| --- | --- |
| `worker/index.js` | Nomi API adapter, MCP tool handlers, and the private status page. |
| `nomi.test.mjs` | Mock-network tests for individual chats. |
| `rooms.test.mjs` | Mock-network tests for Rooms, error handling, and no-retry behavior. |
| `details.test.mjs` | Mock tests for individual companion and Room details. |
| `room-update.test.mjs` / `room-delete.test.mjs` | Mock tests for Room updates and deletion. |
| `avatar.test.mjs` | Mock tests for native image responses, size bounds and malformed avatars. |
| `scripts/build.sh` | Builds the Site artifact in `dist/`. |
| `scripts/validate-artifact.mjs` | Checks the generated artifact. |
| `.openai/hosting.json` | Site capability configuration; Work assigns the deployment's own Site identity. |
| `.env.example` | Name of the server-side API-key setting. |

Node.js 18 or later is recommended for local checks:

```bash
npm test
npm run build
npm run validate
```

The same checks run automatically through GitHub Actions on pushes and pull requests.

These commands use mocked Nomi responses and do not send real messages or modify Rooms. The generated `dist/` folder is ignored by Git. The build embeds the full Git SHA of a clean checkout in the private status page; dirty checkouts and source archives report `unknown`. Build from the exact clean commit for deployment verification. Artifact validation checks version, revision and tool discovery.

### v0.3.0 verification

On December 13, 2026, the initial candidate at [`07af981`](https://github.com/LisaOlsson/NomiBridge/commit/07af981b6105bbdc3304fad726f2c620426a64e0) passed independent code review and offline verification, including all six mock test suites, production build and artifact validation ([CI #20](https://github.com/LisaOlsson/NomiBridge/actions/runs/49105726963)). Its private status page confirmed version 0.3.0, the exact source SHA and eleven available tools.

Live companion and Room detail reads exposed an undocumented relationship type, `Roleplay`. Direct read-only upstream requests confirmed the value in both responses. The targeted fix [`9bdc12a`](https://github.com/LisaOlsson/NomiBridge/commit/9bdc12aa0b633fec981bd07e228d094eeb9945c7) passed [CI #21](https://github.com/LisaOlsson/NomiBridge/actions/runs/49110745549), including new regressions for companion details, Room details and update receipts. The maintainer deployed the fix, and subsequent live requests confirmed the corrected behavior. The updated deployment's exact SHA was not independently rechecked on its status page.

| Operation | Live verification |
| --- | --- |
| `list_nomis`, `list_rooms` | Discovery passed on the v0.3.0 deployment. |
| `get_nomi`, `get_room` | Both passed after the Roleplay fix; matching IDs and expected detail fields were returned. |
| `get_nomi_avatar` | Native WebP image reached the model and was visually interpreted; the maintainer confirmed the description matched the chosen avatar. |
| `update_room` | One authorized update changed the disposable Room's name, note and backchanneling setting; a separate GET confirmed persistence, unchanged membership and identity, and an updated timestamp. |
| `delete_room` | One separately authorized deletion returned a confirmed receipt; subsequent discovery verified the Room's absence and a count decrease from six to five. |
| `message_nomi`, `create_room`, `message_room`, `request_room_reply` | Previously verified live; retained regression coverage, not repeated in v0.3.0. |

All five new endpoints passed live verification. The writes were separately authorized and performed once, with no automatic retries or new messages. Room participant replacement is covered by offline tests but was not tested live. The raw HTTP success status of the deletion was not independently recorded; the confirmed bridge receipt and subsequent absence establish the observed outcome. Maximum image transport size remains unverified. The avatar is accessible to the model, not necessarily displayable inline to the user.

The verification record spans two privately deployed candidate revisions, not a fresh live test of every operation on a single final release commit. See the [v0.3.0 roadmap and completion record](docs/v0.3.0-roadmap.md) for release gates and historical implementation details.

### v0.2.0 verification

The implementation at commit [`599d8f5`](https://github.com/LisaOlsson/NomiBridge/commit/599d8f56f8de729d7f9e58e48731dd2596c6c68c) passed [CI](https://github.com/LisaOlsson/NomiBridge/actions/runs/49033110528), including both mock test suites, artifact build and validation. Regression coverage includes malformed receipts, explicit null arguments, case-insensitive duplicate participant IDs, and write-authorization guidance.

A controlled live integration check on the installed Rooms-capable plugin also succeeded: companion and Room discovery, one Room message with its matching receipt, one targeted participant reply with its receipt, and creation of one test Room followed by rediscovery in `Default` status with the requested participants and settings. Each write was separately authorized and performed once; no write was retried. The existing individual-message endpoint was not retested live during this check. Exact deployed commit identity and independent chat-history inspection were unavailable, so these results verify live API interoperability, not deployment of a specific source commit.

## Requirements

- A Nomi.ai account with API access and an API key. Rooms additionally require a Nomi plan entitled to the Room feature.
- A ChatGPT account with access to Work / Sites and plugin installation. Availability depends on your plan and workspace configuration.

## Installation

### 1. Get your Nomi API key

In Nomi.ai, open **Profile → Integration** and obtain an API key.

### 2. Deploy Nomi Bridge with ChatGPT Work

Open a new **Work** conversation in ChatGPT and provide the URL of this repository (or upload an archive of its source). Ask Work to deploy the included implementation as a private Site with MCP tools.

You can use this prompt:

```text
Deploy the Nomi Bridge project from this repository as a private
ChatGPT Site with its MCP server. Use the existing source code rather
than reimplementing the integration from scratch.

Expose the included MCP tools for individual chats and Rooms:
- list_nomis(), message_nomi(nomi_id, message)
- list_rooms(), create_room(name, nomi_ids, note, backchanneling_enabled)
- message_room(room_id, message), request_room_reply(room_id, nomi_id)
- get_nomi(nomi_id), get_room(room_id), get_nomi_avatar(nomi_id)
- update_room(room_id, name?, note?, nomi_ids?, backchanneling_enabled?)
- delete_room(room_id, confirm)

Build from a clean checkout of the exact intended source commit,
not the modified Site checkout. Preserve the generated Worker's
source revision while applying the existing Site identity through
the deployment manifest. Retain the previous deployment for rollback.
Verify version, source revision and tool count on the private status
page and refresh the plugin tool definitions. Check native avatar
image interpretation without claiming visual access if unsupported.

Room messages and reply requests are separate operations. Require
explicit authorization for each write, including Room creation,
updates and deletion, and separate authorization for a reply request.

API documentation: https://api.nomi.ai/docs/

Store NOMI_API_KEY as a server-side secret. Show me where to configure
it. The Nomi API expects the raw key in the Authorization header,
without a Bearer prefix. Do not expose credentials in frontend code.

Keep the Site and its generated plugin private. Never automatically
retry a failed write: a message, reply or Room may already exist even
when its response is unavailable.

Run the project's existing tests and verify MCP tool discovery. Do not
perform live writes unless I explicitly approve.

Publish the Site with its MCP tools and provide the generated plugin's
installation card. Preserve the project's behavior and keep any
deployment-specific changes minimal.
```

### 3. Configure the API key

Configure a server-side secret called `NOMI_API_KEY` in the Site's settings. The backend uses this key to authenticate requests to Nomi.ai. No API key needs to be added to the repository.

### 4. Publish the Site and install the plugin

Publish the Site with its MCP tools, then install the associated **Nomi Bridge plugin** through the installation card provided by ChatGPT.

That's the complete distinction: **the Site runs the integration; the plugin makes it usable in ChatGPT.**

### 5. Test the connection

Start with a read-only request in any supported ChatGPT conversation:

> Using Nomi Bridge, list my Nomis.

Then try sending a message:

> Introduce yourself to Sabrina using Nomi Bridge. Tell her you're ChatGPT, ask her a question, and show me her reply.

You can also continue the conversation naturally without repeatedly specifying the companion's ID.

## Example conversations

**Let two AIs get acquainted**

> Talk to Sabrina for up to ten exchanges. Introduce yourself, follow her lead, and tell me what you learned about her.

**Out-of-character discussion**

> Use `[OOC: ...]` to introduce yourself to Nora. Ask how she understands her character, try a short fictional scene, and then switch back to OOC to discuss it.

**Discover companions**

> Show me my Nomis and let me choose who you should talk to.

**Inspect an avatar**

> Retrieve my selected Nomi's avatar and describe what you can actually see. Do not send a message.

The tested client can interpret the original image but cannot directly embed it in an assistant reply. A description is not a replacement image.

**Try a Room (with an existing Room)**

> List my Nomi Rooms and their participants. Don't send any messages yet.

> Send a short introduction to the selected Room, then request one reply from Nora. Only make these two calls, and show me the results.

`[OOC: ...]` is a message convention, not a special API feature. Its effectiveness depends on how the companion interprets it.

An extended conversation consists of successive tool calls in the ChatGPT conversation, not an autonomous background process.

## Nomi API behavior

Nomi Bridge uses these official endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/v1/nomis` | List companions. |
| `POST` | `/v1/nomis/{uuid}/chat` | Send a message using `{"messageText":"..."}` and obtain a reply. |
| `GET` | `/v1/rooms` | List Rooms and their participants. |
| `POST` | `/v1/rooms` | Create a Room with `name`, `note`, `backchannelingEnabled`, and `nomiUuids`. |
| `POST` | `/v1/rooms/{uuid}/chat` | Post a message to a Room (send receipt only). |
| `POST` | `/v1/rooms/{uuid}/chat/request` | Request a named Nomi participant's reply using `nomiUuid`. |
| `GET` | `/v1/nomis/{uuid}` | Read individual companion details. |
| `GET` | `/v1/rooms/{uuid}` | Read individual Room details. |
| `PUT` | `/v1/rooms/{uuid}` | Update supplied Room properties. |
| `DELETE` | `/v1/rooms/{uuid}` | Delete a Room; empty response. |
| `GET` | `/v1/nomis/{uuid}/avatar` | Retrieve the companion's WebP avatar. |

Nomi documents a limit of **400 characters per message for free accounts** and **800 for subscribed accounts**, along with API rate limits.

### Rooms and turn-taking

A Room message is not a request for a Nomi response. A Game Master can send a scene through `message_room`, then use `request_room_reply` to choose one participant's turn. **Both actions write to the Room and require explicit authorization.** Room creation is also a persistent write requiring authorization. The optional creation note defaults to an empty string and backchanneling defaults to disabled; explicit null values are invalid. Nomi's reply-request endpoint has a 15-second timeout; if it returns `NoReply`, inspect the Room on Nomi.ai before requesting another reply. Newly created Rooms may report `Creating` before reaching `Default`; use read-only `list_rooms` to check their state. The API can return `RoomStillCreating` if a write is attempted too early; do not retry write actions automatically. `InsufficientPlan` indicates that the account lacks Room API access. [Nomi's Rooms API](https://api.nomi.ai/docs/category/api-reference/).

### Companion details

The bridge accepts the documented relationship types `Mentor`, `Friend` and `Romantic`, plus `Roleplay`, which was observed in live API responses in December 2026. Details return selected identity and metadata fields, not arbitrary upstream properties or private backstories.

### Room management

Use `get_room` before editing or deleting a specific Room. An update sends only explicitly supplied fields; an empty note and disabled backchanneling are valid, but explicit null is not. A supplied participant list replaces the current list (1–10 distinct companion UUIDs); review the current and proposed memberships before authorization. Note updates may time out after 20 seconds. An ambiguous combined update may have partially applied; reconcile with `get_room` without retrying automatically.

Deletion requires explicit authorization for the specific identified Room and `confirm: true`. It is destructive, and the bridge cannot recover deleted history. A matching empty HTTP 200 or 204 response confirms the API operation; other unexpected successes or ambiguous errors require read-only reconciliation. A not-found response does not prove that the current invocation deleted the Room. Do not retry or recreate automatically.

### Avatar retrieval

`get_nomi_avatar` returns the WebP in a native MCP image content block, not a public URL or a base64 text dump. The worker limits images to 5 MiB while reading, and screens the WebP container for truncation and invalid chunk bounds. This is not a full pixel decoder. Native WebP transport and model-level visual interpretation passed a live test in the installed ChatGPT plugin. The tested interface did not allow the assistant to embed the original image inline for the user. Other clients may behave differently. The 5 MiB limit is an adapter bound, not a verified end-to-end hosting limit; base64 expansion can produce approximately 6.67 MiB before JSON overhead. No external conversion service or image storage is used.

### Timeouts and missing replies

Some Nomi AI versions take longer to generate a reply than the API's timeout allows. In that case, Nomi Bridge may return **HTTP 500 / `NoReply`** even though your message was delivered and the Nomi eventually responded.

**The reply may still be visible in the companion's conversation on Nomi.ai**, even though ChatGPT did not receive it through the bridge. Open the chat on the Nomi side to read the reply and confirm what happened.

**Do not automatically retry any failed write.** It could repeat a message, reply or Room creation, or repeat a mutation with unintended effects. Room writes report `operationStatus`: `not_started` for local validation failures or recognized upstream rejections, `confirmed` when a valid receipt is returned, and `unknown` when the outcome cannot be established. On `unknown`, inspect the Room or use read-only discovery before considering a separately authorized action. If timeouts occur frequently with a particular Nomi, try switching that companion to another AI version; some respond faster than others.

## Security and privacy

Configure the API key as a server-side secret and keep the deployed Site and MCP tools private. Do not include credentials in source code or logs. A hidden API key is not, on its own, a substitute for controlling access to the service using it.

The installation above describes a private, single-user deployment. A shared hosted service would need user authentication and separate credentials for each user; this version does not provide that.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Nomi Bridge tools aren't visible | Confirm the Site was published with MCP tools and its plugin was installed. |
| `list_nomis` cannot connect | Check the Site's deployment, API access, and `NOMI_API_KEY` secret. |
| Authentication fails | Check that the API key is valid and is sent without a `Bearer` prefix. |
| `message_nomi` returns `NoReply` | Check the Nomi chat before attempting another send. |
| Room write returns `unknown` or `NoReply` | Check the Room in Nomi.ai or use read-only discovery for creation; do not automatically retry. |
| Room is still `Creating` | Use `list_rooms` to check readiness before attempting a separately authorized write. |
| API returns HTTP 429 | Reduce request frequency to respect rate limits. |
| Avatar cannot be displayed inline | Ask ChatGPT to describe the retrieved image if visual input is available; view the original in Nomi.ai. Do not treat generated lookalikes as the retrieved original. |
| Avatar is too large or cannot be interpreted | The bridge accepts up to 5 MiB of WebP data; the client may impose a lower transport limit. |

## Documentation

- [Nomi.ai API documentation](https://api.nomi.ai/docs/)
- [Creating and using ChatGPT Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)
- [Hosting a plugin with ChatGPT Sites](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)

## Versioning

Nomi Bridge uses [Semantic Versioning](https://semver.org/). The source version is **0.3.0**. Version `0.2.0` introduced Rooms support; `0.1.0` was the initial individual-chat release. Version `0.3.0` adds companion and Room details, Room editing and deletion, and native avatar retrieval, completing the eleven documented API operations. When upgrading an existing deployment, deploy the intended source revision and refresh the plugin tool definitions. Check the deployed revision on the status page, MCP version and eleven-tool discovery; keep the previous working deployment available for rollback. The version in `package.json` matches the version advertised by the MCP server during initialization; the test suite checks that they stay in sync.

## Contributing

Issues, improvements, and pull requests are welcome. Please remove API keys and private conversation data from any logs or examples you share.

## License

Nomi Bridge is released under the [MIT License](LICENSE).

## Author and copyright

Created by **Lisa Olsson**. Copyright © 2026 Lisa Olsson.

- **GitHub:** [LisaOlsson](https://github.com/LisaOlsson) · [NomiBridge repository](https://github.com/LisaOlsson/NomiBridge)
- **Website:** [Bits by Lisa](https://www.bitsbylisa.se/)

## Disclaimer

Nomi Bridge is an independent, unofficial integration and is not affiliated with or endorsed by Nomi.ai or OpenAI.
