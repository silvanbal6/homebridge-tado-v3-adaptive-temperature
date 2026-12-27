# Changelog

## 1.1.0-beta.1

Not tried in a real Homebridge yet.

- **New name.** The plugin is now called `homebridge-tado-v3-adaptive-temperature`, and its platform `TadoV3AdaptiveTemperature`.
- **Adaptive Temperature is a setting now, and off by default.** It makes the plugin use the model number of an Aqara thermostat, so that is your choice.
- MIT license, and a shorter README with troubleshooting and trademark notices.

## 1.0.2

First release on GitHub.

- Puts a wired Tado V3/V3+ thermostat in Apple Home as a Matter thermostat with humidity and Adaptive Temperature.
- Talks to the Tado Internet Bridge over your own network, without a Tado account or cloud.
- Links and unlinks the bridge from the plugin's settings page.
- Requires Homebridge 2.6 or newer 2.x, and Node.js 22, 24 or 26.
