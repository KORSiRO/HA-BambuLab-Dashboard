export const DEFAULT_CONFIG = {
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

export function normalizeConfig(config = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...config,

    printer: {
      ...DEFAULT_CONFIG.printer,
      ...(config.printer || {})
    },

    ams: {
      ...DEFAULT_CONFIG.ams,
      ...(config.ams || {})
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
