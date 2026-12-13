#!/usr/bin/env bash
# Spec-045 T013 — capture real runtime-api responses into __fixtures__/
#
# Usage:
#   TENANT_API_URL=http://localhost:3001 \
#   TENANT_API_TOKEN="$(./scripts/mint-token.sh accounts)" \
#   TENANT_NAME=accounts \
#   ./scripts/capture-fixtures.sh
#
# Refresh procedure if a fixture-parse test fails in CI: re-run this
# against a healthy local stack; re-run npm test -w @zarel-ai/react; commit
# the regenerated fixtures.
set -euo pipefail

: "${TENANT_API_URL:=http://localhost:3001}"
: "${TENANT_NAME:=accounts}"

if [[ -z "${TENANT_API_TOKEN:-}" ]]; then
    echo "FATAL: TENANT_API_TOKEN not set. Mint one for tenant '${TENANT_NAME}' first." >&2
    echo "  Hint: see runtime/packages/runtime-api docs for the mint-token recipe." >&2
    exit 2
fi

# Health-check before we issue any captures.
if ! curl --fail --silent --output /dev/null "${TENANT_API_URL}/healthz"; then
    echo "FATAL: ${TENANT_API_URL}/healthz did not return 200. Is the stack up?" >&2
    echo "  Try: docker compose ps; docker compose up -d" >&2
    exit 3
fi

if ! command -v jq >/dev/null; then
    echo "FATAL: jq not found in PATH. Install jq or run inside a container that has it." >&2
    exit 4
fi

FIX_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../src/fetchers/__fixtures__" && pwd)"
echo "Writing fixtures to: ${FIX_DIR}"

curl_get() {
    local path="$1"
    curl --fail --silent \
        -H "Authorization: Bearer ${TENANT_API_TOKEN}" \
        -H "Accept: application/json" \
        "${TENANT_API_URL}${path}"
}

capture() {
    local resource_family="$1"
    local list_path="$2"
    local detail_path="$3"

    echo "  → ${resource_family} list"
    curl_get "${list_path}" | jq . > "${FIX_DIR}/${resource_family}-list.json"

    echo "  → ${resource_family} detail"
    curl_get "${detail_path}" | jq . > "${FIX_DIR}/${resource_family}-detail.json"
}

# Resource families.
# Note for state-machines: there is no top-level state-machines endpoint.
# We capture an entity-record detail (entity=apps, field=lifecycle_state)
# and extract the state-machine sub-shape — see __fixtures__/README.md.
capture roles    "/v1/contracts/${TENANT_NAME}/roles"    "/v1/contracts/${TENANT_NAME}/roles/platform_admin"
capture flows    "/v1/contracts/${TENANT_NAME}/flows"    "/v1/contracts/${TENANT_NAME}/flows/register_client"
capture skills   "/v1/contracts/${TENANT_NAME}/skills"   "/v1/contracts/${TENANT_NAME}/skills/register_client_skill"
capture policies "/v1/contracts/${TENANT_NAME}/policies" "/v1/contracts/${TENANT_NAME}/policies"

# State-machine sub-shape extraction.
echo "  → state-machines (extracted from entity=apps, field=lifecycle_state)"
APPS_ENTITY="$(curl_get "/v1/contracts/${TENANT_NAME}/entities/apps")"
echo "${APPS_ENTITY}" | jq '.fields[]? | select(.name == "lifecycle_state") | .state_machine' \
    > "${FIX_DIR}/state-machines-detail.json"
# For "list", capture the same shape inside an array so the list-schema
# round-trips even though the server has no /state-machines endpoint.
echo "${APPS_ENTITY}" | jq '[.fields[]? | select(.state_machine) | .state_machine]' \
    > "${FIX_DIR}/state-machines-list.json"

echo "Done. Run 'npm test -w @zarel-ai/react' to verify the fixtures parse."
