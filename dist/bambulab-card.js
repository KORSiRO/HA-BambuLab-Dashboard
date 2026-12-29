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
