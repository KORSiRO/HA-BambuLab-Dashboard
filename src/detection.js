
export function getAvailableEntities(hass) {
  if (!hass?.states) {
    return [];
  }

  return Object.entries(hass.states)
    .map(([entityId, entity]) => ({
      entity_id: entityId,
      name: entity.attributes?.friendly_name || entityId,
      domain: entityId.split(".")[0],
      state: entity.state,
      attributes: entity.attributes || {}
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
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

export function getFilamentData(entity) {
  if (!entity) {
    return null;
  }

  const attributes = entity.attributes || {};

  const empty =
    attributes.empty === true ||
    String(entity.state).toLowerCase() === "empty";

  return {
    entity_id: entity.entity_id,
    state: entity.state,

    empty,

    active: attributes.active === true,

    slot: attributes.slot ?? getAMSSlotNumber(entity.entity_id),

    name: attributes.name || "",
    type: attributes.type || "",
    color: attributes.color || "#00000000",
    color_name: attributes.color_name || "",

    remaining: attributes.remaining ?? null,
    remaining_weight_g: attributes.remaining_weight_g ?? null,
    tray_weight: attributes.tray_weight ?? null,

    filament_diameter: attributes.filament_diameter ?? null,
    filament_id: attributes.filament_id || "",

    nozzle_temp_min: attributes.nozzle_temp_min ?? null,
    nozzle_temp_max: attributes.nozzle_temp_max ?? null,

    tag_uid: attributes.tag_uid || "",
    tray_uuid: attributes.tray_uuid || ""
  };
}

export function getAMSModuleData(hass, moduleNumber) {
  if (!hass?.states || !moduleNumber) {
    return null;
  }

  const entities = getAvailableEntities(hass);

  const prefix = `ams_${moduleNumber}_`;

  // Recherche dans tous les domaines pour ne pas manquer
  // le binary_sensor d'activation du module.
  const moduleEntities = entities.filter(entity =>
    normalizeText(entity.entity_id.split(".").slice(1).join("." ))
      .startsWith(prefix)
  );

  const findEntity = (suffix, domains = ["sensor"]) =>
    moduleEntities.find(entity =>
      domains.includes(entity.domain) &&
      entity.entity_id === `${entity.domain}.${prefix}${suffix}`
    );

  const activeEntity = findEntity(
    "actif",
    ["binary_sensor", "sensor"]
  );

  const statusEntity = findEntity("statut");
  const humidityEntity = findEntity("humidite");
  const humidityIndexEntity = findEntity("indice_d_humidite");
  const temperatureEntity = findEntity("temperature");

  const slotEntities = moduleEntities
    .map(entity => ({
      entity,
      slotNumber: getAMSSlotNumber(entity.entity_id)
    }))
    .filter(item =>
      item.entity.domain === "sensor" &&
      item.slotNumber !== null
    )
    .sort((a, b) => a.slotNumber - b.slotNumber);

  const slots = slotEntities.map(item =>
    getFilamentData(item.entity)
  );

  return {
    id: `ams_${moduleNumber}`,
    name: `AMS ${moduleNumber}`,

    // Identifiants des entités : utilisés par l'éditeur.
    entities: {
      active: activeEntity?.entity_id || "",
      status: statusEntity?.entity_id || "",
      humidity: humidityEntity?.entity_id || "",
      humidity_index: humidityIndexEntity?.entity_id || "",
      temperature: temperatureEntity?.entity_id || ""
    },

    // Valeurs actuelles : utilisées pour l'aperçu.
    active: activeEntity?.state === "on",
    status: statusEntity?.state ?? null,
    humidity: humidityEntity?.state ?? null,
    humidity_index: humidityIndexEntity?.state ?? null,
    temperature: temperatureEntity?.state ?? null,

    slot_count: slots.length,
    slots
  };
}

export function detectAMSModules(hass) {
  const entities = getAvailableEntities(hass);

  const moduleNumbers = new Set();

  for (const entity of entities) {
    const moduleNumber = getAMSModuleNumber(entity.entity_id);

    if (moduleNumber !== null) {
      moduleNumbers.add(moduleNumber);
    }
  }

  return Array.from(moduleNumbers)
    .sort((a, b) => a - b)
    .map(number => getAMSModuleData(hass, number))
    .filter(Boolean);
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
