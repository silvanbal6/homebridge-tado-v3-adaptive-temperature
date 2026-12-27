import {join} from 'node:path';
import {humiditySensor,thermostat} from './thermostat.js';
import {hostMatter,placeBeside,useIdentity} from './adaptive.js';
import {link} from './link.js';
import {openTado,tadoDir} from './tado.js';
const plugin='homebridge-tado-v3-adaptive-temperature',platform='TadoV3AdaptiveTemperature';
// Homebridge 2.6 only gives robot vacuums their own Matter server through its public API. Other devices end up
// behind a bridge, where Apple Home offers no Adaptive Temperature. So this calls the internal step that Homebridge uses for vacuums.
// It is not a documented API and may change in a Homebridge update.
async function publishStandalone(api,accessory){
  const event='publishExternalMatterAccessories';
  if(typeof api._addPendingExternalRegistration!=='function'||!api.listenerCount(event))
    throw Error('this Homebridge version cannot publish a standalone Matter thermostat. Tested with 2.6.0.');
  Object.assign(accessory,{_associatedPlugin:plugin,_associatedPlatform:platform});
  await new Promise(done=>{
    api._addPendingExternalRegistration(accessory.UUID,done);
    api.emit(event,[accessory],accessory.UUID);
  });
  // Homebridge logs a failure instead of returning it.
  if(!api._matterManager?.ownsAccessory?.(accessory.UUID))throw Error('Homebridge could not start its Matter server. See the Matter lines above in the log.');
}
export class TadoV3Platform {
  // Replaced in tests, which run without Homebridge.
  static ServerLifecycle;
  static MatterServer;
  static openTado=openTado;
  constructor(log,config,api){
    if(!config)return;
    let sync,ended=false;
    api.on('shutdown',()=>{ended=true;void sync?.stop()});
    api.on('didFinishLaunching',async()=>{
      if(!api.matter){
        log.error('Matter is off for the bridge this plugin runs on. Enable Matter for it in Homebridge, then restart.');
        return;
      }
      try{
        let accessory,sensor,beside;
        const {SystemMode}=api.matter.types.Thermostat;
        const set=(cluster,values)=>api.matter.updateAccessoryState(accessory.UUID,cluster,values);
        const tado=TadoV3Platform.openTado(tadoDir(api.user.storagePath()),{room:config.room||undefined});
        sync=link({log,tado,
          async show({current,humidity,heating,target,heat}){
            const values={localTemperature:current===null?null:Math.round(current*100),thermostatRunningState:{heat:heating}};
            if(target!==undefined)values.occupiedHeatingSetpoint=Math.round(target*100);
            if(heat!==undefined)values.systemMode=heat?SystemMode.Heat:SystemMode.Off;
            await set('thermostat',values);
            await beside.server?.updateAccessoryState(sensor.UUID,'relativeHumidityMeasurement',{measuredValue:humidity===null?null:Math.round(humidity*100)});
          }});
        accessory=thermostat(api,log,config,await hostMatter(),sync.changed,await tado.details());
        // Using another brand's model number is up to the user. Without it Apple Home shows a normal thermostat.
        const adaptive=config.adaptiveTemperature===true;
        if(adaptive)await useIdentity(accessory.serialNumber,TadoV3Platform.ServerLifecycle);
        sensor=humiditySensor(api,accessory);
        beside=await placeBeside(accessory,sensor,log,TadoV3Platform.MatterServer);
        await publishStandalone(api,accessory);
        if(ended)return;
        log.info('The thermostat is online.');
        if(!adaptive)log.info('Adaptive Temperature is off. You can turn it on in the plugin settings.');
        await sync.run();
      }catch(e){log.error('Cannot publish the thermostat:',e.message);await sync?.stop()}
    });
  }
  configureAccessory(){}
  configureMatterAccessory(){}
}
export default api=>{
  // Matter also looks in ~/.matter, which a Homebridge service with ProtectHome cannot read, and then fails to start.
  // Keep it in Homebridge's own storage. A child bridge loads Matter before its plugin, so what counts there is the
  // value it inherits from the main process, which also loads this plugin. Hence a full restart after installing.
  process.env.MATTER_STORAGE_PATH??=join(api.user.storagePath(),'matter');
  api.registerPlatform(plugin,platform,TadoV3Platform);
};
