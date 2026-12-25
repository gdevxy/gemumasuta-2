# 002 - Clean architecture inside each context

**Status**: Accepted, 2026-12-25

## Context
Rules about scenes, battles and secrets must be testable without a database, a browser or an AI provider.

## Decision
Each context has a published root package, then `domain`, `application` and `adapter` packages, with dependencies pointing inwards.
The domain is plain Java. Use cases use Spring only for wiring and transactions.
ArchUnit and Spring Modulith check this on every build.

## Consequences
- Most behaviour is covered by fast unit tests.
- Simple contexts carry a little ceremony. Empty layers are left out.
