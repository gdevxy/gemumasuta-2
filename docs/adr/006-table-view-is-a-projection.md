# 006 - The table view is a separate projection

**Status**: Accepted, 2026-12-25

## Context
Players see the battleground on a second screen.
The old application sent hidden tokens to that page and hid them in the browser.

## Decision
The server builds a `TableView` holding only what players may see, and sends it over server-sent events.
An unguessable code opens it, and stops working when the battle ends.

## Consequences
- The page's network traffic cannot spoil an ambush.
- Streams live in memory, so several instances would need a shared channel. There is one instance.
