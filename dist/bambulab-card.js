// src/config.js
var DEFAULT_CONFIG = {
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
function normalizeConfig(config = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...config,
    printer: {
      ...DEFAULT_CONFIG.printer,
      ...config.printer || {}
    },
    ams: {
      ...DEFAULT_CONFIG.ams,
      ...config.ams || {}
    },
    display: {
      ...DEFAULT_CONFIG.display,
      ...config.display || {}
    }
  };
}
function getEntity(hass, entityId) {
  if (!hass || !entityId) {
    return void 0;
  }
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
    state: entity.state
  })).sort(
    (a, b) => a.name.localeCompare(b.name, "fr")
  );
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
  humidity: ["humidity", "humidite"],
  humidity_index: ["humidity_index", "indice_d_humidite"],
  temperature: ["ams_temperature", "ams_temperature"],
  status: ["ams_status", "ams_statut"]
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
  const amsEntities = {};
  for (const [type, keywords] of Object.entries(
    AMS_ENTITY_TYPES
  )) {
    amsEntities[type] = findCandidates(
      entities,
      keywords
    );
  }
  const amsSlots = entities.filter(
    (entity) => /ams.*(emplacement|slot|filament)|(?:emplacement|slot).*ams/i.test(normalizeText(entity.entity_id))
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
var BambuLabCardEditor = class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
  }
  setConfig(config) {
    this._config = normalizeConfig(config);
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
  render() {
    if (!this._config || !this._hass) {
      return;
    }
    const entities = getAvailableEntities(this._hass);
    const detected = detectBambuEntities(this._hass);
    const models = [
      "A1",
      "A1 Mini",
      "P1P",
      "P1S",
      "X1",
      "X1 Carbon",
      "X1E",
      "H2D",
      "H2S"
    ];
    const entityOptions = (field) => {
      const candidates = detected.printer[field] || [];
      const current = this._config.printer[field];
      const ordered = [
        ...candidates,
        ...entities.filter(
          (entity) => !candidates.some(
            (candidate) => candidate.entity_id === entity.entity_id
          )
        )
      ];
      return `
        <option value="">Non configur\xE9</option>
        ${ordered.map((entity) => `
          <option
            value="${entity.entity_id}"
            ${current === entity.entity_id ? "selected" : ""}
          >
            ${entity.name} (${entity.entity_id})
          </option>
        `).join("")}
      `;
    };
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

        input, select {
          box-sizing: border-box;
          width: 100%;
          padding: 10px;
          border-radius: 6px;
          border: 1px solid var(--divider-color);
          background: var(--card-background-color);
          color: var(--primary-text-color);
        }

        .description {
          color: var(--secondary-text-color);
          font-size: 12px;
          margin-top: 5px;
        }

        h3 {
          margin-bottom: 14px;
        }
      </style>

      <div class="section">
        <h3>Imprimante</h3>

        <div class="field">
          <label>Nom de l'imprimante</label>
          <input id="printerName" />
        </div>

        <div class="field">
          <label>Mod\xE8le</label>
          <select id="printerModel">
            <option value="">S\xE9lectionner un mod\xE8le</option>
            ${models.map((model2) => `
              <option value="${model2}">${model2}</option>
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
              ${entityOptions(key)}
            </select>
          </div>
        `).join("")}

        <p class="description">
          Les entit\xE9s d\xE9tect\xE9es sont propos\xE9es en premier.
          Tu peux \xE9galement choisir manuellement une autre entit\xE9.
        </p>
      </div>

      <div class="section">
        <h3>D\xE9tection AMS</h3>

        <p>
          ${Object.keys(detected.ams.modules).length}
          module(s) AMS potentiel(s) d\xE9tect\xE9(s).
        </p>

        <p class="description">
          ${entities.filter(
      (entity) => entity.entity_id.includes("ams")
    ).length}
          entit\xE9(s) contenant \xAB AMS \xBB trouv\xE9e(s).
        </p>
      </div>
    `;
    const name = this.shadowRoot.querySelector("#printerName");
    const model = this.shadowRoot.querySelector("#printerModel");
    name.value = this._config.printer.name || "";
    model.value = this._config.printer.model || "";
    name.addEventListener("change", (event) => {
      this.updateConfig("printer", "name", event.target.value);
    });
    model.addEventListener("change", (event) => {
      this.updateConfig("printer", "model", event.target.value);
    });
    this.shadowRoot.querySelectorAll("[data-printer-field]").forEach((select) => {
      select.addEventListener("change", (event) => {
        const field = event.target.dataset.printerField;
        this.updateConfig(
          "printer",
          field,
          event.target.value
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
