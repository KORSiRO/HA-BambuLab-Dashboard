import {
  getAvailableEntities,
  detectBambuEntities
} from "./detection.js";

import { normalizeConfig } from "./config.js";

const PRINTER_FIELDS = {
  progress: "Progression",
  current_layer: "Couche actuelle",
  total_layers: "Nombre total de couches",
  remaining_time: "Temps restant",
  stage: "Étape d'impression",
  online: "État en ligne",
  error: "Erreur d'impression",
  nozzle_temperature: "Température de la buse",
  nozzle_target: "Température cible de la buse",
  bed_temperature: "Température du plateau",
  bed_target: "Température cible du plateau",
  model_image: "Image du modèle",
  camera: "Caméra",
  power: "Alimentation",
  pause: "Pause",
  resume: "Reprise",
  stop: "Arrêt"
};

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
        ...entities.filter(entity =>
          !candidates.some(candidate =>
            candidate.entity_id === entity.entity_id
          )
        )
      ];

      return `
        <option value="">Non configuré</option>
        ${ordered.map(entity => `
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
          <label>Modèle</label>
          <select id="printerModel">
            <option value="">Sélectionner un modèle</option>
            ${models.map(model => `
              <option value="${model}">${model}</option>
            `).join("")}
          </select>
        </div>
      </div>

      <div class="section">
        <h3>Entités de l'imprimante</h3>

        ${Object.entries(PRINTER_FIELDS).map(([key, label]) => `
          <div class="field">
            <label>${label}</label>
            <select data-printer-field="${key}">
              ${entityOptions(key)}
            </select>
          </div>
        `).join("")}

        <p class="description">
          Les entités détectées sont proposées en premier.
          Tu peux également choisir manuellement une autre entité.
        </p>
      </div>

      <div class="section">
        <h3>Détection AMS</h3>

        <p>
          ${Object.keys(detected.ams.modules).length}
          module(s) AMS potentiel(s) détecté(s).
        </p>

        <p class="description">
          ${entities.filter(entity =>
            entity.entity_id.includes("ams")
          ).length}
          entité(s) contenant « AMS » trouvée(s).
        </p>
      </div>
    `;

    const name = this.shadowRoot.querySelector("#printerName");
    const model = this.shadowRoot.querySelector("#printerModel");

    name.value = this._config.printer.name || "";
    model.value = this._config.printer.model || "";

    name.addEventListener("change", event => {
      this.updateConfig("printer", "name", event.target.value);
    });

    model.addEventListener("change", event => {
      this.updateConfig("printer", "model", event.target.value);
    });

    this.shadowRoot
      .querySelectorAll("[data-printer-field]")
      .forEach(select => {
        select.addEventListener("change", event => {
          const field = event.target.dataset.printerField;

          this.updateConfig(
            "printer",
            field,
            event.target.value
          );
        });
      });
  }
}

if (!customElements.get("bambulab-card-editor")) {
  customElements.define(
    "bambulab-card-editor",
    BambuLabCardEditor
  );
}
