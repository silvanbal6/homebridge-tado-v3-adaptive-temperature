# Homebridge Tado V3 Adaptive Temperature

[![Latest](https://img.shields.io/static/v1?label=latest&message=1.0.2&color=blue)](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/releases)
[![Homebridge](https://img.shields.io/static/v1?label=homebridge&message=2.6%2B&color=purple&logo=homebridge&logoColor=white)](https://homebridge.io)
[![Node.js](https://img.shields.io/static/v1?label=node&message=22%20%7C%2024%20%7C%2026&color=brightgreen&logo=nodedotjs&logoColor=white)](https://nodejs.org)

Puts a wired Tado V3/V3+ thermostat in Apple Home as a Matter thermostat with humidity and Adaptive Temperature. It talks to the Tado Internet Bridge over your own network with HomeKit's own protocol. No Tado account or cloud is involved on this plugin's side.

Found a problem? [Report it here](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/issues).
See [what changed](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/blob/main/CHANGELOG.md) in each version.

**Verified on 27 December 2026** with a real Tado Internet Bridge: linking from the settings page, reading temperature and humidity, and turning the heating off and on from Apple Home. A change in the Tado app reaches Apple Home as a manual change within a second or so. Not seen yet: an automatic preset change reaching the real Tado.

## What you get in Apple Home

- **Thermostat:** current temperature, target temperature, and heating on or off
- **Humidity:** as a separate sensor
- **Adaptive Temperature:** presets for At Home, Away, Night and Extended Away, and holding a change you make by hand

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

You need **Homebridge 2.6** or a newer 2.x version, and **Node.js 26** (recommended), 24 or 22 (22.20 or newer). You also need an Apple home hub that supports Matter.

1. Back up Homebridge.
2. Download the `.tgz` file from the [latest release](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature/releases). The repository is private, so sign in to GitHub first.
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

4. Restart Homebridge itself, not just the child bridge.
5. [Link the Tado bridge](#linking-the-tado-bridge), check the [configuration](#configuration) and [pair the thermostat](#pairing).

Inside Homebridge the plugin is called `homebridge-tado-v3-matter`. New versions are not offered in the Homebridge UI. Install them from the releases page.

### Linking the Tado bridge

Open the plugin's settings in Homebridge. The page finds the bridge, asks for its 8-digit HomeKit code and then shows the temperature. There is nothing else to set on that page.

- The bridge can only be linked to one home system. **Remove it from Apple Home first**, which also removes its tiles and automations there. Do not reset the bridge.
- In the Tado app, turn off the schedule and Geofencing, or both will keep changing the heating. You can still set a temperature there by hand.
- **Unlink** frees the bridge, after which Apple Home can add it again. It also works after the bridge has been reset.

The serial number, model and firmware in Apple Home are those of the Tado thermostat. They appear after the first restart that follows linking.

The link is stored in `tado-v3` in Homebridge's storage folder, readable by Homebridge only. The code itself is not stored. Losing that folder means the bridge has to be reset, so keep it in your backups, and unlink before you uninstall the plugin.

## Configuration

Run the plugin in its own child bridge, with only standalone accessories enabled. Neither a HomeKit nor a Matter bridge is then added.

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

`"enabled": false` together with `"externalsOnly": true` is how Homebridge turns Matter on for standalone accessories only.

After installing or updating the plugin, restart Homebridge itself, not just this child bridge. The main process sets the Matter storage location that the child bridge uses.

| Setting | Default | Meaning |
| --- | --- | --- |
| `name` | `Tado` | Name before Apple Home gives it one |
| `room` | | Tado room, only when the bridge has more than one thermostat. The settings page asks for it |

The preset temperatures are set in Apple Home.

### Port

Homebridge picks the first free UDP port from 5530 to 5541. To fix the port for a firewall rule, set the range at the top level of the Homebridge configuration. It applies to every standalone Matter accessory:

```json
"matterPorts": { "start": 5561, "end": 5561 }
```

Allow that UDP port and multicast DNS (UDP 5353) from the LAN only. Never forward them from the internet.

## Pairing

You need an Apple home hub that supports Matter, on the same LAN as Homebridge, with IPv6 available. Open the pairing code of the thermostat in the Homebridge UI and scan it in Apple Home with Add Accessory. Expect a warning about an uncertified accessory.

Homebridge also writes the code to its log. Do not share that part of the log.

## How it behaves

- As soon as the bridge is linked, Apple Home controls the heating. Linking itself changes nothing: the plugin takes over what the Tado has, and does so again after every start.
- The bridge reports changes itself, and the plugin also reads it every 30 seconds in case a report is lost. A change on the thermostat or in the Tado app shows up as a manual change in Apple Home.
- Setting a temperature puts the Tado on a fixed target instead of its own schedule.
- While Apple Home has it on Off, presets do not turn the heating on.
- Without contact it keeps trying, and after 5 minutes Apple Home no longer shows a temperature. The Tado itself should keep heating to its last target. When contact returns, a change made in Apple Home meanwhile is still sent, unless someone changed the Tado itself.

## Adaptive Temperature

**Verified on 27 December 2026** with an iPhone and home hub in a real Apple Home in the Netherlands: Apple Home offers Adaptive Temperature for this heating-only accessory, activates At Home by itself, holds a manual change until the next event and returns to the preset with End Hold. Apple Home also shows the humidity from the separate sensor added in 0.6.1, without pairing again. Not seen yet: an automatic change to Away, Night or Extended Away.

Apple does not document what a Matter thermostat needs for this. Tests by [gongloo](https://gist.github.com/gongloo/925d6e84673be49084eebf0decccd4a1) for [Home Assistant Matter Hub](https://github.com/RiDDiX/home-assistant-matter-hub/pull/561) (Apache-2.0) found that Apple Home wants all of these, which `src/adaptive.js` adds:

- a thermostat with its own Matter server, not behind a bridge
- presets, the standard hold settings and Apple's private additions to the thermostat
- the model numbers of a thermostat Apple knows

For the last one, this accessory identifies itself to Apple Home as an **Aqara Thermostat Hub W200**. It is not one. Apple Home may suggest that name while pairing. This is a workaround for use in your own home: do not publish this plugin. An iOS or Homebridge update may break it.

## How it is published

The thermostat gets its own Matter server and pairing code. It does not sit behind a Matter bridge. Homebridge 2.6 offers that only for robot vacuums in its public plugin API, so this plugin calls the internal step Homebridge uses for them. It was tested with Homebridge 2.6.0. A later version may change that step, in which case the plugin logs an error and publishes nothing. The same goes for the model numbers, which Homebridge has no setting for: the plugin sets them on this accessory's own server just before it starts.

## Removal

Unlink the Tado bridge, remove the thermostat from Apple Home while it is online, then uninstall the plugin and remove its Matter accessory in the Homebridge UI.

## Privacy and security

- Use this on a trusted network, and keep the Homebridge UI private.
- The keys to the Tado bridge are in `tado-v3` in Homebridge's storage folder. Anyone who has them can control the bridge, so do not share that folder or a Homebridge backup.
- Homebridge writes the Matter pairing code to its log. Leave that part out when you share the log.

## Credits

Adaptive Temperature is based on the work by gongloo mentioned [above](#adaptive-temperature). This plugin was made with the help of AI tools.
