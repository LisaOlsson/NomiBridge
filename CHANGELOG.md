# Changelog

## 0.3.0

- Add `get_nomi`, `get_room`, `get_nomi_avatar`, `update_room` and `delete_room`, completing all eleven documented Nomi v1 REST operations.
- Support native WebP avatar interpretation, bounded to 5 MiB by the adapter.
- Accept `Roleplay` companion metadata observed in live API responses.
- Add clean-checkout source revision reporting to the private status page and validate the built artifact.
- Preserve the existing six tools and dependency-free implementation.
- All five new endpoints passed controlled live verification across development candidates. Participant replacement is mock-tested only; original avatar inline display and maximum transport size remain limitations.

## 0.2.0

- Add Room discovery, creation, messages and targeted participant replies.
- Separate message submission from reply requests, validate receipts and distinguish uncertain write outcomes.
- Add offline Room regression tests and deployment guidance.

## 0.1.0

- Initial companion discovery and individual chat integration.
- Private ChatGPT Site and MCP plugin deployment, build and offline verification.
