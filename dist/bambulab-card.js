// src/config.js
var AMS_MODELS = {
  "AMS": { slots: 4 },
  "AMS 2 Pro": { slots: 4 },
  "AMS HT": { slots: 1 },
  "AMS Lite": { slots: 4 }
};
var DEFAULT_CONFIG = {
  type: "custom:bambulab-card",
  printer: {
    name: "Bambu Lab",
    model: "",
    progress: "",
    current_layer: "",
    total_layers: "",
    remaining_time: "",
    stage: "",
    online: "",
    error: "",
    nozzle_temperature: "",
    nozzle_target: "",
    bed_temperature: "",
    bed_target: "",
    model_image: "",
    camera: "",
    power: "",
    pause: "",
    resume: "",
    stop: ""
  },
  ams: {
    modules: []
  },
  display: {
    show_camera: true,
    show_ams: true,
    show_temperatures: true,
    show_controls: true
  }
};
function getAMSModuleSlotCount(model, detectedCount = 0) {
  const modelSlotCount = AMS_MODELS[model]?.slots;
  if (Number.isInteger(detectedCount) && detectedCount > 0) {
    return detectedCount;
  }
  return modelSlotCount || 4;
}
function createAMSModule(index, model = "AMS", detectedCount = 0) {
  const slotCount = getAMSModuleSlotCount(model, detectedCount);
  return {
    id: `ams_${index}`,
    name: `AMS ${index}`,
    model,
    active: "",
    status: "",
    humidity: "",
    humidity_index: "",
    temperature: "",
    slots: Array(slotCount).fill("")
  };
}
function normalizeAMSModule(module, index) {
  const model = AMS_MODELS[module?.model] ? module.model : "AMS";
  const existingSlots = Array.isArray(module?.slots) ? module.slots : [];
  const slotCount = AMS_MODELS[model].slots;
  return {
    ...createAMSModule(index, model),
    ...module,
    model,
    slots: Array.from(
      { length: slotCount },
      (_, slotIndex) => existingSlots[slotIndex] || ""
    )
  };
}
function normalizeConfig(config = {}) {
  const modules = Array.isArray(config.ams?.modules) ? config.ams.modules : [];
  return {
    ...DEFAULT_CONFIG,
    ...config,
    printer: {
      ...DEFAULT_CONFIG.printer,
      ...config.printer || {}
    },
    ams: {
      ...DEFAULT_CONFIG.ams,
      ...config.ams || {},
      modules: modules.map(
        (module, index) => normalizeAMSModule(module, index + 1)
      )
    },
    display: {
      ...DEFAULT_CONFIG.display,
      ...config.display || {}
    }
  };
}
function getEntity(hass, entityId) {
  if (!hass || !entityId) return void 0;
  return hass.states[entityId];
}

