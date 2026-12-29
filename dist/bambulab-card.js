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
  const slotCount = getAMSModuleSlotCount(
    model,
    existingSlots.length
  );
  return {
    ...createAMSModule(index, model, slotCount),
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
  if (!hass?.states) {
    return [];
  }
  return Object.entries(hass.states).map(([entityId, entity]) => ({
    entity_id: entityId,
    name: entity.attributes?.friendly_name || entityId,
    domain: entityId.split(".")[0],
    state: entity.state,
    attributes: entity.attributes || {}
  })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
var PRINTER_ENTITY_TYPES = {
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
var AMS_ENTITY_TYPES = {
  active: ["ams_active", "ams_actif"],
  status: ["ams_status", "ams_statut"],
  humidity: ["humidity", "humidite"],
  humidity_index: ["humidity_index", "indice_d_humidite"],
  temperature: ["ams_temperature"]
};
function normalizeText(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_");
}
function findCandidates(entities, keywords) {
  return entities.filter((entity) => {
    const searchableText = normalizeText(
      `${entity.entity_id} ${entity.name}`
    );
    return keywords.some(
      (keyword) => searchableText.includes(normalizeText(keyword))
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
function getFilamentData(entity) {
  if (!entity) {
    return null;
  }
  const attributes = entity.attributes || {};
  const empty = attributes.empty === true || String(entity.state).toLowerCase() === "empty";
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
function getAMSModuleData(hass, moduleNumber) {
  if (!hass?.states || !moduleNumber) {
    return null;
  }
  const entities = getAvailableEntities(hass);
  const prefix = `ams_${moduleNumber}_`;
  const moduleEntities = entities.filter(
    (entity) => normalizeText(entity.entity_id.split(".").slice(1).join(".")).startsWith(prefix)
  );
  const findEntity = (suffix, domains = ["sensor"]) => moduleEntities.find(
    (entity) => domains.includes(entity.domain) && entity.entity_id === `${entity.domain}.${prefix}${suffix}`
  );
  const activeEntity = findEntity(
    "actif",
    ["binary_sensor", "sensor"]
  );
  const statusEntity = findEntity("statut");
  const humidityEntity = findEntity("humidite");
  const humidityIndexEntity = findEntity("indice_d_humidite");
  const temperatureEntity = findEntity("temperature");
  const slotEntities = moduleEntities.map((entity) => ({
    entity,
    slotNumber: getAMSSlotNumber(entity.entity_id)
  })).filter(
    (item) => item.entity.domain === "sensor" && item.slotNumber !== null
  ).sort((a, b) => a.slotNumber - b.slotNumber);
  const slots = slotEntities.map(
    (item) => getFilamentData(item.entity)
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
function detectAMSModules(hass) {
  const entities = getAvailableEntities(hass);
  const moduleNumbers = /* @__PURE__ */ new Set();
  for (const entity of entities) {
    const moduleNumber = getAMSModuleNumber(entity.entity_id);
    if (moduleNumber !== null) {
      moduleNumbers.add(moduleNumber);
    }
  }
  return Array.from(moduleNumbers).sort((a, b) => a - b).map((number) => getAMSModuleData(hass, number)).filter(Boolean);
}
function detectBambuEntities(hass) {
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
  }
  setConfig(config) {
    this._config = normalizeConfig(config);
    this._config.ams.modules ??= [];
    this.render();
  }
  set hass(hass) {
    this._hass = hass;
    this.render();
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
    const usedNumbers = this._config.ams.modules.map(
      (module) => Number(String(module.id || "").replace("ams_", ""))
    ).filter(
      (number2) => Number.isInteger(number2) && number2 > 0
    );
    let number = 1;
    while (usedNumbers.includes(number)) {
      number++;
    }
    this._config.ams.modules.push(
      createAMSModule(number, "AMS")
    );
    this.fireConfigChanged();
    this.render();
  }
  detectModules() {
    if (!this._hass) return 0;
    const detected = detectBambuEntities(this._hass);
    const detectedModules = detected.ams.modules || [];
    let updated = 0;
    for (const detectedModule of detectedModules) {
      let module = this._config.ams.modules.find(
        (item) => item.id === detectedModule.id
      );
      const number = Number(
        detectedModule.id.replace("ams_", "")
      );
      if (!module) {
        module = createAMSModule(
          number,
          "AMS",
          detectedModule.slot_count
        );
        module.id = detectedModule.id;
        module.name = detectedModule.name;
        this._config.ams.modules.push(module);
      }
      const detectedEntities = detectedModule.entities || {};
      for (const key of Object.keys(AMS_FIELDS)) {
        if (!module[key] && detectedEntities[key]) {
          module[key] = detectedEntities[key];
        }
      }
      const detectedSlots = detectedModule.slots || [];
      const slotCount = Math.max(
        module.slots?.length || 0,
        detectedSlots.length
      );
      module.slots = Array.from(
        { length: slotCount },
        (_, index) => module.slots?.[index] || detectedSlots[index]?.entity_id || ""
      );
      updated++;
    }
    this.fireConfigChanged();
    this.render();
    return updated;
  }
  updateModule(index, key, value) {
    const module = this._config.ams.modules[index];
    if (!module) return;
    module[key] = value;
    if (key === "model") {
      const count = AMS_MODELS[value]?.slots || 4;
      module.slots = Array.from(
        { length: count },
        (_, slotIndex) => module.slots?.[slotIndex] || ""
      );
    }
    this.fireConfigChanged();
    this.render();
  }
  removeModule(index) {
    this._config.ams.modules.splice(index, 1);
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
  render() {
    if (!this._config || !this._hass) return;
    const detected = detectBambuEntities(this._hass);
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
          <label>Nom de l'imprimante</label>

          <input
            id="printerName"
            value="${this._config.printer.name || ""}"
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
        (item) => item.id === module.id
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
    this.shadowRoot.querySelector("#printerName").addEventListener("change", (event) => {
      this.updateConfig(
        "printer",
        "name",
        event.target.value
      );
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
if (!customElements.get("bambulab-card-editor")) {
  customElements.define(
    "bambulab-card-editor",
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
    return 5;
  }
  static getConfigElement() {
    return document.createElement("bambulab-card-editor");
  }
  static getStubConfig() {
    return {
      type: "custom:bambulab-card",
      printer: {},
      ams: {
        modules: []
      },
      display: {}
    };
  }
  render() {
    if (!this._config || !this._hass) {
      return;
    }
    const printerOnline = getEntity(
      this._hass,
      this._config.printer.online
    );
    const online = printerOnline?.state === "on";
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
        }

        .card {
          padding: 16px;
          border-radius: 12px;
          background: #182332;
          color: white;
          font-family: sans-serif;
        }

        .status {
          color: ${online ? "#62e6bd" : "#ff6262"};
        }
      </style>

      <div class="card">
        <p>${this._config.printer.name}</p>
        <p class="status">
          ${online ? "EN LIGNE" : "HORS LIGNE"}
        </p>
      </div>
    `;
  }
};
if (!customElements.get("bambulab-card")) {
  customElements.define("bambulab-card", BambuLabCard);
}
