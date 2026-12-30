
import {
  normalizeConfig,
  getEntity,
  AMS_MODELS
} from "./config.js";

import "./editor.js";

class BambuLabCard extends HTMLElement {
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
    return String(value ?? "").replace(/[&<>"']/g, char => ({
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

  getValue(entityId, fallback = "—") {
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

    if (raw <= 0) return "—";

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

    const escape = value => this.escapeHTML(value);

    const getSlotData = entityId => {
      const entity = this.getState(entityId);
      if (!entity) return null;

      const attributes = entity.attributes || {};

      return {
        empty:
          attributes.empty === true ||
          String(entity.state).toLowerCase() === "empty",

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
          const online =
            this.getValue(this._config.printer.online, "off") === "on";

          const activeEntity = this.getState(module.active);
          const active = online && activeEntity?.state === "on";

          const status = !online
            ? "HORS LIGNE"
            : active ? "ACTIF" : "EN VEILLE";

          const statusColor = !online
            ? "#ff6262"
            : active ? "#62e6bd" : "#8795a7";

          const humidity = this.getValue(module.humidity);
          const temperature = this.getValue(module.temperature);

          return `
            <div class="ams-module">
              <div class="ams-module-header">
                <strong>${escape(module.name || `AMS ${index + 1}`)}</strong>
                <span style="color:${statusColor}">
                  ● ${status}
                </span>
              </div>

              <div class="ams-details">
                <span>Humidité : ${escape(humidity)}%</span>
                <span>Température : ${escape(temperature)}°C</span>
              </div>

              <div class="ams-slots">
                ${(module.slots || [])
                  .slice(0, AMS_MODELS[module.model]?.slots || module.slots.length)
                  .map((entityId, slotIndex) => {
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
                          ${slot.remaining == null
                            ? "Quantité inconnue"
                            : `${escape(slot.remaining)}% restant`}
                        </span>
                        ${slot.active
                          ? `<span class="ams-active">EN UTILISATION</span>`
                          : ""}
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

    const currentLayer = printing
      ? this.getValue(printer.current_layer, "0")
      : "0";

    const totalLayers = printing
      ? this.getValue(printer.total_layers, "0")
      : "0";

    const remainingTime = printing
      ? this.formatRemainingTime(printer.remaining_time)
      : "—";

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

    const printerStatus = error
      ? "ERREUR"
      : online
        ? "EN LIGNE"
        : "HORS LIGNE";

    const statusColor = error || !online
      ? "#ff6262"
      : "#62e6bd";

    const printerName = this.escapeHTML(
      printer.name || "Bambu Lab"
    );

    const stageLabel = this.escapeHTML(
      stage.replaceAll("_", " ").toUpperCase()
    );

    const imageHTML = modelImage
      ? `<img class="model-image" src="${this.escapeHTML(modelImage)}" alt="Modèle en cours d'impression">`
      : `
        <div class="visual-placeholder">
          <div class="printer-icon">3D</div>
          <span>${online ? "IMPRIMANTE CONNECTÉE" : "IMPRIMANTE HORS LIGNE"}</span>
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
            ● ${printerStatus}
          </div>
        </div>

        <div class="main">
          <div class="visual">
            ${imageHTML}
          </div>

          <div class="info">
            <div>
              <div class="section-label">ÉTAT D'IMPRESSION</div>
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
                ${this.escapeHTML(nozzleTemperature)}° /
                ${this.escapeHTML(nozzleTarget)}°C
              </div>
            </div>

            <div class="temperature">
              <div class="temperature-label">PLATEAU</div>
              <div class="temperature-value">
                ${this.escapeHTML(bedTemperature)}° /
                ${this.escapeHTML(bedTarget)}°C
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
}

if (!customElements.get("bambulab-card")) {
  customElements.define("bambulab-card", BambuLabCard);
}
