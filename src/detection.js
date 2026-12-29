export function getAvailableEntities(hass) {
  if (!hass || !hass.states) {
    return [];
  }

  return Object.entries(hass.states)
    .map(([entityId, entity]) => ({
      entity_id: entityId,
      name: entity.attributes?.friendly_name || entityId,
      domain: entityId.split(".")[0],
      state: entity.state
    }))
    .sort((a, b) =>
      a.name.localeCompare(b.name, "fr")
    );
}

export function findEntities(hass, domain) {
  return getAvailableEntities(hass).filter(
    entity => entity.domain === domain
  );
}

export function searchEntities(hass, search) {
  const entities = getAvailableEntities(hass);

  if (!search) {
    return entities;
  }

  const term = search.toLowerCase();

  return entities.filter(entity =>
    entity.entity_id.toLowerCase().includes(term) ||
    entity.name.toLowerCase().includes(term)
  );
}
