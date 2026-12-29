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
    this._config = config;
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
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
        }
      </style>

      <div class="card">
        <p>BambuLab Card</p>
        <p>Moteur initialis\xE9.</p>
      </div>
    `;
  }
};
if (!customElements.get("bambulab-card")) {
  customElements.define("bambulab-card", BambuLabCard);
}
