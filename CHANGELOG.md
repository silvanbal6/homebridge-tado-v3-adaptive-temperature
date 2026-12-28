# Changelog

## 1.6.3-beta.1

- With Adaptive Temperature on, the thermostat tells Apple Home when and why the preset changes, for **Activity** under **Climate**.

## 1.6.2

- New versions go to npm straight from GitHub, and npm shows which code they were made from. The plugin itself works the same.

## 1.6.1

- You can install the plugin from the Homebridge UI.

## 1.6.0

- New design for the settings page, with the setup in steps and the current temperature, target and humidity at the top.

## 1.5.0

- **Humidity is a separate sensor again.** Apple Home did not show it inside the thermostat, not even after adding the thermostat again. You do not need to pair again for this update.

## 1.4.0

- Apple Home uses the temperature range of your Tado, usually 5 to 25 °C, instead of 5 to 30 °C. Adaptive Temperature settings outside that range move to the nearest limit.

## 1.3.0

- Tells Apple Home whether the Tado is heating right now, not only whether the heating is on.

## 1.2.0

- **Humidity is part of the thermostat now,** not a separate sensor in Apple Home. If you still see the old sensor, remove the thermostat from Apple Home and add it again.

## 1.1.0

- **New name.** The plugin is now called `homebridge-tado-v3-adaptive-temperature`, and its platform `TadoV3AdaptiveTemperature`.
- **Adaptive Temperature is a setting now, and off by default.** It makes the plugin use the model number of an Aqara thermostat, so that is your choice.
- MIT license, and a shorter README with troubleshooting and trademark notices.

## 1.0.2

First release on GitHub.

- Puts a wired Tado V3/V3+ thermostat in Apple Home as a Matter thermostat with humidity and Adaptive Temperature.
- Talks to the Tado Internet Bridge over your own network, without a Tado account or cloud.
- Links and unlinks the bridge from the plugin's settings page.
- Requires Homebridge 2.6 or newer 2.x, and Node.js 22, 24 or 26.
