# Homebridge Tado V3 Adaptive Temperature

[![Latest](https://img.shields.io/static/v1?label=latest&message=1.0.2&color=blue)](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/releases)
[![Dev](https://img.shields.io/static/v1?label=dev&message=2.0.0-beta.1&color=orange)](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/releases)
[![Homebridge](https://img.shields.io/static/v1?label=homebridge&message=2.6%2B&color=purple&logo=homebridge&logoColor=white)](https://homebridge.io)
[![Node.js](https://img.shields.io/static/v1?label=node&message=22%20%7C%2024%20%7C%2026&color=brightgreen&logo=nodedotjs&logoColor=white)](https://nodejs.org)

Control a wired Tado V3/V3+ thermostat from Apple Home, with humidity and Adaptive Temperature. The plugin talks to the Tado Internet Bridge over your own network, without a Tado account or cloud.

Found a problem? [Report it here](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/issues).
See [what changed](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/blob/main/CHANGELOG.md) in each version.

## What you get in Apple Home

- **Thermostat:** current temperature, target temperature, and heating on or off
- **Humidity:** as a separate sensor
- **Adaptive Temperature (optional):** Apple Home chooses between At Home, Away, Night and Extended Away. You set the temperature of each one there

## Before you install

- **You need a Tado V3 or V3+ Internet Bridge.** Tado X does not use one and is not supported.
- **It is only tested with one wired Tado V3+ thermostat,** not with several or with radiator thermostats.
- **The Tado bridge has to leave Apple Home.** It can be linked to one home system at a time, so its tiles and automations there are removed.
- **Adaptive Temperature is off until you turn it on.** It makes the plugin present itself as an Aqara thermostat. See [Adaptive Temperature](#adaptive-temperature).
- **An iOS or Homebridge update may break it,** because it relies on parts that Apple and Homebridge do not document.

## Screenshots

The settings page, while the bridge is still in Apple Home, when it asks for the code, and once it is linked:

<p>
  <img src="docs/remove-from-apple-home.png" width="32%" alt="The page asks to remove the bridge from Apple Home first">
  <img src="docs/enter-code.png" width="32%" alt="The page asks for the 8-digit HomeKit code">
  <img src="docs/linked.png" width="32%" alt="The linked thermostat with its temperature, humidity and the Adaptive Temperature setting">
</p>

In dark mode on a phone:

<img src="docs/phone-dark.png" width="32%" alt="The linked thermostat in dark mode, with Adaptive Temperature on">

## Installation

If you have version 1, follow [Updating from version 1](#updating-from-version-1) instead.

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
   npm install /path/to/homebridge-tado-v3-adaptive-temperature-2.0.0-beta.1.tgz
   ```

   If you installed Homebridge yourself with `npm install -g`:

   ```sh
   sudo npm install -g /path/to/homebridge-tado-v3-adaptive-temperature-2.0.0-beta.1.tgz
   ```

4. Add the [configuration](#configuration) below.
5. Restart Homebridge itself, not just the child bridge. Do this after every update too.

New versions are not offered in the Homebridge UI. Install them from the releases page.

### Updating from version 1

The plugin had another name, `homebridge-tado-v3-matter`. Homebridge must not have both installed.

1. Back up Homebridge.
2. To keep Adaptive Temperature, add `"adaptiveTemperature": true` to the `TadoV3Matter` block in the Homebridge config. It is off by default now.
3. In the folder from step 3 above, remove the old plugin and install the new one. Do not choose **Unlink**, and do not remove the plugin in the Homebridge UI, because that can also remove its settings.

   ```sh
   npm uninstall homebridge-tado-v3-matter
   npm install /path/to/homebridge-tado-v3-adaptive-temperature-2.0.0-beta.1.tgz
   ```

   If you installed Homebridge yourself, use `sudo npm uninstall -g` and `sudo npm install -g` instead.
4. Restart Homebridge itself. The link with the Tado bridge and the thermostat in Apple Home are kept.

## Setup

### 1. Link the Tado bridge

1. Remove the Tado bridge from Apple Home. This also removes its tiles and automations there. Do not reset the bridge.
2. Open the plugin settings and enter the 8-digit HomeKit code of the bridge.
3. If you want Adaptive Temperature, turn it on here, before you add the thermostat to Apple Home. Choose **Save** and restart Homebridge.
4. In the Tado app, turn off the schedule and Geofencing. Otherwise both keep changing the heating.

### 2. Add the thermostat to Apple Home

Open the pairing code of the thermostat in the Homebridge UI and scan it in Apple Home with **Add Accessory**. Expect a warning about an uncertified accessory. With Adaptive Temperature on, Apple Home may call it an Aqara thermostat.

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

Replace each `XX` with two characters of your own, from 0 to 9 and A to F. Homebridge needs a different `username` and `port` for every child bridge.

| Setting | Default | Description |
|---|---|---|
| `name` | `Tado` | Name before Apple Home gives it one |
| `adaptiveTemperature` | `false` | Turns on [Adaptive Temperature](#adaptive-temperature), with the model number of an Aqara thermostat |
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

Apple does not document what a thermostat needs for this. According to [tests by gongloo](https://gist.github.com/gongloo/925d6e84673be49084eebf0decccd4a1), Apple Home only offers it for a standalone Matter thermostat with a model number it knows. If you turn this on, the plugin uses the Matter vendor and product number of the **Aqara Thermostat Hub W200**. It is not an Aqara product, and it is not certified for Matter. Turn it on only if you accept that.

With the setting off, the plugin does not use Aqara's number and works as a normal thermostat. If a change of this setting does not show up in Apple Home, remove the thermostat there and add it again.

Homebridge has no official way to publish a standalone thermostat yet, so the plugin uses internal parts of it. It was tested with Homebridge 2.6.0. If an update changes those parts, the plugin logs an error and the thermostat does not start. The Tado itself keeps working.

## Troubleshooting

- **No Tado bridge found:** check that the bridge has power and is on the same network as Homebridge. In Docker, Homebridge needs host networking.
- **The bridge is still in Apple Home:** remove it there first. The settings page continues by itself.
- **The code is not accepted:** use the 8-digit HomeKit code on the bridge or in its manual, not the Matter code from Homebridge.
- **"Matter is off for the bridge this plugin runs on":** check the `matter` part of the [configuration](#configuration), then restart Homebridge.
- **The thermostat does not start after installing or updating:** restart Homebridge itself, not just the child bridge.
- **The temperature keeps changing:** turn off the schedule and Geofencing in the Tado app.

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

Adaptive Temperature is based on work by gongloo for [Home Assistant Matter Hub](https://github.com/RiDDiX/home-assistant-matter-hub/pull/561), licensed under the Apache License 2.0. See [NOTICE](NOTICE).

This plugin was made with the help of AI tools.

## Trademarks

This is an independent plugin. It is not made, approved or supported by any company named here. Their names are only used to say what the plugin works with.

- Apple and HomeKit are trademarks of Apple Inc., registered in the U.S. and other countries and regions.
- IOS is a trademark or registered trademark of Cisco in the U.S. and other countries.
- Tado is a trademark of tado GmbH.
- Aqara is a trademark of its owner.
- Matter is a trademark of the Connectivity Standards Alliance.
- Other names belong to their owners.
