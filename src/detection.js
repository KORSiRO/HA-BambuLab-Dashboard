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
  humidity: ["humidity", "humidite"],
  humidity_index: ["humidity_index", "indice_d_humidite"],
  temperature: ["ams_temperature", "ams_temperature"],
  status: ["ams_status", "ams_statut"]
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

  const amsEntities = {};

  for (const [type, keywords] of Object.entries(
    AMS_ENTITY_TYPES
  )) {
    amsEntities[type] = findCandidates(
      entities,
      keywords
    );
  }

  const amsSlots = entities.filter(entity =>
    /ams.*(emplacement|slot|filament)|(?:emplacement|slot).*ams/i
      .test(normalizeText(entity.entity_id))
  );

  const amsModules = {};

  for (const entity of amsSlots) {
    const match = entity.entity_id.match(
      /ams[_-]?(\d+)/i
    );

    const moduleId = match ? match[1] : "unknown";

    if (!amsModules[moduleId]) {
      amsModules[moduleId] = [];
    }

    amsModules[moduleId].push(entity);
  }

  return {
    printer: printerEntities,
    ams: {
      entities: amsEntities,
      modules: amsModules
    }
  };
}