// src/detection.js
function getAvailableEntities(hass) {
  if (!hass?.states) return [];
  const registry = Object.values(hass.entities || {});
  return Object.entries(hass.states).map(([entityId, entity]) => {
    const registered = registry.find(
      (item) => item.entity_id === entityId
    );
    return {
      entity_id: entityId,
      name: registered?.name || entity.attributes?.friendly_name || entityId,
      domain: entityId.split(".")[0],
      state: entity.state,
      attributes: entity.attributes || {},
      device_id: registered?.device_id || null,
      translation_key: registered?.translation_key || null,
      platform: registered?.platform || null,
      entity_category: registered?.entity_category || null
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
var PRINTER_ENTITY_TYPES = {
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
var AMS_ENTITY_TYPES = {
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
function normalizeText(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_");
}
function getRegisteredDevices(hass) {
  return Object.values(hass?.devices || {});
}
function getRegisteredEntities(hass, deviceId) {
  return Object.values(hass?.entities || {}).filter((entity) => entity.device_id === deviceId);
}
function isBambuDevice(device) {
  return normalizeText(device?.manufacturer) === "bambu_lab";
}
function isAMSDevice(device) {
  const model = normalizeText(device?.model);
  const name = normalizeText(
    `${device?.name || ""} ${device?.name_by_user || ""}`
  );
  return (model.includes("ams") || name.includes("ams")) && !model.includes("external_spool");
}
function isExternalSpoolDevice(device) {
  const model = normalizeText(device?.model);
  const name = normalizeText(
    `${device?.name || ""} ${device?.name_by_user || ""}`
  );
  return model.includes("external_spool") || name.includes("external_spool");
}
function isPrinterDevice(device) {
  return isBambuDevice(device) && !isAMSDevice(device) && !isExternalSpoolDevice(device) && !device.via_device_id;
}
function getDeviceEntities(hass, deviceId) {
  const registered = getRegisteredEntities(hass, deviceId);
  const available = getAvailableEntities(hass);
  return registered.map(
    (registryEntity) => available.find(
      (entity) => entity.entity_id === registryEntity.entity_id
    )
  ).filter(Boolean);
}
function findEntityByTranslation(entities, definition) {
  return entities.filter(
    (entity) => definition.keys.includes(entity.translation_key) && definition.domains.includes(entity.domain)
  );
}
function getUniqueCandidate(entities) {
  return entities.length === 1 ? entities[0] : null;
}
function detectPrinterDevices(hass) {
  return getRegisteredDevices(hass).filter(isPrinterDevice).map((device) => ({
    id: device.id,
    name: device.name_by_user || device.name,
    model: device.model || "",
    manufacturer: device.manufacturer || "",
    identifiers: device.identifiers || [],
    device
  }));
}
function detectPrinterEntities(hass, deviceId) {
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
function getAMSSlotNumber(entity) {
  const name = normalizeText(entity?.name);
  const entityId = normalizeText(entity?.entity_id);
  const match = name.match(/(?:emplacement|slot)_?(\d+)/) || entityId.match(/(?:emplacement|slot)_?(\d+)/);
  return match ? Number(match[1]) : null;
}
function getFilamentData(entity) {
  if (!entity) return null;
  const attributes = entity.attributes || {};
  const empty = attributes.empty === true || String(entity.state).toLowerCase() === "empty";
  return {
    entity_id: entity.entity_id,
    state: entity.state,
    empty,
    active: attributes.active === true,
    slot: attributes.slot ?? getAMSSlotNumber(entity),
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
function getAMSModuleData(hass, deviceOrId) {
  if (!hass?.states || !deviceOrId) return null;
  const device = typeof deviceOrId === "object" ? deviceOrId : getRegisteredDevices(hass).find(
    (item) => item.id === deviceOrId
  );
  if (!device || !isAMSDevice(device)) return null;
  const entities = getDeviceEntities(hass, device.id);
  const findAMSField = (field) => {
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
  const slotEntities = findAMSField("slots").map((entity) => ({
    entity,
    slotNumber: getAMSSlotNumber(entity)
  })).sort(
    (a, b) => (a.slotNumber ?? 999) - (b.slotNumber ?? 999)
  );
  const slots = slotEntities.map(
    (item) => getFilamentData(item.entity)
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
      humidity_index: humidityIndexEntity?.entity_id || "",
      temperature: temperatureEntity?.entity_id || "",
      slots: slotEntities.map(
        (item) => item.entity.entity_id
      )
    },
    active: activeEntity?.state === "on",
    status: statusEntity?.state ?? null,
    humidity: humidityEntity?.state ?? null,
    humidity_index: humidityIndexEntity?.state ?? null,
    temperature: temperatureEntity?.state ?? null,
    slot_count: slots.length,
    slots
  };
}
function detectAMSModules(hass, printerDeviceId) {
  if (!hass || !printerDeviceId) return [];
  return getRegisteredDevices(hass).filter(
    (device) => isAMSDevice(device) && device.via_device_id === printerDeviceId
  ).map((device) => getAMSModuleData(hass, device)).filter(Boolean);
}
function detectExternalSpool(hass, printerDeviceId) {
  if (!hass || !printerDeviceId) return null;
  const device = getRegisteredDevices(hass).find(
    (item) => isExternalSpoolDevice(item) && item.via_device_id === printerDeviceId
  );
  if (!device) return null;
  const entities = getDeviceEntities(hass, device.id);
  const active = entities.find(
    (entity) => entity.translation_key === "active_ams"
  );
  const spool = entities.find(
    (entity) => entity.translation_key === "external_spool"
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
function detectBambuEntities(hass, selectedPrinterId = "") {
  const printers = detectPrinterDevices(hass);
  const selectedPrinter = printers.find(
    (printer) => printer.id === selectedPrinterId
  ) || (printers.length === 1 ? printers[0] : null);
  const printerEntities = selectedPrinter ? detectPrinterEntities(hass, selectedPrinter.id) : {};
  const amsModules = selectedPrinter ? detectAMSModules(hass, selectedPrinter.id) : [];
  const externalSpool = selectedPrinter ? detectExternalSpool(hass, selectedPrinter.id) : null;
  const amsEntities = {};
  for (const [field, definition] of Object.entries(
    AMS_ENTITY_TYPES
  )) {
    amsEntities[field] = selectedPrinter ? amsModules.flatMap((module) => {
      const moduleDevice = getRegisteredDevices(hass).find((device) => device.id === module.device_id);
      if (!moduleDevice) return [];
      return findEntityByTranslation(
        getDeviceEntities(hass, moduleDevice.id),
        definition
      );
    }) : [];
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

// src/editor.js
var PRINTER_FIELDS = {
  progress: "Progression",
  current_layer: "Couche actuelle",
  total_layers: "Nombre total de couches",
  remaining_time: "Temps restant",
  stage: "\xC9tape d'impression",
  online: "\xC9tat en ligne",
  error: "Erreur d'impression",
  nozzle_temperature: "Temp\xE9rature de la buse",
  nozzle_target: "Temp\xE9rature cible de la buse",
  bed_temperature: "Temp\xE9rature du plateau",
  bed_target: "Temp\xE9rature cible du plateau",
  model_image: "Image du mod\xE8le",
  camera: "Cam\xE9ra",
  power: "Alimentation",
  pause: "Pause",
  resume: "Reprise",
  stop: "Arr\xEAt"
};
var AMS_FIELDS = {
  active: "\xC9tat actif",
  status: "Statut",
  humidity: "Humidit\xE9",
  humidity_index: "Indice d'humidit\xE9",
  temperature: "Temp\xE9rature"
};
var BambuLabCardEditor = class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._printerNameDraft = null;
    console.log("[BambuLab Editor] CONSTRUCTOR");
  }
  disconnectedCallback() {
    console.log("[BambuLab Editor] DISCONNECTED");
  }
  setConfig(config) {
    if (!this._config) {
      this._config = normalizeConfig(config);
      this._config.ams.modules ??= [];
      this._printerNameDraft = this._config.printer.name || "";
    }
    if (!this.shadowRoot.querySelector("#printerName")) {
      this.render();
    }
  }
  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot.querySelector("#printerName")) {
      this.render();
    }
  }
  fireConfigChanged() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true
      })
    );
  }
  updateConfig(section, key, value) {
    this._config = {
      ...this._config,
      [section]: {
        ...this._config[section],
        [key]: value
      }
    };
    this.fireConfigChanged();
  }
  addModule() {
    const modules = this._config.ams.modules;
    const usedNumbers = modules.map(
      (module) => Number(String(module.id || "").replace("ams_", ""))
    ).filter(
      (number2) => Number.isInteger(number2) && number2 > 0
    );
    let number = 1;
    while (usedNumbers.includes(number)) {
      number++;
    }
    const newModule = createAMSModule(number, "AMS");
    this._config = {
      ...this._config,
      ams: {
        ...this._config.ams,
        modules: [
          ...modules,
          newModule
        ]
      }
    };
    this.fireConfigChanged();
    this.render();
  }
  detectPrinterEntities() {
    if (!this._hass) return 0;
    const detected = detectBambuEntities(
      this._hass,
      this._config.printer.device_id || ""
    );
    const printerEntities = detected.printer || {};
    let updated = 0;
    for (const key of Object.keys(PRINTER_FIELDS)) {
      const currentEntity = this._config.printer[key];
      if (currentEntity) continue;
      const candidates = printerEntities[key] || [];
      if (candidates.length === 1) {
        this._config.printer[key] = candidates[0].entity_id;
        updated++;
      }
    }
    this.fireConfigChanged();
    this.render();
    return updated;
  }
  detectModules() {
    if (!this._hass) return 0;
    const detected = detectBambuEntities(
      this._hass,
      this._config.printer.device_id || ""
    );
    const detectedModules = detected.ams.modules || [];
    let updated = 0;
    for (const detectedModule of detectedModules) {
      let module = this._config.ams.modules.find(
        (item) => item.device_id === detectedModule.id || item.id === detectedModule.id
      );
      if (!module) {
        const usedNumbers = this._config.ams.modules.map(
          (item) => Number(String(item.id || "").replace("ams_", ""))
        ).filter(
          (number2) => Number.isInteger(number2) && number2 > 0
        );
        let number = 1;
        while (usedNumbers.includes(number)) {
          number++;
        }
        module = createAMSModule(
          number,
          "AMS",
          detectedModule.slot_count
        );
        module.device_id = detectedModule.id;
        module.name = detectedModule.name;
        this._config.ams.modules.push(module);
      }
      module.device_id = detectedModule.id;
      const detectedEntities = detectedModule.entities || {};
      for (const key of Object.keys(AMS_FIELDS)) {
        if (!module[key] && detectedEntities[key]) {
          module[key] = detectedEntities[key];
        }
      }
      const detectedSlots = detectedEntities.slots || [];
      const slotCount = Math.max(
        module.slots?.length || 0,
        detectedModule.slot_count || 0,
        detectedSlots.length
      );
      module.slots = Array.from(
        { length: slotCount },
        (_, index) => module.slots?.[index] || detectedSlots[index] || ""
      );
      updated++;
    }
    this.fireConfigChanged();
    this.render();
    return updated;
  }
  updateModule(index, key, value) {
    const currentModule = this._config.ams.modules[index];
    if (!currentModule) return;
    const updatedModule = {
      ...currentModule,
      [key]: value
    };
    if (key === "model") {
      const count = AMS_MODELS[value]?.slots || 4;
      updatedModule.slots = Array.from(
        { length: count },
        (_, slotIndex) => currentModule.slots?.[slotIndex] || ""
      );
    }
    this._config = {
      ...this._config,
      ams: {
        ...this._config.ams,
        modules: this._config.ams.modules.map(
          (module, moduleIndex) => moduleIndex === index ? updatedModule : module
        )
      }
    };
    console.log("[DEBUG AMS]", {
      modele: this._config.ams.modules[index].model,
      nombreEmplacements: this._config.ams.modules[index].slots.length
    });
    this.fireConfigChanged();
    this.render();
  }
  removeModule(index) {
    this._config = {
      ...this._config,
      ams: {
        ...this._config.ams,
        modules: this._config.ams.modules.filter(
          (_, moduleIndex) => moduleIndex !== index
        )
      }
    };
    this.fireConfigChanged();
    this.render();
  }
  entityOptions(current = "") {
    const entities = getAvailableEntities(this._hass);
    return `
      <option value="">Non configur\xE9</option>

      ${entities.map((entity) => `
        <option
          value="${entity.entity_id}"
          ${current === entity.entity_id ? "selected" : ""}
        >
          ${entity.name} (${entity.entity_id})
        </option>
      `).join("")}
    `;
  }
  renderSlotPreview(slot) {
    if (!slot) {
      return `
        <div class="slot-preview">
          <strong>Emplacement non d\xE9tect\xE9</strong>
        </div>
      `;
    }
    const color = slot.color || "#00000000";
    return `
      <div class="slot-preview">
        <div
          class="slot-color"
          style="background-color:${color}"
        ></div>

        <div class="slot-details">
          <strong>
            ${slot.empty ? "Bobine vide" : slot.name || "Filament inconnu"}
          </strong>

          <span>
            ${slot.empty ? "Aucun filament" : slot.type || "Type inconnu"}
          </span>

          <span>
            ${slot.color_name || "Couleur inconnue"}
          </span>

          <span>
            ${slot.remaining === null ? "Quantit\xE9 inconnue" : `${slot.remaining}% restant`}
          </span>

          ${slot.active ? `
            <span class="active">Bobine active</span>
          ` : ""}
        </div>
      </div>
    `;
  }
  escapeHTML(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }
  render() {
    if (!this._config || !this._hass) return;
    const detected = detectBambuEntities(
      this._hass,
      this._config.printer.device_id || ""
    );
    const detectedPrinters = detected.printers || [];
    const detectedModules = detected.ams.modules || [];
    this.shadowRoot.innerHTML = `
      <style>
        .section {
          margin-bottom: 24px;
        }

        .field {
          margin-bottom: 12px;
        }

        label {
          display: block;
          margin-bottom: 5px;
          font-weight: 500;
        }

        input,
        select {
          box-sizing: border-box;
          width: 100%;
          padding: 10px;
          border-radius: 6px;
          border: 1px solid var(--divider-color);
          background: var(--card-background-color);
          color: var(--primary-text-color);
        }

        button {
          padding: 9px 14px;
          border: 0;
          border-radius: 6px;
          cursor: pointer;
          background: var(--primary-color);
          color: white;
        }

        .module {
          padding: 14px;
          margin: 14px 0;
          border: 1px solid var(--divider-color);
          border-radius: 10px;
        }

        .description {
          color: var(--secondary-text-color);
          font-size: 12px;
        }

        .remove {
          background: var(--error-color, #d9534f);
          margin-top: 10px;
        }

        .slot-preview {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px;
          margin: 8px 0;
          border-radius: 8px;
          background: var(--secondary-background-color);
        }

        .slot-color {
          width: 32px;
          height: 32px;
          flex-shrink: 0;
          border-radius: 50%;
          border: 1px solid var(--divider-color);
        }

        .slot-details {
          display: flex;
          flex-direction: column;
          gap: 3px;
          font-size: 12px;
        }

        .active {
          color: var(--success-color, #62e6bd);
          font-weight: bold;
        }
      </style>

      <div class="section">
        <h3>Imprimante</h3>

      <div class="field">
        <label>Imprimante Home Assistant d\xE9tect\xE9e</label>

        <select id="printerDevice">
          <option value="">S\xE9lectionner une imprimante</option>

          ${detectedPrinters.map((printer) => `
            <option
              value="${printer.id}"
              ${this._config.printer.device_id === printer.id ? "selected" : ""}
            >
              ${this.escapeHTML(printer.name)} (${this.escapeHTML(printer.model)})
            </option>
          `).join("")}
        </select>
      </div>

        <div class="field">
          <label>Nom de l'imprimante</label>

          <input
            id="printerName"
            value="${this.escapeHTML(
      this._printerNameDraft ?? this._config.printer.name ?? ""
    )}"
          />
        </div>

        <div class="field">
          <label>Mod\xE8le</label>

          <select id="printerModel">
            <option value="">S\xE9lectionner un mod\xE8le</option>

            ${[
      "A1",
      "A1 Mini",
      "P1P",
      "P1S",
      "X1",
      "X1 Carbon",
      "X1E",
      "H2D",
      "H2S"
    ].map((model) => `
              <option
                value="${model}"
                ${this._config.printer.model === model ? "selected" : ""}
              >
                ${model}
              </option>
            `).join("")}
          </select>
        </div>
      </div>

      <div class="section">
        <h3>Entit\xE9s de l'imprimante</h3>

        ${Object.entries(PRINTER_FIELDS).map(([key, label]) => `
          <div class="field">
            <label>${label}</label>

            <select data-printer-field="${key}">
              ${this.entityOptions(this._config.printer[key])}
            </select>
          </div>
        `).join("")}
      </div>

      <div class="section">
        <h3>Modules AMS</h3>

        <p class="description">
          ${detectedModules.length}
          module(s) d\xE9tect\xE9(s) automatiquement.
        </p>

        <div id="modules">
          ${this._config.ams.modules.map((module, index) => {
      const detectedModule = detectedModules.find(
        (item) => item.id === module.device_id || item.id === module.id
      );
      return `
              <div class="module">
                <h4>${module.name}</h4>

                <div class="field">
                  <label>Nom du module</label>

                  <input
                    data-module="${index}"
                    data-key="name"
                    value="${module.name || ""}"
                  />
                </div>

                <div class="field">
                  <label>Mod\xE8le</label>

                  <select
                    data-module="${index}"
                    data-key="model"
                  >
                    ${Object.entries(AMS_MODELS).map(([model, details]) => `
                      <option
                        value="${model}"
                        ${module.model === model ? "selected" : ""}
                      >
                        ${model} (${details.slots} emplacement${details.slots > 1 ? "s" : ""})
                      </option>
                    `).join("")}
                  </select>
                </div>

                <h4>Entit\xE9s AMS</h4>

                ${Object.entries(AMS_FIELDS).map(([key, label]) => `
                  <div class="field">
                    <label>${label}</label>

                    <select
                      data-module="${index}"
                      data-key="${key}"
                    >
                      ${this.entityOptions(module[key])}
                    </select>
                  </div>
                `).join("")}

                <h4>Aper\xE7u des bobines d\xE9tect\xE9es</h4>

                ${detectedModule?.slots?.length ? detectedModule.slots.map(
        (slot) => this.renderSlotPreview(slot)
      ).join("") : `<p class="description">Aucune bobine d\xE9tect\xE9e.</p>`}

                <h4>Configuration des emplacements</h4>

                ${(module.slots || []).map((slot, slotIndex) => `
                  <div class="field">
                    <label>Emplacement ${slotIndex + 1}</label>

                    <select
                      data-module="${index}"
                      data-slot="${slotIndex}"
                    >
                      ${this.entityOptions(slot)}
                    </select>
                  </div>
                `).join("")}

                <button
                  class="remove"
                  data-remove="${index}"
                >
                  Supprimer ce module
                </button>
              </div>
            `;
    }).join("")}
        </div>

        <button id="detectModules">
          D\xE9tecter les AMS
        </button>

        <button id="addModule">
          + Ajouter un AMS
        </button>
      </div>
    `;
    const printerNameInput = this.shadowRoot.querySelector("#printerName");
    printerNameInput.addEventListener("input", (event) => {
      this._printerNameDraft = event.target.value;
      console.log(
        "[BambuLab Editor] INPUT :",
        event.target.value
      );
    });
    printerNameInput.addEventListener("change", (event) => {
      this._printerNameDraft = event.target.value;
      this.updateConfig(
        "printer",
        "name",
        this._printerNameDraft
      );
    });
    this.shadowRoot.querySelector("#printerDevice").addEventListener("change", (event) => {
      this._config.printer.device_id = event.target.value;
      const selectedPrinter = detectedPrinters.find(
        (printer) => printer.id === event.target.value
      );
      if (selectedPrinter) {
        this._config.printer.name = selectedPrinter.name;
        const modelAliases = {
          "X1C": "X1 Carbon",
          "X1 Carbon": "X1 Carbon"
        };
        this._config.printer.model = modelAliases[selectedPrinter.model] || selectedPrinter.model;
        this._printerNameDraft = selectedPrinter.name;
      }
      this.fireConfigChanged();
      this.render();
    });
    this.shadowRoot.querySelector("#printerModel").addEventListener("change", (event) => {
      this.updateConfig(
        "printer",
        "model",
        event.target.value
      );
    });
    this.shadowRoot.querySelectorAll("[data-printer-field]").forEach((select) => {
      select.addEventListener("change", (event) => {
        this.updateConfig(
          "printer",
          event.target.dataset.printerField,
          event.target.value
        );
      });
    });
    this.shadowRoot.querySelectorAll("[data-module]").forEach((input) => {
      input.addEventListener("change", (event) => {
        const index = Number(event.target.dataset.module);
        const key = event.target.dataset.key;
        console.log(
          "[BambuLab Editor] Module modifi\xE9 :",
          key,
          event.target.value
        );
        const slot = event.target.dataset.slot;
        if (slot !== void 0) {
          this._config.ams.modules[index].slots[Number(slot)] = event.target.value;
          this.fireConfigChanged();
        } else {
          this.updateModule(index, key, event.target.value);
        }
      });
    });
    this.shadowRoot.querySelector("#detectModules").addEventListener("click", () => {
      this.detectModules();
    });
    this.shadowRoot.querySelector("#addModule").addEventListener("click", () => {
      this.addModule();
    });
    this.shadowRoot.querySelectorAll("[data-remove]").forEach((button) => {
      button.addEventListener("click", (event) => {
        this.removeModule(
          Number(event.target.dataset.remove)
        );
      });
    });
  }
};
if (!customElements.get("bambulab-card-editor-v2")) {
  customElements.define(
    "bambulab-card-editor-v2",
    BambuLabCardEditor
  );
}

// src/bambulab-card.js
var BambuLabCard = class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
  }
  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Configuration BambuLab Card invalide.");
    }
    this._config = normalizeConfig(config);
    this.render();
  }
  set hass(hass) {
    this._hass = hass;
    this.render();
  }
  get hass() {
    return this._hass;
  }
  getConfig() {
    return this._config;
  }
  getCardSize() {
    return 8;
  }
  static getConfigElement() {
    return document.createElement("bambulab-card-editor-v2");
  }
  static getStubConfig() {
    return {
      type: "custom:bambulab-card",
      printer: {},
      ams: { modules: [] },
      display: {}
    };
  }
  escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }
  getState(entityId) {
    return getEntity(this._hass, entityId);
  }
  getValue(entityId, fallback = "\u2014") {
    const entity = this.getState(entityId);
    if (!entity || ["unknown", "unavailable"].includes(entity.state)) {
      return fallback;
    }
    return entity.state;
  }
  getNumber(entityId) {
    const value = Number(this.getValue(entityId, NaN));
    return Number.isFinite(value) ? value : 0;
  }
  formatRemainingTime(entityId) {
    const raw = this.getNumber(entityId);
    if (raw <= 0) return "\u2014";
    const totalMinutes = Math.round(raw * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0) return `${hours}h${String(minutes).padStart(2, "0")}`;
    return `${minutes} min`;
  }
  renderAMS() {
    const modules = this._config?.ams?.modules || [];
    if (!this._config?.display?.show_ams || modules.length === 0) {
      return "";
    }
    const escape = (value) => this.escapeHTML(value);
    const getSlotData = (entityId) => {
      const entity = this.getState(entityId);
      if (!entity) return null;
      const attributes = entity.attributes || {};
      return {
        empty: attributes.empty === true || String(entity.state).toLowerCase() === "empty",
        name: attributes.name || "Filament inconnu",
        type: attributes.type || "Type inconnu",
        color: attributes.color || "#00000000",
        colorName: attributes.color_name || "Couleur inconnue",
        remaining: attributes.remaining,
        active: attributes.active === true
      };
    };
    return `
      <div class="ams-section">
        <div class="ams-header">
          <span>AMS</span>
          <span>${modules.length} MODULE(S)</span>
        </div>

        ${modules.map((module, index) => {
      const online = this.getValue(this._config.printer.online, "off") === "on";
      const activeEntity = this.getState(module.active);
      const active = online && activeEntity?.state === "on";
      const status = !online ? "HORS LIGNE" : active ? "ACTIF" : "EN VEILLE";
      const statusColor = !online ? "#ff6262" : active ? "#62e6bd" : "#8795a7";
      const humidity = this.getValue(module.humidity);
      const temperature = this.getValue(module.temperature);
      return `
            <div class="ams-module">
              <div class="ams-module-header">
                <strong>${escape(module.name || `AMS ${index + 1}`)}</strong>
                <span style="color:${statusColor}">
                  \u25CF ${status}
                </span>
              </div>

              <div class="ams-details">
                <span>Humidit\xE9 : ${escape(humidity)}%</span>
                <span>Temp\xE9rature : ${escape(temperature)}\xB0C</span>
              </div>

              <div class="ams-slots">
                ${(module.slots || []).slice(0, AMS_MODELS[module.model]?.slots || module.slots.length).map((entityId, slotIndex) => {
        const slot = getSlotData(entityId);
        if (!slot || slot.empty) {
          return `
                      <div class="ams-slot">
                        <img
                          class="ams-spool-empty"
                          src="/local/bambu/bobine_vide.png"
                          alt="Bobine vide"
                        />
                        <div class="ams-slot-info">
                          <strong>Bobine ${slotIndex + 1}</strong>
                          <span>Vide</span>
                        </div>
                      </div>
                    `;
        }
        return `
                    <div class="ams-slot">
                      <div class="ams-spool">
                        <img
                          class="ams-spool-base"
                          src="/local/bambu/bobine_vide.png"
                          alt=""
                        />
                        <div
                          class="ams-spool-color"
                          style="background-color:${escape(slot.color)}"
                        ></div>
                        <img
                          class="ams-spool-reflections"
                          src="/local/bambu/filament_reflets.png"
                          alt=""
                        />
                      </div>

                      <div class="ams-slot-info">
                        <strong>${escape(slot.name)}</strong>
                        <span>${escape(slot.type)}</span>
                        <span>${escape(slot.colorName)}</span>
                        <span>
                          ${slot.remaining == null ? "Quantit\xE9 inconnue" : `${escape(slot.remaining)}% restant`}
                        </span>
                        ${slot.active ? `<span class="ams-active">EN UTILISATION</span>` : ""}
                      </div>
                    </div>
                  `;
      }).join("")}
              </div>
            </div>
          `;
    }).join("")}
      </div>
    `;
  }
  render() {
    if (!this._config || !this._hass) return;
    const printer = this._config.printer;
    const display = this._config.display;
    const online = this.getValue(printer.online, "off") === "on";
    const error = this.getValue(printer.error, "off") === "on";
    const progress = Math.max(
      0,
      Math.min(100, this.getNumber(printer.progress))
    );
    const stage = this.getValue(printer.stage, "idle");
    const printing = online && progress > 0 && stage !== "idle";
    const currentLayer = printing ? this.getValue(printer.current_layer, "0") : "0";
    const totalLayers = printing ? this.getValue(printer.total_layers, "0") : "0";
    const remainingTime = printing ? this.formatRemainingTime(printer.remaining_time) : "\u2014";
    const nozzleTemperature = this.getValue(
      printer.nozzle_temperature,
      "0"
    );
    const nozzleTarget = this.getValue(
      printer.nozzle_target,
      "0"
    );
    const bedTemperature = this.getValue(
      printer.bed_temperature,
      "0"
    );
    const bedTarget = this.getValue(
      printer.bed_target,
      "0"
    );
    const modelEntity = this.getState(printer.model_image);
    const modelImage = modelEntity?.attributes?.entity_picture;
    const printerStatus = error ? "ERREUR" : online ? "EN LIGNE" : "HORS LIGNE";
    const statusColor = error || !online ? "#ff6262" : "#62e6bd";
    const printerName = this.escapeHTML(
      printer.name || "Bambu Lab"
    );
    const stageLabel = this.escapeHTML(
      stage.replaceAll("_", " ").toUpperCase()
    );
    const imageHTML = modelImage ? `<img class="model-image" src="${this.escapeHTML(modelImage)}" alt="Mod\xE8le en cours d'impression">` : `
        <div class="visual-placeholder">
          <div class="printer-icon">3D</div>
          <span>${online ? "IMPRIMANTE CONNECT\xC9E" : "IMPRIMANTE HORS LIGNE"}</span>
        </div>
      `;
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
        }

        * {
          box-sizing: border-box;
        }

        .card {
          width: 100%;
          padding: 18px;
          border-radius: 22px;
          background: linear-gradient(
            145deg,
            #192b40,
            #0c1726 75%
          );
          border: 1px solid #344b63;
          box-shadow: 0 8px 24px rgba(0,0,0,.25);
          color: #eef5fc;
          font-family: var(--primary-font-family, sans-serif);
          overflow: hidden;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 18px;
        }

        .printer-name {
          font-size: 19px;
          font-weight: 700;
          letter-spacing: .2px;
        }

        .subtitle {
          margin-top: 4px;
          font-size: 10px;
          letter-spacing: 2px;
          color: #879bb0;
        }

        .status {
          flex-shrink: 0;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .5px;
          color: ${statusColor};
        }

        .main {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 14px;
          align-items: stretch;
        }

        .visual {
          min-height: 190px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          border-radius: 16px;
          background: rgba(5, 14, 25, .48);
          border: 1px solid rgba(115, 145, 174, .18);
        }

        .model-image {
          width: 100%;
          height: 190px;
          object-fit: contain;
        }

        .visual-placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          color: #8297ad;
          font-size: 9px;
          letter-spacing: 1.4px;
          text-align: center;
        }

        .printer-icon {
          width: 58px;
          height: 58px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #39b9e9;
          border-radius: 15px;
          color: #39b9e9;
          font-size: 20px;
          font-weight: 800;
        }

        .info {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 12px;
          padding: 14px;
          border-radius: 16px;
          background: rgba(5, 14, 25, .48);
          border: 1px solid rgba(115, 145, 174, .18);
        }

        .section-label {
          color: #8499af;
          font-size: 9px;
          letter-spacing: 1.5px;
          font-weight: 700;
        }

        .stage {
          margin-top: 7px;
          color: #f0f6fc;
          font-size: 13px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .stats {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .stat-value {
          margin-top: 5px;
          color: #eef5fc;
          font-size: 17px;
          font-weight: 700;
        }

        .temperatures {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          margin-top: 14px;
        }

        .temperature {
          padding: 10px;
          border-radius: 12px;
          background: rgba(255,255,255,.045);
        }

        .temperature-label {
          color: #91a5b9;
          font-size: 9px;
          letter-spacing: 1px;
        }

        .temperature-value {
          margin-top: 5px;
          font-size: 15px;
          font-weight: 700;
        }

        
        .ams-section {
          margin-top: 16px;
          padding: 14px;
          border-radius: 16px;
          background: rgba(5, 14, 25, .48);
          border: 1px solid rgba(115, 145, 174, .18);
        }

        .ams-header,
        .ams-module-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }

        .ams-header {
          margin-bottom: 12px;
          color: #eef5fc;
          font-size: 13px;
          font-weight: 800;
        }

        .ams-module {
          padding: 12px;
          margin-top: 10px;
          border-radius: 12px;
          background: rgba(255,255,255,.035);
        }

        .ams-module-header {
          font-size: 12px;
        }

        .ams-details {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          margin-top: 10px;
          color: #91a5b9;
          font-size: 10px;
        }

        .ams-slots {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
          margin-top: 14px;
        }

        .ams-slot {
          min-width: 0;
          padding: 8px 5px;
          border-radius: 10px;
          background: rgba(255,255,255,.045);
          text-align: center;
        }

        .ams-slot img {
          width: 100%;
          height: 65px;
          object-fit: contain;
        }

        
        .ams-spool {
          position: relative;
          width: 100%;
          max-width: 100px;
          aspect-ratio: 1 / 1;
          margin: 0 auto;
        }

        .ams-spool-base,
        .ams-spool-color,
        .ams-spool-reflections {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .ams-spool-base {
          z-index: 1;
        }

        .ams-spool-color {
          z-index: 2;
          mask-image: url("/local/bambu/filament_couleur.png");
          -webkit-mask-image: url("/local/bambu/filament_couleur.png");
          mask-size: contain;
          -webkit-mask-size: contain;
          mask-position: center;
          -webkit-mask-position: center;
          mask-repeat: no-repeat;
          -webkit-mask-repeat: no-repeat;
        }

        .ams-spool-reflections {
          z-index: 3;
          pointer-events: none;
        }

        .ams-spool-empty {
          width: 100%;
          max-width: 100px;
          aspect-ratio: 1 / 1;
          object-fit: contain;
          display: block;
          margin: 0 auto;
        }


        .ams-slot-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
          overflow-wrap: anywhere;
          color: #91a5b9;
          font-size: 9px;
        }

        .ams-slot-info strong {
          color: #eef5fc;
          font-size: 10px;
        }

        .ams-active {
          color: #62e6bd;
          font-weight: 800;
        }

        @media (max-width: 430px) {
          .ams-slots {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        .progress-section {
          margin-top: 16px;
          padding: 13px 14px;
          border-radius: 14px;
          background: rgba(5, 14, 25, .48);
          border: 1px solid rgba(115, 145, 174, .18);
        }

        .progress-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }

        .progress-value {
          color: #39b9e9;
          font-size: 15px;
          font-weight: 800;
        }

        .progress-track {
          width: 100%;
          height: 7px;
          overflow: hidden;
          border-radius: 10px;
          background: #26394d;
        }

        .progress-fill {
          width: ${progress}%;
          height: 100%;
          border-radius: inherit;
          background: linear-gradient(90deg, #168fc4, #42d4f4);
          transition: width .3s ease;
        }

        .progress-footer {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-top: 9px;
          color: #91a5b9;
          font-size: 10px;
        }

        @media (max-width: 430px) {
          .main {
            grid-template-columns: 1fr;
          }

          .visual {
            min-height: 160px;
          }

          .model-image {
            height: 160px;
          }
        }
      </style>

      <div class="card">
        <div class="header">
          <div>
            <div class="printer-name">${printerName}</div>
            <div class="subtitle">3D PRINTING</div>
          </div>

          <div class="status">
            \u25CF ${printerStatus}
          </div>
        </div>

        <div class="main">
          <div class="visual">
            ${imageHTML}
          </div>

          <div class="info">
            <div>
              <div class="section-label">\xC9TAT D'IMPRESSION</div>
              <div class="stage">${stageLabel}</div>
            </div>

            <div class="stats">
              <div>
                <div class="section-label">COUCHE</div>
                <div class="stat-value">
                  ${this.escapeHTML(currentLayer)}
                  <span style="color:#8297ad;font-size:12px">
                    / ${this.escapeHTML(totalLayers)}
                  </span>
                </div>
              </div>

              <div>
                <div class="section-label">TEMPS RESTANT</div>
                <div class="stat-value">${this.escapeHTML(remainingTime)}</div>
              </div>
            </div>
          </div>
        </div>

        ${display.show_temperatures ? `
          <div class="temperatures">
            <div class="temperature">
              <div class="temperature-label">BUSE</div>
              <div class="temperature-value">
                ${this.escapeHTML(nozzleTemperature)}\xB0 /
                ${this.escapeHTML(nozzleTarget)}\xB0C
              </div>
            </div>

            <div class="temperature">
              <div class="temperature-label">PLATEAU</div>
              <div class="temperature-value">
                ${this.escapeHTML(bedTemperature)}\xB0 /
                ${this.escapeHTML(bedTarget)}\xB0C
              </div>
            </div>
          </div>
        ` : ""}
        
        ${this.renderAMS()}
        
        <div class="progress-section">
          <div class="progress-header">
            <div class="section-label">PROGRESSION</div>
            <div class="progress-value">${progress.toFixed(0)}%</div>
          </div>

          <div class="progress-track">
            <div class="progress-fill"></div>
          </div>

          <div class="progress-footer">
            <span>${printing ? "IMPRESSION EN COURS" : "EN ATTENTE"}</span>
            <span>${progress.toFixed(0)} %</span>
          </div>
        </div>
      </div>
    `;
  }
};
if (!customElements.get("bambulab-card")) {
  customElements.define("bambulab-card", BambuLabCard);
}
