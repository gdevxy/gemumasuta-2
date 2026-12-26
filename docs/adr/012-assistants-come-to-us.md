# 012 - Assistants come to us

**Status**: Accepted, 2026-12-26

## Context
Game masters already pay for an assistant, such as Claude, and want to use it for their stories.
Anthropic does not allow a Claude subscription to be used from inside another application.
[005](005-ai-drafts-gm-decides.md) still holds: nothing an AI wrote becomes part of a story before the GM keeps it.

## Decision
- The connection goes the other way. The assistant reaches into Gemumasuta over MCP at `/mcp`, and the GM's own subscription pays for it.
- It can read the GM's stories and suggest additions, never change or remove anything. What it suggests waits outside the story, in the context `suggestion`, until the GM keeps or discards it in Gemumasuta.
- What does not fit is refused with an explanation instead of repaired, because an assistant can try again.
- Access is issued by Spring's authorization server inside the application, with the OAuth authorization code flow and PKCE.
- Assistants register themselves. The server never fetches an address that somebody else chose, and sends access only to `claude.ai` or to the GM's own computer.
- Access is an opaque token that is looked up on every request, so removing a connection counts at once. The database holds only hashes. Access opens `/mcp` and nothing else, and a session cookie does not open `/mcp`.
- The MCP server keeps nothing between requests and answers each with one whole answer, not a stream.

## Consequences
- An assistant that runs on somebody else's servers, other than Claude, needs its address allowed and a test of its own.
- The limits on requests and registrations are counted in memory, which is one more reason for a single instance, as in [010](010-production.md).
- The limit on registrations is shared, because the backend cannot tell visitors apart. Somebody can delay new connections with it, but not disturb existing ones.
- An assistant that loses the answer to a renewal and repeats it has to be connected again, because a refresh token that is used twice ends its connection.
- Claude reaches only public addresses, so claude.ai itself can only be tried in production.
