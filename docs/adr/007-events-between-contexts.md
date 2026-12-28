# 007 - Contexts react to each other through events

**Status**: Accepted, 2026-12-25

## Context
Removing a campaign must also remove its sessions, evenings and portraits, but `world` must not know those contexts.

## Decision
Reading another context goes through its published interface.
Side effects are triggered by published events, handled with `@ApplicationModuleListener` and recorded in the JDBC event registry.

## Consequences
- Clean-up happens shortly after the removal, and is retried on restart if it failed.
- Listeners must tolerate the same event twice.
- A listener that asks the file storage is `@Async` and `@TransactionalEventListener` instead, because `@ApplicationModuleListener` holds a database connection until it ends, whatever its propagation. The registry records both.
