// Talks to a Tado Internet Bridge (V3/V3+) over the local network, with HomeKit's own protocol. No Tado account or cloud.
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
// The main entry of hap-controller also loads Bluetooth and USB code, which is not needed here.
const require=createRequire(import.meta.url),lib='hap-controller/lib/';
const {default:HttpClient}=require(lib+'transport/ip/http-client.js');
const {default:IPDiscovery}=require(lib+'transport/ip/ip-discovery.js');
// Shared by the plugin and its settings page.
export const tadoDir=storage=>join(storage,'tado-v3');
export const pairingFile=dir=>join(dir,'bridge.json');
const detailsFile=dir=>join(dir,'thermostat.json');
const load=dir=>JSON.parse(readFileSync(pairingFile(dir),'utf8'));
export function linked(dir){
  let text;
  try{text=readFileSync(pairingFile(dir),'utf8')}catch(e){if(e.code==='ENOENT')return false;throw e}
  // Empty means that a pairing was cut off before the bridge accepted it.
  return text!=='';
}
function save(dir,data,file=pairingFile(dir)){
  writeFileSync(file+'.new',JSON.stringify(data),{mode:0o600,flush:true});
  renameSync(file+'.new',file);
}
// The library itself waits forever for an answer.
function within(ms,promise){
  let timer;
  return Promise.race([promise,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('the Tado bridge does not answer')),ms)})])
    .finally(()=>clearTimeout(timer));
}
// Only listens to what bridges announce. Returns the first match, or null.
export function discover(id,ms=12000){
  return new Promise(resolve=>{
    const search=new IPDiscovery();
    const finish=found=>{clearTimeout(timer);try{search.stop()}catch{}resolve(found)};
    const timer=setTimeout(finish,ms,null);
    search.on('serviceUp',s=>{
      if(id?s.id!==id:!/tado/i.test(s.md??''))return;
      finish({id:s.id,port:s.port,free:s.availableToPair,ff:s.ff,
        address:s.allAddresses.find(a=>a.includes('.'))??s.address});
    });
    search.start();
    search.browser?.on('error',()=>finish(null));
  });
}
export async function pair(dir,bridge,code){
  if(!/^\d{3}-\d{2}-\d{3}$/.test(code))throw Error('the HomeKit code looks like 123-45-678');
  if(linked(dir))throw Error('already linked to a Tado bridge');
  if(!bridge.free)throw Error('the Tado bridge is still paired. Remove it from Apple Home first');
  mkdirSync(dir,{recursive:true,mode:0o700});
  // Try writing first. Losing the keys after pairing would lock everyone out of the bridge.
  writeFileSync(pairingFile(dir),'',{mode:0o600});
  const {id,address,port}=bridge,client=new HttpClient(id,address,port);
  try{
    await within(60000,client.pairSetup(code,await new IPDiscovery().getPairMethod(bridge)));
    const keys=client.getLongTermData();
    // Without saved keys nobody could release the bridge any more, so do that now.
    try{save(dir,{id,address,port,keys})}catch(e){await within(30000,client.removePairing(keys.iOSDevicePairingID)).catch(()=>{});throw e}
  }catch(e){for(const file of [pairingFile(dir),pairingFile(dir)+'.new'])rmSync(file,{force:true,recursive:true});throw e}
  finally{await client.close()}
}
// Gives the bridge free again, for example for Apple Home.
export async function unpair(dir){
  const data=load(dir),{address,port}=await discover(data.id)??data;
  const client=new HttpClient(data.id,address,port,data.keys);
  try{await within(30000,client.removePairing(data.keys.iOSDevicePairingID))}
  catch(e){
    // After a reset the bridge no longer knows these keys. It then says that it is free, possibly under a new id.
    const now=await discover(data.id)??await discover();
    if(!now?.free||now.id!==data.id&&now.address!==address)throw e;
    // Any device can claim to be free, so keep a copy. Without these keys a bridge that is still linked needs a reset.
    save(dir,data,pairingFile(dir)+'.old');
  }finally{await client.close()}
  rmSync(pairingFile(dir));rmSync(detailsFile(dir),{force:true});
}
const short=type=>parseInt(type.split('-')[0],16);
export function thermostats({accessories}){
  return accessories.flatMap(({aid,services})=>{
    const all=services.flatMap(s=>s.characteristics??[]);
    return services.filter(s=>short(s.type)===0x4a).map(s=>{
      const find=(type,from=s.characteristics)=>from.find(c=>short(c.type)===type);
      const key=c=>c&&`${aid}.${c.iid}`,target=find(0x35);
      const text=type=>String(find(type,all)?.value??'');
      return {name:find(0x23,all)?.value,
        details:{manufacturer:text(0x20),model:text(0x21),serialNumber:text(0x30),firmwareRevision:text(0x52)},min:target?.minValue??5,max:target?.maxValue??25,
        // Humidity may sit in the thermostat or in a sensor of its own next to it.
        ids:{current:key(find(0x11)),target:key(target),mode:key(find(0x33)),heating:key(find(0xf)),humidity:key(find(0x10)??find(0x10,all))}};
    });
  });
}
function choose(found,room){
  const list=room?found.filter(t=>t.name===room):found;
  if(list.length!==1)throw Error(`expected one thermostat${room?` named "${room}"`:''}, found: ${found.map(t=>t.name).join(', ')||'none'}`);
  const [t]=list;
  if(!t.ids.current||!t.ids.target||!t.ids.mode)throw Error('this Tado thermostat lacks a temperature or mode');
  return t;
}
const OFF=0,HEAT=1,AUTO=3;
export function openTado(dir,{room,timeout=15000}={}){
  let client,found,thermostat,notify,subscribed=false,lost=false;
  const close=async()=>{const old=client;client=undefined;subscribed=false;await old?.close()};
  // The bridge then reports changes itself. Reading still works without it, so a failure is no problem.
  const subscribe=async()=>{
    const from=client;
    subscribed=true;
    from.removeAllListeners();
    from.on('event',()=>notify());
    from.on('event-disconnect',()=>{if(from===client)subscribed=false});
    await within(5000,from.subscribeCharacteristics(Object.values(thermostat.ids).filter(Boolean))).catch(()=>{if(from===client)subscribed=false});
  };
  const attempt=async work=>{
    try{
      if(!linked(dir))throw Object.assign(Error('not linked to a Tado bridge'),{code:'UNLINKED'});
      // The library would reopen a dropped connection with its old encryption, which the bridge cannot read.
      if(client?._defaultConnection?.isConnected()===false)await close();
      if(!client){
        const data=load(dir);
        // The bridge may have another address or port after a restart.
        const now=lost&&await discover(data.id);
        if(now&&(now.address!==data.address||now.port!==data.port))save(dir,Object.assign(data,{address:now.address,port:now.port}));
        client=new HttpClient(data.id,data.address,data.port,data.keys,{usePersistentConnections:true});
        found=thermostats(await within(timeout,client.getAccessories()));
      }
      const result=await within(timeout,work());
      if(notify&&thermostat&&!subscribed)await subscribe();
      lost=false;
      return result;
    }catch(e){if(e.code!=='REFUSED'){lost=true;await close()}throw e}
  };
  const get=async()=>{
    thermostat=choose(found,room);
    const {ids}=thermostat,wanted=Object.values(ids).filter(Boolean);
    const {characteristics}=await client.getCharacteristics(wanted);
    const value=id=>characteristics.find(c=>!c.status&&`${c.aid}.${c.iid}`===id)?.value;
    const current=value(ids.current),target=value(ids.target),humidity=value(ids.humidity),mode=value(ids.mode);
    if(!Number.isFinite(current)||!Number.isFinite(target)||![OFF,HEAT,AUTO].includes(mode))
      throw Error('the Tado bridge gave no usable temperature or mode');
    // Heat says whether the heating is on, heating whether the Tado asks for heat right now.
    return {current,target,heat:mode!==OFF,auto:mode===AUTO,heating:value(ids.heating)===HEAT,humidity:Number.isFinite(humidity)?humidity:null};
  };
  return {
    read:()=>attempt(get),
    // What the thermostat says about itself, with its limits. Kept, so it is the same after a start without the bridge.
    async details(){
      if(!linked(dir))return {};
      let kept={};
      try{kept=JSON.parse(readFileSync(detailsFile(dir),'utf8'))}catch{}
      // Before 1.4.0 the limits were not kept.
      if(kept.max!==undefined)return kept;
      try{
        const {details:about,min,max}=await attempt(async()=>choose(found,room)),details={...about,min,max};
        if(!Object.values(about).every(Boolean))return {...kept,min,max};
        writeFileSync(detailsFile(dir),JSON.stringify(details),{mode:0o600});
        return details;
      }catch{return kept}
    },
    // Calls back when something changed. It does not say what: read it.
    watch(callback){notify=callback},
    rooms:()=>attempt(async()=>found.map(t=>t.name)),
    limit:value=>Math.min(thermostat?.max??25,Math.max(thermostat?.min??5,Math.round(value*10)/10)),
    // Heat means a fixed target. In Auto, Tado's own schedule would change it again.
    write:({target,heat})=>attempt(async()=>{
      const now=await get(),{ids}=thermostat;
      const values=heat?{[ids.target]:target,...(now.heat&&!now.auto?{}:{[ids.mode]:HEAT})}:{[ids.mode]:OFF};
      const refused=()=>Object.assign(Error('the Tado bridge refused the change'),{code:'REFUSED'});
      const result=await client.setCharacteristics(values).catch(e=>{throw [400,422].includes(e.statusCode)?refused():e});
      if(result?.characteristics?.some(c=>c.status))throw refused();
    }),
    close
  };
}
