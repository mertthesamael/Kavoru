---
paths:
  - "docker/**"
  - "docker-compose.yaml"
  - "docker-compose.deploy.yml"
  - ".github/workflows/**"
---

# Docker and deploy

Read `docs/agents/docker.md`. Each service keeps its own `docker/<service>/` folder; app overrides that point at in-compose hosts go in `docker/app/.env`; keep host ports and the table in the guide in sync.

Deploy workflow or `docker-compose.deploy.yml`: read `docs/agents/deploy.md`. Production runs the CI-built image pinned by commit SHA; never build on the VM or bind-mount `src/` there, and keep the workflow's `paths:` filter in step with what the image depends on.
