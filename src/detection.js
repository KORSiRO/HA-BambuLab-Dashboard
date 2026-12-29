
export function getAvailableEntities(hass) {
  if (!hass?.states) {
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

const PRINTER_ENTITY_TYPES = {
  progress: ["progress", "progression"],
  current_layer: ["current_layer", "couche_actuelle"],
  total_layers: ["total_layers", "nombre_total_de_couches"],
  remaining_time: ["remaining_time", "temps_restant"],
  stage: ["stage", "etape_actuelle"],
  online: ["online", "en_ligne"],
  error: ["error", "erreur"],
  nozzle_temperature: ["nozzle_temperature", "temperature_de_la_buse"],
  nozzle_target: ["nozzle_target", "temperature_cible_de_la_buse"],
  bed_temperature: ["bed_temperature", "temperature_du_lit"],
  bed_target: ["bed_target", "temperature_cible_du_lit"],
  model_image: ["model_image", "image_du_modele"],
  camera: ["camera"],
  power: ["power", "alimentation"],
  pause: ["pause"],
  resume: ["resume", "reprise"],
  stop: ["stop", "arret"]
};

const AMS_ENTITY_TYPES = {
  active: ["ams_active", "ams_actif"],
  status: ["ams_status", "ams_statut"],
  humidity: ["humidity", "humidite"],
  humidity_index: ["humidity_index", "indice_d_humidite"],
  temperature: ["ams_temperature"]
};

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_");
}

function findCandidates(entities, keywords) {
  return entities.filter(entity => {
    const searchableText = normalizeText(
      `${entity.entity_id} ${entity.name}`
    );

    return keywords.some(keyword =>
      searchableText.includes(normalizeText(keyword))
    );
  });
}

function getAMSModuleNumber(entityId) {
  const normalized = normalizeText(entityId);

  const match = normalized.match(
    /(?:^|_)ams_?(\d+)(?:_|$)/
  );

  return match ? Number(match[1]) : null;
}

function getAMSSlotNumber(entityId) {
  const normalized = normalizeText(entityId);

  const match = normalized.match(
    /(?:emplacement|slot)[_-]?(\d+)/
  );

  return match ? Number(match[1]) : null;
}

export function detectAMSModules(hass) {
  const entities = getAvailableEntities(hass);

  const amsEntities = entities.filter(entity =>
    normalizeText(
      `${entity.entity_id} ${entity.name}`
    ).includes("ams")
  );

  const modules = {};

  for (const entity of amsEntities) {
    const moduleNumber = getAMSModuleNumber(
      entity.entity_id
    );

    if (moduleNumber === null) {
      continue;
    }

    const moduleId = `ams_${moduleNumber}`;

    if (!modules[moduleId]) {
      modules[moduleId] = {
        id: moduleId,
        name: `AMS ${moduleNumber}`,
        entities: {},
        slots: {}
      };
    }

    const normalized = normalizeText(entity.entity_id);

    for (const [type, keywords] of Object.entries(
      AMS_ENTITY_TYPES
    )) {
      if (
        keywords.some(keyword =>
          normalized.includes(normalizeText(keyword))
        )
      ) {
        modules[moduleId].entities[type] = entity;
      }
    }

    const slotNumber = getAMSSlotNumber(entity.entity_id);

    if (slotNumber !== null) {
      modules[moduleId].slots[slotNumber] = entity;
    }
  }

  return Object.values(modules).sort(
    (a, b) => a.name.localeCompare(b.name, "fr")
  );
}

export function detectBambuEntities(hass) {
  const entities = getAvailableEntities(hass);

  const printerEntities = {};

  for (const [type, keywords] of Object.entries(
    PRINTER_ENTITY_TYPES
  )) {
    printerEntities[type] = findCandidates(
      entities,
      keywords
    );
  }

  const amsModules = detectAMSModules(hass);

  const amsEntities = {};

  for (const [type, keywords] of Object.entries(
    AMS_ENTITY_TYPES
  )) {
    amsEntities[type] = findCandidates(
      entities,
      keywords
    );
  }

  return {
    printer: printerEntities,
    ams: {
      entities: amsEntities,
      modules: amsModules
    }
  };
}
