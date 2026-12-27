# Changelog

## 2.0.0-beta.1

Not tried in a real Homebridge yet.

- **New name.** The plugin is now called `homebridge-tado-v3-adaptive-temperature`. Follow [Updating from version 1](https://github.com/silvanbal6/homebridge-tado-v3-adaptive-temperature#updating-from-version-1), because Homebridge sees it as another plugin.
- **Adaptive Temperature is a setting now, and off by default.** It makes the plugin use the model number of an Aqara thermostat, so that is your choice. Turn it on before you update to keep it.
- MIT license, and a shorter README with troubleshooting and trademark notices.

## 1.0.2

First release on GitHub.

- Puts a wired Tado V3/V3+ thermostat in Apple Home as a Matter thermostat with humidity and Adaptive Temperature.
- Talks to the Tado Internet Bridge over your own network, without a Tado account or cloud.
- Links and unlinks the bridge from the plugin's settings page.
- Requires Homebridge 2.6 or newer 2.x, and Node.js 22, 24 or 26.
