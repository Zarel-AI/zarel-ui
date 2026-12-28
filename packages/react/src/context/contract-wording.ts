// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { FieldToolDefinition, UserToolCatalog } from '@zarel-ai/sdk';
import type { LibraryI18n } from '../i18n/use-i18n.js';

/**
 * WHAT THE CONTRACT'S NAMES READ AS, resolved ONCE, from here. A request, a transition, a role's
 * grant name an entity, a field, a state or a role by its declared name (`stop_orders`, `status`,
 * `requested`, `back_office`). The user's catalog carries each one's label in the reader's language,
 * so every surface that shows them (the approval queue, the detail page and the decision dialog, a
 * record's transitions and their history, a role's summary) shows "Órdenes Stop-Loss", "Estado",
 * "Solicitada" and "Back Office" from here, and none keeps a copy of the lookup. A name the catalog
 * does not label, or a catalog not loaded, reads as the name itself.
 *
 * The CLOSED vocabularies (the verbs a grant names, the sections of the contract) are not in the
 * catalog: they are this package's own words, resolved below by `actionLabel` and `grantTargetLabel`.
 */
export interface ContractWording {
    entityLabel(entity: string): string;
    fieldLabel(entity: string, field: string): string;
    stateLabel(entity: string, field: string, state: string): string;
    roleLabel(role: string): string;
    /**
     * The fields that say what a record of `entity` is: the ones a create must give, minus a field a
     * state machine governs and a computed one. For an order, its instrument, units and
     * price.
     */
    summaryFields(entity: string): readonly FieldToolDefinition[];
}

/** The declared names, unlabelled: what a request reads as with no catalog. */
export const NAMES_ONLY: ContractWording = {
    entityLabel: (entity) => entity,
    fieldLabel: (_entity, field) => field,
    stateLabel: (_entity, _field, state) => state,
    roleLabel: (role) => role,
    summaryFields: () => [],
};

/** `catalog`'s labels for a request's names, each falling back to the name. */
export function wordingOf(catalog: UserToolCatalog | undefined): ContractWording {
    if (catalog === undefined) return NAMES_ONLY;
    const entityOf = (name: string): UserToolCatalog['entities'][number] | undefined =>
        catalog.entities.find((e) => e.entity_name === name);
    const fieldOf = (entity: string, field: string): FieldToolDefinition | undefined =>
        entityOf(entity)?.fields.find((f) => f.name === field);
    return {
        entityLabel: (entity) => entityOf(entity)?.entity_label || entity,
        fieldLabel: (entity, field) => fieldOf(entity, field)?.label || field,
        stateLabel: (entity, field, state): string => {
            const values = fieldOf(entity, field)?.values;
            const label = values !== undefined && Object.prototype.hasOwnProperty.call(values, state) ? values[state] : undefined;
            return label || state;
        },
        roleLabel: (role) => catalog.roles.find((r) => r.name === role)?.label || role,
        summaryFields: (entity) => (entityOf(entity)?.fields ?? [])
            .filter((f) => f.required && f.governed === undefined && f.compute === undefined),
    };
}

/**
 * A state machine's change as one line: the field, then where it goes, "Estado: Solicitada → Aprobada".
 * The origin is told only to a caller who may read the record, so it may be absent: the line then
 * shows the target alone, never an `undefined` origin.
 */
export function transitionLine(
    wording: ContractWording,
    entity: string,
    field: string,
    from: string | undefined,
    to: string,
): string {
    const target = wording.stateLabel(entity, field, to);
    return from === undefined
        ? `${wording.fieldLabel(entity, field)}: → ${target}`
        : `${wording.fieldLabel(entity, field)}: ${wording.stateLabel(entity, field, from)} → ${target}`;
}

/**
 * A grant's action in words: "crear", "ver", "modificar". The names are the contract language's
 * closed vocabularies (record, flow, section, model, channel, tool and runtime verbs); one the
 * package has no words for yet reads as its name with the underscores taken out.
 */
export function actionLabel(t: LibraryI18n['t'], action: string): string {
    switch (action) {
    case 'create': return t('roles.action.create');
    case 'read': return t('roles.action.read');
    case 'update': return t('roles.action.update');
    case 'delete': return t('roles.action.delete');
    case 'list': return t('roles.action.list');
    case 'assign_owner': return t('roles.action.assignOwner');
    case 'sync': return t('roles.action.sync');
    case 'approve': return t('roles.action.approve');
    case 'availability': return t('roles.action.availability');
    case 'erase': return t('roles.action.erase');
    case 'trigger': return t('roles.action.trigger');
    case 'resume': return t('roles.action.resume');
    case 'inspect': return t('roles.action.inspect');
    case 'answer': return t('roles.action.answer');
    case 'use': return t('roles.action.use');
    case 'execute': return t('roles.action.execute');
    case 'retry': return t('roles.action.retry');
    case 'verify': return t('roles.action.verify');
    case 'import_tenant_data': return t('roles.action.importTenantData');
    case 'promote_contract': return t('roles.action.promoteContract');
    default: return action.replace(/_/g, ' ');
    }
}

