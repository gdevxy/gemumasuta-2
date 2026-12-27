# 012 - Assistants come to us

**Status**: Accepted, 2026-12-26

## Context
Game masters already pay for an assistant, such as Claude, and want to use it for their stories.
Anthropic does not allow a Claude subscription to be used from inside another application.
[005](005-ai-drafts-gm-decides.md) still holds: nothing an AI wrote becomes part of a story before the GM keeps it.

## Decision
- The connection goes the other way. The assistant reaches into Gemumasuta over MCP at `/mcp`, and the GM's own subscription pays for it.
- It can read the GM's stories and suggest additions and, since [018](018-assistants-suggest-changes.md), changes. It never changes or removes anything itself. What it suggests waits outside the story, in the context `suggestion`, until the GM keeps or discards it in Gemumasuta.
- What does not fit is refused with an explanation instead of repaired, because an assistant can try again.
- Access is issued by Spring's authorization server inside the application, with the OAuth authorization code flow and PKCE.
- Assistants do not register, because MCP deprecates that (Dynamic Client Registration). Each publishes a document about itself, and the address of the document is its client id (OAuth Client ID Metadata Documents).
- Only the documents listed in `gemumasuta.identity.assistants.documents` are read: Claude, Claude Code and ChatGPT. The server never fetches an address that somebody else chose.
- Access is sent only to the host that publishes the document, or to the GM's own computer.
- Every answer to an assistant says who gave it (`iss`, RFC 9207), because ChatGPT uses one fixed document only with servers that do.
- Access is an opaque token that is looked up on every request, so removing a connection counts at once. The database holds only hashes. Access opens `/mcp` and nothing else, and a session cookie does not open `/mcp`.
- Since [020](020-books-are-read-and-never-loaded.md) it can also search the books of the GM and read them a page at a time, with a limit on how much one answer holds, but only when the GM allows it for this connection.
- Whether books may be read is stored with the connection and not in its token. The scope stays `stories`, so nobody has to connect again, and the choice counts at once in both directions for access that was issued long ago.
- The page where a GM allows an assistant asks about books when there are any, and sends the choice with its form as `books=true`. Anything else, or nothing, is a no. Connections from before books existed have no permission.
- Without permission the two tools for books are still listed, because assistants read the list only now and then. They answer that the GM can turn it on under "AI". What an assistant reads of a story then also leaves out which book somebody or something is from.
- The MCP server keeps nothing between requests and answers each with one whole answer, not a stream.

## Consequences
- What a GM kept in a story in their own words, or had written from a book, belongs to the story. An assistant without permission for books reads it there, without the name of the book.
- Any other assistant needs its document listed and a try of its own. One that can only register itself, or only identify itself with a key, cannot connect.
- The limit on requests and the age of the documents are kept in memory, which is one more reason for a single instance, as in [010](010-production.md).
- While an assistant's document cannot be read, its last good copy is used. Connections that exist never depend on it.
- An assistant that loses the answer to a renewal and repeats it has to be connected again, because a refresh token that is used twice ends its connection.
- Claude reaches only public addresses, and so does ChatGPT, so both can only be tried in production.
