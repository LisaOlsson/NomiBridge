# Installation and upgrades

## Requirements

- A Nomi.ai account with API access and an API key. Rooms additionally require a Nomi plan entitled to the Room feature.
- A ChatGPT account with access to Sites and plugin creation and installation. Availability depends on your plan and workspace configuration.

## Installation

### 1. Get your Nomi API key

In Nomi.ai, open **Profile → Integration** and obtain an API key.

### 2. Deploy Nomi Bridge with ChatGPT

Open a new conversation in ChatGPT and provide the URL of this repository (or upload an archive of its source). If your interface still has a separate Work mode, use it. Ask ChatGPT to deploy the included implementation as a private Site with MCP tools.

You can use this prompt:

```text
Deploy the Nomi Bridge project from this repository as a private
ChatGPT Site with its MCP server. Use the existing source code rather
than reimplementing the integration from scratch.

Expose the included MCP tools for individual chats and Rooms:
- list_nomis(), message_nomi(nomi_id, message)
- list_rooms(), create_room(name, nomi_ids, note?, backchanneling_enabled?)
- message_room(room_id, message), request_room_reply(room_id, nomi_id)
- get_nomi(nomi_id), get_room(room_id), get_nomi_avatar(nomi_id)
- update_room(room_id, name?, note?, nomi_ids?, backchanneling_enabled?)
- delete_room(room_id, confirm)

Build from a clean checkout of the exact intended source commit,
not the modified Site checkout. An archive alone cannot verify a
Git source revision. When upgrading, preserve the generated Worker's
source revision while applying the existing Site identity through
the deployment manifest, and retain the previous deployment for rollback.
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

> Introduce yourself to the selected companion using Nomi Bridge. Tell her you're ChatGPT, ask her a question, and show me her reply.

You can also continue the conversation naturally without repeatedly specifying the companion's ID.

## Security and privacy

Configure the API key as a server-side secret and keep the deployed Site and MCP tools private. Do not include credentials in source code or logs. A hidden API key is not, on its own, a substitute for controlling access to the service using it. The MCP tool descriptions instruct the assistant to obtain explicit authorization for writes; the bridge does not independently track or verify user consent. Room deletion also requires the explicit `confirm: true` argument.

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

## Upgrading an existing deployment

Build the intended source revision from a clean Git checkout, preserve the existing Site/plugin identity and server-side secret, and retain the previous deployment for rollback. Apply the deployment-specific manifest only after building the application artifact; never substitute a Site deployment commit for the application source SHA. Verify the version, source revision and eleven tools on the private status page and refresh the plugin definitions.

## Documentation

- [Nomi.ai API documentation](https://api.nomi.ai/docs/)
- [Creating and using ChatGPT Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)
- [Hosting a plugin with ChatGPT Sites](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)
