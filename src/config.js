
export const AMS_MODELS = {
  "AMS": {
    slots: 4
  },
  "AMS 2 Pro": {
    slots: 4
  },
  "AMS HT": {
    slots: 1
  },
  "AMS Lite": {
    slots: 4
  }
};

export const DEFAULT_CONFIG = {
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

export function createAMSModule(index, model = "AMS") {
  const slotCount = AMS_MODELS[model]?.slots || 4;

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

export function normalizeAMSModule(module, index) {
  const model = AMS_MODELS[module?.model]
    ? module.model
    : "AMS";

  const slotCount = AMS_MODELS[model].slots;

  const slots = Array.from(
    { length: slotCount },
    (_, slotIndex) => module?.slots?.[slotIndex] || ""
  );

  return {
    ...createAMSModule(index, model),
    ...module,
    model,
    slots
  };
}

export function normalizeConfig(config = {}) {
  const modules = Array.isArray(config.ams?.modules)
    ? config.ams.modules
    : [];

  return {
    ...DEFAULT_CONFIG,
    ...config,

    printer: {
      ...DEFAULT_CONFIG.printer,
      ...(config.printer || {})
    },

    ams: {
      ...DEFAULT_CONFIG.ams,
      ...(config.ams || {}),
      modules: modules.map((module, index) =>
        normalizeAMSModule(module, index + 1)
      )
    },

    display: {
      ...DEFAULT_CONFIG.display,
      ...(config.display || {})
    }
  };
}

export function getEntity(hass, entityId) {
  if (!hass || !entityId) {
    return undefined;
  }

  return hass.states[entityId];
}
