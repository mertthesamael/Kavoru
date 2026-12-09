---
paths:
  - "docker/**"
  - "docker-compose.yaml"
---

# Docker

Read `docs/agents/docker.md`. Each service keeps its own `docker/<service>/` folder; app overrides that point at in-compose hosts go in `docker/app/.env`; keep host ports and the table in the guide in sync.
