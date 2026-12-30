
import {
  getAvailableEntities,
  detectBambuEntities
} from "./detection.js";

import {
  normalizeConfig,
  AMS_MODELS,
  createAMSModule
} from "./config.js";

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

const AMS_FIELDS = {
  active: "État actif",
  status: "Statut",
  humidity: "Humidité",
  humidity_index: "Indice d'humidité",
  temperature: "Température"
};

class BambuLabCardEditor extends HTMLElement {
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

    const usedNumbers = modules
      .map(module =>
        Number(String(module.id || "").replace("ams_", ""))
      )
      .filter(number =>
        Number.isInteger(number) && number > 0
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
        item =>
          item.device_id === detectedModule.id ||
          item.id === detectedModule.id
      );

      if (!module) {
        const usedNumbers = this._config.ams.modules
          .map(item =>
            Number(String(item.id || "").replace("ams_", ""))
          )
          .filter(number =>
            Number.isInteger(number) && number > 0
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
        (_, index) =>
          module.slots?.[index] ||
          detectedSlots[index] ||
          ""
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
        (module, moduleIndex) =>
          moduleIndex === index ? updatedModule : module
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
      <option value="">Non configuré</option>

      ${entities.map(entity => `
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
          <strong>Emplacement non détecté</strong>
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
            ${slot.remaining === null
              ? "Quantité inconnue"
              : `${slot.remaining}% restant`}
          </span>

          ${slot.active ? `
            <span class="active">Bobine active</span>
          ` : ""}
        </div>
      </div>
    `;
  }
  escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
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
        <label>Imprimante Home Assistant détectée</label>

        <select id="printerDevice">
          <option value="">Sélectionner une imprimante</option>

          ${detectedPrinters.map(printer => `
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
          <label>Modèle</label>

          <select id="printerModel">
            <option value="">Sélectionner un modèle</option>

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
            ].map(model => `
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
        <h3>Entités de l'imprimante</h3>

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
          module(s) détecté(s) automatiquement.
        </p>

        <div id="modules">
          ${this._config.ams.modules.map((module, index) => {
            const detectedModule = detectedModules.find(
              item =>
                item.id === module.device_id ||
                item.id === module.id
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
                  <label>Modèle</label>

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

                <h4>Entités AMS</h4>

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

                <h4>Aperçu des bobines détectées</h4>

                ${
                  detectedModule?.slots?.length
                    ? detectedModule.slots.map(slot =>
                        this.renderSlotPreview(slot)
                      ).join("")
                    : `<p class="description">Aucune bobine détectée.</p>`
                }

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
          Détecter les AMS
        </button>

        <button id="addModule">
          + Ajouter un AMS
        </button>
      </div>
    `;

    const printerNameInput =
      this.shadowRoot.querySelector("#printerName");

    printerNameInput.addEventListener("input", event => {
      this._printerNameDraft = event.target.value;

      console.log(
        "[BambuLab Editor] INPUT :",
        event.target.value
      );
    });

    printerNameInput.addEventListener("change", event => {
      this._printerNameDraft = event.target.value;

      this.updateConfig(
        "printer",
        "name",
        this._printerNameDraft
      );
    });

    this.shadowRoot.querySelector("#printerDevice")
      .addEventListener("change", event => {
        this._config.printer.device_id = event.target.value;

        const selectedPrinter = detectedPrinters.find(
          printer => printer.id === event.target.value
        );

        if (selectedPrinter) {
          this._config.printer.name = selectedPrinter.name;

          const modelAliases = {
            "X1C": "X1 Carbon",
            "X1 Carbon": "X1 Carbon"
          };

          this._config.printer.model =
            modelAliases[selectedPrinter.model] || selectedPrinter.model;

          this._printerNameDraft = selectedPrinter.name;
        }

        this.fireConfigChanged();
        this.render();
      });
    
    this.shadowRoot.querySelector("#printerModel")
      .addEventListener("change", event => {
        this.updateConfig(
          "printer",
          "model",
          event.target.value
        );
      });

    this.shadowRoot.querySelectorAll("[data-printer-field]")
      .forEach(select => {
        select.addEventListener("change", event => {
          this.updateConfig(
            "printer",
            event.target.dataset.printerField,
            event.target.value
          );
        });
      });

    this.shadowRoot.querySelectorAll("[data-module]")
      .forEach(input => {
        input.addEventListener("change", event => {
          const index = Number(event.target.dataset.module);
          const key = event.target.dataset.key;
          console.log(
            "[BambuLab Editor] Module modifié :",
            key,
            event.target.value
          );
          const slot = event.target.dataset.slot;

          if (slot !== undefined) {
            this._config.ams.modules[index].slots[Number(slot)] =
              event.target.value;

            this.fireConfigChanged();
          } else {
            this.updateModule(index, key, event.target.value);
          }
        });
      });

    this.shadowRoot.querySelector("#detectModules")
      .addEventListener("click", () => {
        this.detectModules();
      });

    this.shadowRoot.querySelector("#addModule")
      .addEventListener("click", () => {
        this.addModule();
      });

    this.shadowRoot.querySelectorAll("[data-remove]")
      .forEach(button => {
        button.addEventListener("click", event => {
          this.removeModule(
            Number(event.target.dataset.remove)
          );
        });
      });
  }
}

if (!customElements.get("bambulab-card-editor-v2")) {
  customElements.define(
    "bambulab-card-editor-v2",
    BambuLabCardEditor
  );
}
