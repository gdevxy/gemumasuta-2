# 001 - Start again as a modular monolith

**Status**: Accepted, 2026-12-25

## Context
The first Gemumasuta was organised around entity forms, encounters and maps.
The new experience is organised around the scene, which the old model cannot express without changing most of it.
There are no paying customers to migrate.

## Decision
Build a new service in a new repository, as one Spring Boot application with bounded contexts enforced by Spring Modulith.
It will replace the old service, and no data is carried over.

## Consequences
- The model can follow the experience from the first line.
- A context can become a separate service later, but nothing asks for that now.
- Two code bases exist until the switch.