/** The words of a contract section's path (`entities`, `identity/keys`), `undefined` for a path that is none. */
function sectionLabel(t: LibraryI18n['t'], section: string): string | undefined {
    switch (section) {
    case 'metadata': return t('roles.on.section.metadata');
    case 'entities': return t('roles.on.section.entities');
    case 'roles': return t('roles.on.section.roles');
    case 'actions': return t('roles.on.section.actions');
    case 'schemas': return t('roles.on.section.schemas');
    case 'capabilities': return t('roles.on.section.capabilities');
    case 'flows': return t('roles.on.section.flows');
    case 'constraints': return t('roles.on.section.constraintSet');
    case 'events': return t('roles.on.section.events');
    case 'schedules': return t('roles.on.section.schedules');
    case 'llm': return t('roles.on.section.llm');
    case 'embeddings': return t('roles.on.section.embeddings');
    case 'payments': return t('roles.on.section.payments');
    case 'treatment': return t('roles.on.section.treatment');
    case 'channels': return t('roles.on.section.channels');
    case 'channels/keys': return t('roles.on.section.channelsKeys');
    case 'mcp_servers': return t('roles.on.section.mcpServers');
    case 'quotas': return t('roles.on.section.quotas');
    case 'timezone': return t('roles.on.section.timezone');
    case 'identity': return t('roles.on.section.identity');
    case 'identity/keys': return t('roles.on.section.identityKeys');
    case 'labels': return t('roles.on.section.labels');
    case 'authorization': return t('roles.on.section.authorization');
    default: return undefined;
    }
}

/**
 * The words of a runtime resource's path (`audit/traces`, `credentials/channel`), `undefined` for a path
 * that is none. `system` is the tenant as a whole, the resource of what has none narrower.
 */
function runtimeResourceLabel(t: LibraryI18n['t'], resource: string): string | undefined {
    switch (resource) {
    case 'audit/traces': return t('roles.on.resource.auditTraces');
    case 'audit/refusals': return t('roles.on.resource.auditRefusals');
    case 'audit/checkpoints': return t('roles.on.resource.auditCheckpoints');
    case 'audit/coverage': return t('roles.on.resource.auditCoverage');
    case 'flows/instances': return t('roles.on.resource.flowRuns');
    case 'schedules/firings': return t('roles.on.resource.scheduleFirings');
    case 'roles/assignments': return t('roles.on.resource.roleAssignments');
    case 'credentials/llm_service': return t('roles.on.resource.credentialsLlmService');
    case 'credentials/embedding_service': return t('roles.on.resource.credentialsEmbeddingService');
    case 'credentials/mcp_server': return t('roles.on.resource.credentialsMcpServer');
    case 'credentials/payment_service': return t('roles.on.resource.credentialsPaymentService');
    case 'credentials/identity_upstream': return t('roles.on.resource.credentialsIdentityUpstream');
    case 'credentials/channel': return t('roles.on.resource.credentialsChannel');
    case 'identity/codes': return t('roles.on.resource.identityCodes');
    case 'events/subscriptions': return t('roles.on.resource.eventSubscriptions');
    case 'channels/bindings': return t('roles.on.resource.channelBindings');
    case 'channels/directives': return t('roles.on.resource.channelDirectives');
    case 'payments/issues': return t('roles.on.resource.paymentIssues');
    case 'payments/transactions': return t('roles.on.resource.paymentTransactions');
    case 'records': return t('roles.on.resource.records');
    case 'system': return t('roles.on.system');
    default: return undefined;
    }
}

/**
 * What a grant is `on`, in words: `records/assets` is the entity by its label ("Activos"), a section
 * of the contract by its name ("Entidades"), a flow, model, channel or tool by its name with the kind
 * said. A path it does not recognise reads as itself.
 */
export function grantTargetLabel(t: LibraryI18n['t'], wording: ContractWording, on: string): string {
    const [root = '', ...rest] = on.split('/');
    const tail = rest.join('/');
    // A runtime resource is a path of a closed table, tried before any prefix: `channels/directives` is the
    // outbox and `flows/instances` every flow's runs, never a channel or a flow of that name.
    const resource = runtimeResourceLabel(t, on);
    if (resource !== undefined) return resource;
    if (root === 'records' && rest.length === 1) return wording.entityLabel(tail);
    if (root === 'flows' && rest[0] === 'instances' && rest.length === 2) return t('roles.on.flow', { name: rest[1] ?? '' });
    if (root === 'llm' && rest[0] === 'services' && rest.length === 2) return t('roles.on.llmService', { name: rest[1] ?? '' });
    if (root === 'mcp' && rest.length === 2) return t('roles.on.mcpTool', { name: tail });
    // A section's path is tried before a channel's: `channels/keys` is the section, and the
    // contract refuses a channel of that name.
    const section = sectionLabel(t, on);
    if (section !== undefined) return section;
    if (root === 'channels' && rest.length === 1) return t('roles.on.channel', { name: tail });
    return on;
}
