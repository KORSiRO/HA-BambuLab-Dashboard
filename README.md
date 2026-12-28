# Home Assistant Bambu Lab Dashboard

A custom Home Assistant dashboard card for the **Bambu Lab Printer with AMS**.

This dashboard combines printer monitoring, AMS filament visualization and live camera streaming in a dark interface.

## Features

- Printer online and error status
- Current print progress
- Current and total layers
- Nozzle and bed temperatures
- Remaining print time
- 3D model preview
- AMS visualization with four filament slots
- Filament colors and remaining percentages
- AMS humidity and temperature
- Live camera streaming
- Printer controls: power, pause, resume and stop

## Requirements

- Home Assistant
- Bambu Lab integration
- `custom:button-card`
- Bambu Lab Printer
- AMS (for filament visualization)

## Installation

### 1. Copy the dashboard card

Copy the contents of:

`dashboard/bambulab-printer-ams.yaml`

into your Home Assistant dashboard configuration.

### 2. Install the image assets

Copy the contents of `www` into:

`/config/www`

The resulting paths must be:

- `/config/www/x1c_ams_illustration.png`
- `/config/www/bambu/filament_couleur.png`
- `/config/www/bambu/filament_reflets.png`
- `/config/www/bambu/bobine_sans_filament.png`
- `/config/www/bambu/bobine_vide.png`

### 3. Configure your entities

The YAML uses entity IDs from the original KORSiOS installation.

Adapt the entity IDs to match your own Home Assistant installation.

### 4. Camera display

The camera view uses Home Assistant's native `ha-camera-stream` element.

Make sure your camera entity is available and replace `camera.x1c_camera` if necessary.

## Project structure

```text
HA-BambuLab-Dashboard/
├── config
│   └── bambulab-printer-entities.yaml
├── dashboard/
│   └── korsios-x1c-ams.yaml
├── www/
│   └── x1c_ams_illustration.png
│   └── bambu/
│       ├── filament_couleur.png
│       ├── filament_reflets.png
│       ├── bobine_sans_filament.png
│       └── bobine_vide.png
└── README.md
```

## Compatibility

Initial release: Bambu Lab Printer with AMS.

Other printer models and configurations have not yet been validated.

## Credits

Created by **KORSiRO**.

## License

All rights reserved.

This project is publicly available for viewing. Redistribution, modification and commercial use are not granted without prior permission from the author.
