# Homebridge Tado V3 Adaptive Temperature

[![Latest](https://img.shields.io/static/v1?label=latest&message=1.0.2&color=blue)](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/releases)
[![Homebridge](https://img.shields.io/static/v1?label=homebridge&message=2.6%2B&color=purple&logo=homebridge&logoColor=white)](https://homebridge.io)
[![Node.js](https://img.shields.io/static/v1?label=node&message=22%20%7C%2024%20%7C%2026&color=brightgreen&logo=nodedotjs&logoColor=white)](https://nodejs.org)

Control a wired Tado V3/V3+ thermostat from Apple Home, with humidity and Adaptive Temperature. The plugin talks to the Tado Internet Bridge over your own network, without a Tado account or cloud.

Tested with one wired Tado V3+ thermostat. Setups with more than one thermostat have not been tested.

Found a problem? [Report it here](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/issues).
See [what changed](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/blob/main/CHANGELOG.md) in each version.

## What you get in Apple Home

- **Thermostat:** current temperature, target temperature, and heating on or off
- **Humidity:** as a separate sensor
- **Adaptive Temperature:** Apple Home chooses between At Home, Away, Night and Extended Away. You set the temperature of each one there

## Screenshots

The settings page, while the bridge is still in Apple Home, when it asks for the code, and once it is linked:

<p>
  <img src="docs/remove-from-apple-home.png" width="32%" alt="The page asks to remove the bridge from Apple Home first">
  <img src="docs/enter-code.png" width="32%" alt="The page asks for the 8-digit HomeKit code">
  <img src="docs/linked.png" width="32%" alt="The linked thermostat with its temperature and humidity">
</p>

In dark mode on a phone:

<img src="docs/phone-dark.png" width="32%" alt="The linked thermostat in dark mode, asking to confirm Unlink">

## Installation

You need:

- **Homebridge 2.6** or a newer 2.x version
- **Node.js 26** (recommended), 24 or 22 (22.20 or newer)
- an Apple home hub that supports Matter, on the same network as Homebridge, with IPv6

1. Back up Homebridge.
2. Download the `.tgz` file from the [latest release](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/releases).
3. Copy the file to the machine that runs Homebridge, then install it. Use the real path to the file.

   With the Raspberry Pi image, the Debian/Ubuntu package or Docker, use the terminal in the Homebridge UI. In Docker, the folder is usually `/homebridge` instead:

   ```sh
   cd /var/lib/homebridge
   npm install /path/to/homebridge-tado-v3-matter-1.0.2.tgz
   ```

   If you installed Homebridge yourself with `npm install -g`:

   ```sh
   sudo npm install -g /path/to/homebridge-tado-v3-matter-1.0.2.tgz
   ```

4. Add the [configuration](#configuration) below.
5. Restart Homebridge itself, not just the child bridge. Do this after every update too.

New versions are not offered in the Homebridge UI. Install them from the releases page.

## Setup

### 1. Link the Tado bridge

1. Remove the Tado bridge from Apple Home. This also removes its tiles and automations there. Do not reset the bridge.
2. Open the plugin settings and enter the 8-digit HomeKit code of the bridge.
3. In the Tado app, turn off the schedule and Geofencing. Otherwise both keep changing the heating.

### 2. Add the thermostat to Apple Home

Open the pairing code of the thermostat in the Homebridge UI and scan it in Apple Home with **Add Accessory**. Expect a warning about an uncertified accessory. Apple Home may call it an Aqara thermostat, see [Adaptive Temperature](#adaptive-temperature).

## Configuration

Run the plugin in its own child bridge, with HomeKit off and Matter on for standalone accessories only:

```json
{
  "platform": "TadoV3Matter",
  "name": "Tado",
  "_bridge": {
    "username": "0E:XX:XX:XX:XX:XX",
    "port": 45561,
    "hap": { "enabled": false },
    "matter": { "enabled": false, "externalsOnly": true }
  }
}
```

| Setting | Default | Description |
|---|---|---|
| `name` | `Tado` | Name before Apple Home gives it one |
| `room` | none | Tado room, only if the bridge has more than one thermostat. The settings page asks for it |

### Firewall

Allow multicast DNS (UDP 5353) and the thermostat's own UDP port, from your own network only. Homebridge picks the first free port from 5530 to 5541. To fix it, add this at the top level of the Homebridge config. It applies to every standalone Matter accessory:

```json
"matterPorts": { "start": 5561, "end": 5561 }
```

## How it behaves

- **Start:** the plugin takes over what the Tado is set to. It changes nothing by itself.
- **Changes on the Tado:** a change on the thermostat or in the Tado app shows up in Apple Home as a manual change.
- **Changes in Apple Home:** a new temperature stays until the next Adaptive Temperature event, or until you choose End Hold.
- **Off:** while the heating is off in Apple Home, Adaptive Temperature does not turn it on.
- **No contact:** the plugin keeps trying. After 5 minutes Apple Home no longer shows a temperature. A change you made in Apple Home is sent later, unless someone changed the Tado in the meantime.

## Adaptive Temperature

Apple does not document what a thermostat needs for this. The plugin does what tests by gongloo found, see [Credits](#credits-and-license). That includes identifying itself to Apple Home as an **Aqara Thermostat Hub W200**, which it is not.

This is a workaround for use in your own home, so do not publish this plugin. It also uses internal parts of Homebridge, and was tested with Homebridge 2.6.0. An iOS or Homebridge update may break it.

## Removal

1. Choose **Unlink** in the plugin settings, so that Apple Home can add the Tado bridge again.
2. Remove the thermostat from Apple Home while Homebridge is running.
3. Uninstall the plugin and remove its Matter accessory in the Homebridge UI.

## Privacy and security

- Use this on a trusted network, and keep the Homebridge UI private.
- The keys to the Tado bridge are in `tado-v3` in the Homebridge storage folder. Keep that folder in your backups, because without it the bridge has to be reset. Do not share it.
- Homebridge writes the Matter pairing code to its log. Leave it out when you share the log.

## Credits and license

Copyright (c) 2026 silvanbal6. Licensed under the [MIT License](LICENSE).

Adaptive Temperature is based on [tests by gongloo](https://gist.github.com/gongloo/925d6e84673be49084eebf0decccd4a1) for [Home Assistant Matter Hub](https://github.com/RiDDiX/home-assistant-matter-hub/pull/561), which uses the Apache License 2.0.

This plugin was made with the help of AI tools.
