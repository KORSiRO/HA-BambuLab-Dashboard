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
  if (!hass || !hass.states) {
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
function findEntities(hass, domain) {
  return getAvailableEntities(hass).filter(
    (entity) => entity.domain === domain
  );
}

// src/editor.js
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
    if (!this._config || !this._hass) return;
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
    const onlineEntities = findEntities(
      this._hass,
      "binary_sensor"
    );
    this.shadowRoot.innerHTML = `
      <style>
        .section {
          margin-bottom: 20px;
        }

        label {
          display: block;
          margin-bottom: 6px;
          font-weight: 500;
        }

        input, select {
          box-sizing: border-box;
          width: 100%;
          padding: 10px;
          margin-bottom: 12px;
          border-radius: 6px;
          border: 1px solid var(--divider-color);
          background: var(--card-background-color);
          color: var(--primary-text-color);
        }
      </style>

      <div class="section">
        <h3>Imprimante</h3>

        <label>Nom de l'imprimante</label>
        <input id="printerName" />

        <label>Mod\xE8le</label>
        <select id="printerModel">
          <option value="">S\xE9lectionner un mod\xE8le</option>
          ${models.map(
      (model2) => `<option value="${model2}">${model2}</option>`
    ).join("")}
        </select>

        <label>Entit\xE9 \xE9tat en ligne</label>
        <select id="printerOnline">
          <option value="">S\xE9lectionner une entit\xE9</option>
          ${onlineEntities.map(
      (entity) => `<option value="${entity.entity_id}">
              ${entity.name} (${entity.entity_id})
            </option>`
    ).join("")}
        </select>
      </div>
    `;
    const name = this.shadowRoot.querySelector("#printerName");
    const model = this.shadowRoot.querySelector("#printerModel");
    const online = this.shadowRoot.querySelector("#printerOnline");
    name.value = this._config.printer.name || "";
    model.value = this._config.printer.model || "";
    online.value = this._config.printer.online || "";
    name.addEventListener("change", (event) => {
      this.updateConfig("printer", "name", event.target.value);
    });
    model.addEventListener("change", (event) => {
      this.updateConfig("printer", "model", event.target.value);
    });
    online.addEventListener("change", (event) => {
      this.updateConfig("printer", "online", event.target.value);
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
