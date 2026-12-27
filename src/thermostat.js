// Describes the thermostat for Homebridge's own Matter support. No network or Tado code here.
import {readFileSync} from 'node:fs';
import {adaptiveServer} from './adaptive.js';
const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
// Handles 1 to 5 as on the Aqara W200, whose layout Apple Home is known to accept.
// Matter needs a temperature for each. Apple Home replaces these with its own.
const presets=[['Occupied',21],['Unoccupied',16],['GoingToSleep',21],['Sleep',18],['Vacation',13]];
export function thermostat(api,log,config,matter,changed,details){
  const {deviceTypes,deviceRequirements,types,uuid}=api.matter;
  const T=types.Thermostat;
  const list=presets.map(([scenario,degrees],i)=>({
    presetHandle:Uint8Array.of(i+1),presetScenario:T.PresetScenario[scenario],name:null,builtIn:true,heatingSetpoint:degrees*100
  }));
  // Made from the plugin's first name and the simulator it once was. Do not change it, or Apple Home loses its pairing and presets.
  const id=uuid.generate('homebridge-tado-v3-matter:simulator:adaptive');
  const automatic={automatic:true,supportsNames:true};
  return {
    UUID:id,displayName:config.name||'Tado',manufacturer:'tado',model:'Smart Thermostat',firmwareRevision:version,
    serialNumber:'TADO-'+id.replaceAll('-','').slice(0,12),...details,
    // Without handlers Homebridge leaves these classes in place. With the humidity cluster on the thermostat itself, as on
    // the Aqara W200, Apple Home shows humidity inside the thermostat. A sensor next to it would get its own tile.
    deviceType:deviceTypes.Thermostat.with(adaptiveServer(deviceRequirements.Thermostat.ThermostatServer,matter,log,changed),
      deviceTypes.HumiditySensor.behaviors.relativeHumidityMeasurement),
    clusters:{thermostat:{
      localTemperature:null,occupiedHeatingSetpoint:2000,systemMode:T.SystemMode.Heat,thermostatRunningState:{heat:false},
      controlSequenceOfOperation:T.ControlSequenceOfOperation.HeatingOnly,
      absMinHeatSetpointLimit:500,absMaxHeatSetpointLimit:3000,minHeatSetpointLimit:500,maxHeatSetpointLimit:3000,
      numberOfPresets:10,activePresetHandle:null,presets:list,
      presetTypes:[...['Occupied','Unoccupied','Sleep','Vacation','GoingToSleep'].map(scenario=>[scenario,1]),['UserDefined',5]]
        .map(([scenario,numberOfPresets])=>({presetScenario:T.PresetScenario[scenario],numberOfPresets,presetTypeFeatures:automatic}))
    },relativeHumidityMeasurement:{measuredValue:null,minMeasuredValue:0,maxMeasuredValue:10000}}
  };
}
