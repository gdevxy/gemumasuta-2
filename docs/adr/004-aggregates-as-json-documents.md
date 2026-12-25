# 004 - Aggregates are JSON documents in PostgreSQL

**Status**: Accepted, 2026-12-25

## Context
A scene or a person is a small tree of text that is always read and written whole.

## Decision
Each aggregate is one row: identifiers, owner, ordering and version are columns, and its content is `jsonb`.
Access goes through `JdbcClient` behind a repository interface of the domain.
Each context has its own database schema, with no foreign keys between schemas.

## Consequences
- Writes are atomic per aggregate and guarded by `version`.
- Renaming a stored field needs a migration, or a reader that accepts both.
- Reports across campaigns would need indexes or a projection.
