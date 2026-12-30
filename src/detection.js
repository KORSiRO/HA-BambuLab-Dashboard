// ============================================================
// BambuLab Card - Detection des appareils et des entités
// Basée sur le registre Home Assistant
// ============================================================

// ------------------------------------------------------------
// ENTITÉS HOME ASSISTANT
// ------------------------------------------------------------

export function getAvailableEntities(hass) {
  if (!hass?.states) return [];

  const registry = Object.values(hass.entities || {});

  return Object.entries(hass.states)
    .map(([entityId, entity]) => {
      const registered = registry.find(
        item => item.entity_id === entityId
      );

      return {
        entity_id: entityId,
        name:
          registered?.name ||
          entity.attributes?.friendly_name ||
          entityId,
        domain: entityId.split(".")[0],
        state: entity.state,
        attributes: entity.attributes || {},
        device_id: registered?.device_id || null,
        translation_key: registered?.translation_key || null,
        platform: registered?.platform || null,
        entity_category: registered?.entity_category || null
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export function findEntities(hass, domain) {
  return getAvailableEntities(hass).filter(
    entity => entity.domain === domain
  );
}

export function searchEntities(hass, search) {
  const entities = getAvailableEntities(hass);

  if (!search) return entities;

  const term = search.toLowerCase();

  return entities.filter(entity =>
    entity.entity_id.toLowerCase().includes(term) ||
    entity.name.toLowerCase().includes(term)
  );
}

// ------------------------------------------------------------
// CORRESPONDANCE DES FONCTIONS DE L'IMPRIMANTE
// ------------------------------------------------------------

const PRINTER_ENTITY_TYPES = {
  progress: {
    keys: ["print_progress"],
    domains: ["sensor"]
  },

  current_layer: {
    keys: ["current_layer"],
    domains: ["sensor"]
  },

  total_layers: {
    keys: ["total_layers"],
    domains: ["sensor"]
  },

  remaining_time: {
    keys: ["remaining_time"],
    domains: ["sensor"]
  },

  stage: {
    keys: ["stage"],
    domains: ["sensor"]
  },

  online: {
    keys: ["online"],
    domains: ["binary_sensor"]
  },

  error: {
    keys: ["print_error"],
    domains: ["binary_sensor"]
  },

  nozzle_temperature: {
    keys: ["nozzle_temp"],
    domains: ["sensor"]
  },

  nozzle_target: {
    keys: ["target_nozzle_temp"],
    domains: ["sensor"]
  },

  bed_temperature: {
    keys: ["bed_temp"],
    domains: ["sensor"]
  },

  bed_target: {
    keys: ["target_bed_temp"],
    domains: ["sensor"]
  },

  model_image: {
    keys: ["cover_image"],
    domains: ["image"]
  },

  camera: {
    keys: ["camera"],
    domains: ["camera"]
  },

  // L'alimentation électrique n'est pas une entité
  // Bambu Lab garantie. Elle reste configurable manuellement.
  power: {
    keys: [],
    domains: []
  },

  pause: {
    keys: ["pause"],
    domains: ["button"]
  },

  resume: {
    keys: ["resume"],
    domains: ["button"]
  },

  stop: {
    keys: ["stop"],
    domains: ["button"]
  }
};

// ------------------------------------------------------------
// CORRESPONDANCE DES FONCTIONS AMS
// ------------------------------------------------------------

const AMS_ENTITY_TYPES = {
  active: {
    keys: ["active_ams"],
    domains: ["binary_sensor", "sensor"]
  },

  status: {
    keys: ["ams_status"],
    domains: ["sensor"]
  },

  humidity: {
    keys: ["humidity"],
    domains: ["sensor"]
  },

  humidity_index: {
    keys: ["humidity_index"],
    domains: ["sensor"]
  },

  temperature: {
    keys: ["ams_temp"],
    domains: ["sensor"]
  },

  slots: {
    keys: ["tray"],
    domains: ["sensor"]
  }
};

// ------------------------------------------------------------
// OUTILS
// ------------------------------------------------------------

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_");
}

function getRegisteredDevices(hass) {
  return Object.values(hass?.devices || {});
}

function getRegisteredEntities(hass, deviceId) {
  return Object.values(hass?.entities || {})
    .filter(entity => entity.device_id === deviceId);
}

function getEntityState(hass, entityId) {
  if (!hass || !entityId) return undefined;
  return hass.states?.[entityId];
}

function getEntityNumber(entity) {
  if (!entity) return null;

  const value = Number(entity.state);

  return Number.isFinite(value) ? value : null;
}

function isBambuDevice(device) {
  return normalizeText(device?.manufacturer) === "bambu_lab";
}

function isAMSDevice(device) {
  const model = normalizeText(device?.model);
  const name = normalizeText(
    `${device?.name || ""} ${device?.name_by_user || ""}`
  );

  return (
    model.includes("ams") ||
    name.includes("ams")
  ) && !model.includes("external_spool");
}

function isExternalSpoolDevice(device) {
  const model = normalizeText(device?.model);
  const name = normalizeText(
    `${device?.name || ""} ${device?.name_by_user || ""}`
  );

  return (
    model.includes("external_spool") ||
    name.includes("external_spool")
  );
}

function isPrinterDevice(device) {
  return (
    isBambuDevice(device) &&
    !isAMSDevice(device) &&
    !isExternalSpoolDevice(device) &&
    !device.via_device_id
  );
}

function getDeviceEntities(hass, deviceId) {
  const registered = getRegisteredEntities(hass, deviceId);
  const available = getAvailableEntities(hass);

  return registered
    .map(registryEntity =>
      available.find(
        entity => entity.entity_id === registryEntity.entity_id
      )
    )
    .filter(Boolean);
}

function findEntityByTranslation(
  entities,
  definition
) {
  return entities.filter(entity =>
    definition.keys.includes(entity.translation_key) &&
    definition.domains.includes(entity.domain)
  );
}

function getUniqueCandidate(entities) {
  return entities.length === 1 ? entities[0] : null;
}

// ------------------------------------------------------------
// DÉTECTION DE L'IMPRIMANTE
// ------------------------------------------------------------

export function detectPrinterDevices(hass) {
  return getRegisteredDevices(hass)
    .filter(isPrinterDevice)
    .map(device => ({
      id: device.id,
      name: device.name_by_user || device.name,
      model: device.model || "",
      manufacturer: device.manufacturer || "",
      identifiers: device.identifiers || [],
      device
    }));
}

export function detectPrinterEntities(hass, deviceId) {
  if (!hass || !deviceId) return {};

  const entities = getDeviceEntities(hass, deviceId);
  const result = {};

  for (const [field, definition] of Object.entries(
    PRINTER_ENTITY_TYPES
  )) {
    result[field] = findEntityByTranslation(
      entities,
      definition
    );
  }

  return result;
}

// ------------------------------------------------------------
// DONNÉES DES FILAMENTS
// ------------------------------------------------------------

function getAMSSlotNumber(entity) {
  const name = normalizeText(entity?.name);
  const entityId = normalizeText(entity?.entity_id);

  const match =
    name.match(/(?:emplacement|slot)_?(\d+)/) ||
    entityId.match(/(?:emplacement|slot)_?(\d+)/);

  return match ? Number(match[1]) : null;
}

export function getFilamentData(entity) {
  if (!entity) return null;

  const attributes = entity.attributes || {};

  const empty =
    attributes.empty === true ||
    String(entity.state).toLowerCase() === "empty";

  return {
    entity_id: entity.entity_id,
    state: entity.state,

    empty,

    active: attributes.active === true,

    slot:
      attributes.slot ??
      getAMSSlotNumber(entity),

    name: attributes.name || "",
    type: attributes.type || "",
    color: attributes.color || "#00000000",
    color_name: attributes.color_name || "",

    remaining: attributes.remaining ?? null,
    remaining_weight_g:
      attributes.remaining_weight_g ?? null,
    tray_weight: attributes.tray_weight ?? null,

    filament_diameter:
      attributes.filament_diameter ?? null,
    filament_id: attributes.filament_id || "",

    nozzle_temp_min:
      attributes.nozzle_temp_min ?? null,
    nozzle_temp_max:
      attributes.nozzle_temp_max ?? null,

    tag_uid: attributes.tag_uid || "",
    tray_uuid: attributes.tray_uuid || ""
  };
}

// ------------------------------------------------------------
// DÉTECTION DES MODULES AMS
// ------------------------------------------------------------

export function getAMSModuleData(hass, deviceOrId) {
  if (!hass?.states || !deviceOrId) return null;

  const device =
    typeof deviceOrId === "object"
      ? deviceOrId
      : getRegisteredDevices(hass).find(
          item => item.id === deviceOrId
        );

  if (!device || !isAMSDevice(device)) return null;

  const entities = getDeviceEntities(hass, device.id);

  const findAMSField = field => {
    const definition = AMS_ENTITY_TYPES[field];

    if (!definition) return [];

    return findEntityByTranslation(
      entities,
      definition
    );
  };

  const activeEntity = getUniqueCandidate(
    findAMSField("active")
  );

  const statusEntity = getUniqueCandidate(
    findAMSField("status")
  );

  const humidityEntity = getUniqueCandidate(
    findAMSField("humidity")
  );

  const humidityIndexEntity = getUniqueCandidate(
    findAMSField("humidity_index")
  );

  const temperatureEntity = getUniqueCandidate(
    findAMSField("temperature")
  );

  const slotEntities = findAMSField("slots")
    .map(entity => ({
      entity,
      slotNumber: getAMSSlotNumber(entity)
    }))
    .sort((a, b) =>
      (a.slotNumber ?? 999) - (b.slotNumber ?? 999)
    );

  const slots = slotEntities.map(item =>
    getFilamentData(item.entity)
  );

  return {
    id: device.id,
    name: device.name_by_user || device.name,
    model: device.model || "",

    device_id: device.id,
    parent_device_id: device.via_device_id || null,

    entities: {
      active: activeEntity?.entity_id || "",
      status: statusEntity?.entity_id || "",
      humidity: humidityEntity?.entity_id || "",
      humidity_index:
        humidityIndexEntity?.entity_id || "",
      temperature: temperatureEntity?.entity_id || "",
      slots: slotEntities.map(item =>
        item.entity.entity_id
      )
    },

    active: activeEntity?.state === "on",
    status: statusEntity?.state ?? null,
    humidity: humidityEntity?.state ?? null,
    humidity_index:
      humidityIndexEntity?.state ?? null,
    temperature: temperatureEntity?.state ?? null,

    slot_count: slots.length,
    slots
  };
}

export function detectAMSModules(hass, printerDeviceId) {
  if (!hass || !printerDeviceId) return [];

  return getRegisteredDevices(hass)
    .filter(device =>
      isAMSDevice(device) &&
      device.via_device_id === printerDeviceId
    )
    .map(device => getAMSModuleData(hass, device))
    .filter(Boolean);
}

// ------------------------------------------------------------
// DÉTECTION DE LA BOBINE EXTERNE
// ------------------------------------------------------------

export function detectExternalSpool(hass, printerDeviceId) {
  if (!hass || !printerDeviceId) return null;

  const device = getRegisteredDevices(hass).find(item =>
    isExternalSpoolDevice(item) &&
    item.via_device_id === printerDeviceId
  );

  if (!device) return null;

  const entities = getDeviceEntities(hass, device.id);

  const active = entities.find(entity =>
    entity.translation_key === "active_ams"
  );

  const spool = entities.find(entity =>
    entity.translation_key === "external_spool"
  );

  return {
    id: device.id,
    name: device.name_by_user || device.name,
    model: device.model || "",
    entities: {
      active: active?.entity_id || "",
      spool: spool?.entity_id || ""
    },
    active: active?.state === "on",
    spool: spool || null
  };
}

// ------------------------------------------------------------
// DÉTECTION GÉNÉRALE
// ------------------------------------------------------------

export function detectBambuEntities(hass, selectedPrinterId = "") {
  const printers = detectPrinterDevices(hass);

  const selectedPrinter =
    printers.find(printer =>
      printer.id === selectedPrinterId
    ) ||
    (printers.length === 1 ? printers[0] : null);

  const printerEntities = selectedPrinter
    ? detectPrinterEntities(hass, selectedPrinter.id)
    : {};

  const amsModules = selectedPrinter
    ? detectAMSModules(hass, selectedPrinter.id)
    : [];

  const externalSpool = selectedPrinter
    ? detectExternalSpool(hass, selectedPrinter.id)
    : null;

  const amsEntities = {};

  for (const [field, definition] of Object.entries(
    AMS_ENTITY_TYPES
  )) {
    amsEntities[field] = selectedPrinter
      ? amsModules.flatMap(module => {
          const moduleDevice = getRegisteredDevices(hass)
            .find(device => device.id === module.device_id);

          if (!moduleDevice) return [];

          return findEntityByTranslation(
            getDeviceEntities(hass, moduleDevice.id),
            definition
          );
        })
      : [];
  }

  return {
    printers,
    selectedPrinter,

    printer: printerEntities,

    ams: {
      entities: amsEntities,
      modules: amsModules,
      external_spool: externalSpool
    }
  };
}
