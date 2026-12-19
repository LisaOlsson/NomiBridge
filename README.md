# Nomi Bridge

**Let ChatGPT talk directly with your Nomi.ai companions.**

**Version:** `0.3.0` · **License:** MIT

Nomi Bridge connects your existing ChatGPT conversations to your existing [Nomi.ai](https://nomi.ai/) companions through the [official Nomi API](https://api.nomi.ai/docs/) and [Model Context Protocol (MCP)](https://modelcontextprotocol.io/). It runs as a private ChatGPT Site with an associated plugin; it does not require a separate OpenAI API assistant.

## Features

- Discover companions, inspect their details and exchange individual messages.
- Retrieve avatars as native image content for ChatGPT to interpret in a supported client.
- Discover, inspect, create, update and delete Rooms.
- Post Room messages and request a selected participant's reply separately.

Version 0.3.0 implements all eleven documented Nomi v1 REST operations as of December 13, 2026. All five new endpoints passed controlled live verification across development candidates.

## Quick start

1. Obtain your Nomi API key from **Profile → Integration** in Nomi.ai.
2. In ChatGPT, provide this repository and ask ChatGPT to deploy its existing implementation as a private Site with MCP tools. If your interface still has a separate Work mode, use it.
3. Configure `NOMI_API_KEY` as a server-side secret. Do not paste it into source files or frontend code.
4. Publish the private Site and install its associated plugin.
5. In an ordinary ChatGPT conversation, ask: “Using Nomi Bridge, list my Nomis.”

You need a Nomi account with API access and a ChatGPT account with access to Sites and plugin creation and installation. Rooms additionally require an entitled Nomi plan. Availability depends on your accounts and workspace configuration.

See the [installation guide](docs/installation.md) for the full Work prompt, privacy requirements and upgrade instructions.

## Example requests

> List my Nomis and let me choose one to talk to.

> Introduce yourself to the companion I selected, ask one question and show me the reply.

> Retrieve my selected Nomi's avatar and describe what you actually see. Do not send a message.

> List my Rooms and their participants. Don't send any messages yet.

> Post one short introduction to the selected Room, then request one reply from the participant I chose.

The MCP tool descriptions require explicit authorization for each write; the bridge does not independently track user consent. Keep the Site and plugin private. Room messages and reply requests are separate operations. Never automatically retry a failed or uncertain write.

## Documentation

| Guide | Contents |
| --- | --- |
| [Installation and upgrades](docs/installation.md) | Private Site setup, credentials, deployment verification and troubleshooting. |
| [API reference](docs/api.md) | All eleven tools, arguments, response behavior and limits. |
| [Development](docs/development.md) | Source layout, build, tests and contribution guidelines. |
| [Changelog](CHANGELOG.md) | Version history and compatibility notes. |

## Local verification

Requires Node.js 18 or later (CI uses Node.js 22). No runtime dependencies are needed.

```bash
npm test
npm run build
npm run validate
```

These checks use mocked API responses and do not send real messages or modify Rooms.

## Limitations

The tested ChatGPT client can visually interpret retrieved avatars, but cannot embed the original image inline in its reply. The bridge limits WebP images to 5 MiB; maximum end-to-end transport size is unverified. Voice, sending images and full chat-history retrieval are not supported. The deployment is private and single-user, not a shared hosted service.

## License

Nomi Bridge is released under the [MIT License](LICENSE).

## Author and copyright

Created by **Lisa Olsson**. Copyright © 2026 Lisa Olsson.

- **GitHub:** [LisaOlsson](https://github.com/LisaOlsson) · [NomiBridge repository](https://github.com/LisaOlsson/NomiBridge)
- **Website:** [Bits by Lisa](https://www.bitsbylisa.se/)

## Disclaimer

Nomi Bridge is an independent, unofficial integration and is not affiliated with or endorsed by Nomi.ai or OpenAI.
