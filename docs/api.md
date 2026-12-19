# API reference

## Available tools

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

Version 0.3.0 implements all eleven Nomi v1 REST operations documented as of December 13, 2026. All five new tools passed controlled live verification across development candidates. ChatGPT can interpret retrieved avatars in the tested client, but displaying the original image inline to the user is not supported by the tested interface. Voice, sending images, and full chat-history retrieval are not supported.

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

Nomi documents a limit of **400 characters per individual message for free accounts** and **800 for subscribed accounts**. Room messages have an 800-character limit. API rate limits also apply.

### Rooms and turn-taking

A Room message is not a request for a Nomi response. A Game Master can send a scene through `message_room`, then use `request_room_reply` to choose one participant's turn. **Both actions write to the Room and require explicit authorization.** Room creation is also a persistent write requiring authorization. Room names must contain 1–100 characters, and notes may contain up to 1,000 characters, for both creation and updates. The optional creation note defaults to an empty string and backchanneling defaults to disabled; explicit null values are invalid. Nomi's reply-request endpoint has a 15-second timeout; if it returns `NoReply`, inspect the Room on Nomi.ai before requesting another reply. Newly created Rooms may report `Creating` before reaching `Default`; use read-only `list_rooms` to check their state. The API can return `RoomStillCreating` if a write is attempted too early; do not retry write actions automatically. `InsufficientPlan` indicates that the account lacks Room API access. [Nomi's Rooms API](https://api.nomi.ai/docs/category/api-reference/).

### Companion details

The bridge accepts the documented relationship types `Mentor`, `Friend` and `Romantic`, plus `Roleplay`, which was observed in live API responses in December 2026. Details return selected identity and metadata fields, not arbitrary upstream properties or private backstories.

### Room management

Use `get_room` before editing or deleting a specific Room. An update requires at least one property and sends only explicitly supplied fields; an empty note and disabled backchanneling are valid, but explicit null is not. A supplied participant list replaces the current list (1–10 distinct companion UUIDs); review the current and proposed memberships before authorization. Note updates may time out after 20 seconds. An ambiguous combined update may have partially applied; reconcile with `get_room` without retrying automatically.

The MCP tool descriptions instruct the assistant to obtain explicit authorization for each write; the bridge does not independently track user consent. Deletion also requires the argument `confirm: true`. It is destructive, and the bridge cannot recover deleted history. A matching empty HTTP 200 or 204 response confirms the API operation; other unexpected successes or ambiguous errors require read-only reconciliation. A not-found response does not prove that the current invocation deleted the Room. Do not retry or recreate automatically.

### Avatar retrieval

`get_nomi_avatar` returns the WebP in a native MCP image content block, not a public URL or a base64 text dump. The worker limits images to 5 MiB while reading, and screens the WebP container for truncation and invalid chunk bounds. This is not a full pixel decoder. Native WebP transport and model-level visual interpretation passed a live test in the installed ChatGPT plugin. The tested interface did not allow the assistant to embed the original image inline for the user. Other clients may behave differently. The 5 MiB limit is an adapter bound, not a verified end-to-end hosting limit; base64 expansion can produce approximately 6.67 MiB before JSON overhead. No external conversion service or image storage is used.

### Timeouts and missing replies

Some Nomi AI versions take longer to generate a reply than the API's timeout allows. In that case, Nomi Bridge may return **HTTP 500 / `NoReply`** even though your message was delivered and the Nomi eventually responded.

**The reply may still be visible in the companion's conversation on Nomi.ai**, even though ChatGPT did not receive it through the bridge. Open the chat on the Nomi side to read the reply and confirm what happened.

**Do not automatically retry any failed write.** It could repeat a message, reply or Room creation, or repeat a mutation with unintended effects. Room write errors report `operationStatus`: `not_started` for local validation failures or recognized upstream rejections, `confirmed` when a valid receipt is returned, and `unknown` when the outcome cannot be established. On `unknown`, inspect the Room or use read-only discovery before considering a separately authorized action. If timeouts occur frequently with a particular Nomi, try switching that companion to another AI version; some respond faster than others.
