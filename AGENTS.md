# Rules for AI tools

A Homebridge plugin for a wired Tado V3/V3+ thermostat, in plain JavaScript without a build step.

## Commands

- `npm ci --ignore-scripts`, then `npm test`. The tests need a computer with IPv6, but use no network interfaces.
- `npm run test:bridge` pairs with a simulated Tado bridge on an isolated network. Linux only.
- Support Node.js 22, 24 and 26.

## Releases

- A new version number in `package.json` on `main` is published on GitHub right away. Change it only when the owner asks for a release.
- Use the same version in `package.json`, `package-lock.json` and `README.md`, and list the changes in `CHANGELOG.md`.
- Publish to npm or make the repository public only when the owner asks for it. Keep `"private": true` in `package.json` until then.

## Do not change

- The package name, the platform `TadoV3AdaptiveTemperature` and the text the accessory ID is made from in `src/thermostat.js`. Apple Home would lose the thermostat and its presets.
- `adaptiveTemperature` is off by default. The plugin uses the Aqara model number only when the user turns it on.
- The model numbers and preset handles in `src/adaptive.js` and `src/thermostat.js`. Apple Home needs them for Adaptive Temperature.
- The names `tado-v3` and `bridge.json` in the storage folder. They hold the only keys to the Tado bridge.

## Do not add

- The Tado account or cloud.
- Packages the plugin can do without.
- The standard Homebridge settings form. Keep the custom page in `homebridge-ui`.

## Privacy

- No HomeKit or pairing codes, keys, serial numbers, network details or email addresses in the code, tests, reports or commits.

## Texts

- Keep the settings page, README and change list short and plain.
- Say "verified" only about something seen with a real Tado bridge or a real Apple Home.
