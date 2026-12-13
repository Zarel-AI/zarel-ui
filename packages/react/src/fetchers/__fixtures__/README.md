# Spec-045 captured fixtures

Each `{resource}-list.json` and `{resource}-detail.json` represents a real `runtime-api` / `contract-api` response shape for the accounts tenant. The schema tests under `src/__tests__/fetchers/schemas/` parse these to assert the library's zod schemas accept the wire shape.

## Refresh procedure

To regenerate from a live stack:

```bash
TENANT_API_URL=http://localhost:3001 \
TENANT_API_TOKEN="$(./scripts/mint-token.sh accounts)" \
TENANT_NAME=accounts \
./scripts/capture-fixtures.sh
```

The script writes back into this directory. Re-run `npm test -w @zarel-ai/react` to verify; commit the regenerated fixtures.

## State-machine fixture origin (Spec-045 M3 resolution)

State-machines do not have a dedicated `runtime-api` / `contract-api` endpoint. The fixture pair was extracted from the entity-record detail for entity `apps`, field `lifecycle_state`:

- `state-machines-list.json` = `[ apps_entity.fields[].state_machine ]` (filtered to fields that have one)
- `state-machines-detail.json` = `apps_entity.fields[lifecycle_state].state_machine`

The capture script automates the extraction via `jq`. If the underlying entity changes, re-run `capture-fixtures.sh` to refresh.

## Coverage intent

The fixtures deliberately mix:

- Rows **with** full `i18n` (en + es) — exercises the happy path.
- Rows **without** `i18n` — exercises FR-003 defaulting (`i18n` → `{}`).
- Rows with **extra unknown fields** (e.g. `extra_unknown_field`, `future_field`) — exercises FR-005 (`.passthrough()` lets them survive parse).
- One **empty list** (flows) — exercises `.default([])`.
