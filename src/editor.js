import { findEntities } from "./detection.js";
import { normalizeConfig } from "./config.js";

class BambuLabCardEditor extends HTMLElement {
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

        <label>Modèle</label>
        <select id="printerModel">
          <option value="">Sélectionner un modèle</option>
          ${models.map(model =>
            `<option value="${model}">${model}</option>`
          ).join("")}
        </select>

        <label>Entité état en ligne</label>
        <select id="printerOnline">
          <option value="">Sélectionner une entité</option>
          ${onlineEntities.map(entity =>
            `<option value="${entity.entity_id}">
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

    name.addEventListener("change", event => {
      this.updateConfig("printer", "name", event.target.value);
    });

    model.addEventListener("change", event => {
      this.updateConfig("printer", "model", event.target.value);
    });

    online.addEventListener("change", event => {
      this.updateConfig("printer", "online", event.target.value);
    });
  }
}

if (!customElements.get("bambulab-card-editor")) {
  customElements.define(
    "bambulab-card-editor",
    BambuLabCardEditor
  );
}
