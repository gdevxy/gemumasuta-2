# Known assistants instead of registrations

## Intent
MCP deprecates Dynamic Client Registration in favour of Client ID Metadata Documents (CIMD).
Gemumasuta drops the first and supports the second, for Claude, Claude Code and ChatGPT.

## Approaches
- **A configured list of documents** (chosen): only documents we name are fetched, so nobody can make the server fetch an address of their choice.
- **Any HTTPS document**: works with every assistant, but needs protection against requests into our own network, and limits.
- **The three assistants written into the code, without fetching**: simplest, but breaks silently when one of them changes its document.

## Design
- `/oauth2/register`, its limit and its entry in the metadata are gone.
- `gemumasuta.identity.assistants.documents` lists the documents. A client id that is not in the list is unknown.
- A document is read over HTTPS without following redirects, within 5 seconds and 5 kilobytes. It is read again after an hour, or a minute after a failure. The last good copy stays in use until then.
- A document must name its own address, allow a client without a secret, and send access only to its own host or to the game master's own computer.
- Renewals use the stored copy and never fetch.
- Every answer to an assistant carries `iss` (RFC 9207). ChatGPT uses one fixed document and address only with servers that do this.
- A migration removes the old registrations and their connections.

## Not included
Assistants that sign their requests with a key (`private_key_jwt`), and assistants that are not in the list.
