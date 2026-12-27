// The Tado side against a real HomeKit bridge from hap-nodejs. Run with npm run test:bridge, which has no way out to the
// real network, so the test bridge is never visible there and a real Tado bridge cannot be found by accident.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {networkInterfaces,tmpdir} from 'node:os';
import {join} from 'node:path';
import hap from '@homebridge/hap-nodejs';
import {discover,linked,openTado,pair,pairingFile,unpair} from '../../src/tado.js';
assert.deepEqual(Object.keys(networkInterfaces()).filter(n=>n!=='lo'),['d0'],'only on the isolated test network');
const {Accessory,Bridge,Characteristic:C,Service,HAPStorage,uuid}=hap;
const base=mkdtempSync(join(tmpdir(),'tado-bridge-')),dir=join(base,'tado-v3'),code='246-81-357';
HAPStorage.setCustomStoragePath(join(base,'hap'));
let port=45811,bridge,room;
const state={current:19.4,target:20,mode:3,heating:1,humidity:48},sets=[];
async function start(){
  bridge=new Bridge('tado Internet Bridge Test',uuid.generate('b'));
  bridge.getService(Service.AccessoryInformation).setCharacteristic(C.Model,'tado Internet Bridge');
  const accessory=new Accessory('Hall',uuid.generate('t'));
  accessory.getService(Service.AccessoryInformation).setCharacteristic(C.Manufacturer,'tado').setCharacteristic(C.Model,'ST01').setCharacteristic(C.SerialNumber,'RU0000000001').setCharacteristic(C.FirmwareRevision,'54.20');
  room=accessory.addService(Service.Thermostat,'Hall');
  const on=(type,key)=>room.getCharacteristic(type).onGet(()=>state[key]).onSet(v=>{sets.push([key,v]);state[key]=v});
  on(C.CurrentTemperature,'current');on(C.TargetTemperature,'target').setProps({minValue:5,maxValue:25,minStep:0.1});
  on(C.TargetHeatingCoolingState,'mode').setProps({validValues:[0,1,3]});on(C.CurrentRelativeHumidity,'humidity');on(C.CurrentHeatingCoolingState,'heating');
  bridge.addBridgedAccessory(accessory);
  await bridge.publish({username:'0E:11:22:33:44:55',pincode:code,port,category:2,advertiser:'ciao'});
}
// A bridge tells the network a moment later that it was linked or released, and an older answer can still be on its way.
async function announced(free){
  for(let i=0;i<25;i++){
    await new Promise(r=>setTimeout(r,200));
    const found=await discover();
    if(found?.free===free)return found;
  }
  assert.fail(`the bridge does not say that it is ${free?'free':'linked'}`);
}
// Talks to the settings page's server the way the Homebridge UI does.
function page(){
  const child=fork('homebridge-ui/server.js',[],{cwd:join(import.meta.dirname,'../..'),silent:true,env:{...process.env,HOMEBRIDGE_STORAGE_PATH:base}});
  const it={child,output:'',next:0,ended:new Promise(r=>child.once('exit',r)),waiting:new Map()};
  child.stdout.on('data',d=>it.output+=d);child.stderr.on('data',d=>it.output+=d);
  const ready=new Promise(r=>child.on('message',m=>{
    if(m.action==='ready')r();else it.waiting.get(m.payload.requestId)?.(m.payload);
  }));
  it.ask=async(path,body)=>{
    await ready;const requestId=String(++it.next);
    return new Promise((done,fail)=>{
      it.waiting.set(requestId,({success,data})=>success?done(data):fail(Error(data.message)));
      child.send({action:'request',requestId,path,body});
    });
  };
  return it;
}
test('pair, read, control, reconnect and release',{timeout:90000},async t=>{
  t.after(async()=>{await bridge?.unpublish();rmSync(base,{recursive:true,force:true});setTimeout(()=>process.exit(),200).unref()});
  await start();
  let ui=page();
  t.after(()=>ui.child.kill('SIGKILL'));
  assert.deepEqual(await ui.ask('/status',{}),{linked:false});
  const {id,free}=await ui.ask('/find');assert.equal(free,true);
  await assert.rejects(ui.ask('/link',{id,code:'123'}),/8 digits/);
  await assert.rejects(ui.ask('/link',{id,code:'111-22-333'}),/did not accept this code/);
  assert.equal(linked(dir),false);
  await ui.ask('/link',{id,code:code.replaceAll('-','')});
  assert.equal(statSync(pairingFile(dir)).mode&0o777,0o600);
  assert.ok(!readFileSync(pairingFile(dir),'utf8').includes(code),'the code is not saved');
  const status=await ui.ask('/status',{});
  assert.deepEqual(status,{linked:true,rooms:['Hall'],now:{current:19.4,target:20,heat:true,auto:true,heating:true,humidity:48}});
  await assert.rejects(ui.ask('/link',{id,code}),/Already linked/);
  assert.match((await ui.ask('/status',{room:'Attic'})).error,/One thermostat|expected one|Expected one/);
  // In use by something else, as with Apple Home now.
  const keep=join(base,'keep');copyFileSync(pairingFile(dir),keep);rmSync(pairingFile(dir));
  await announced(false);assert.equal((await ui.ask('/find')).free,false);
  await assert.rejects(ui.ask('/link',{id,code}),/Remove it from Apple Home first/);
  copyFileSync(keep,pairingFile(dir));
  await ui.ask('/unlink');assert.equal(linked(dir),false);await announced(true);
  // The page is closed while the bridge is being linked. The keys must still be saved.
  void ui.ask('/link',{id,code});
  for(let i=0;i<4000&&!existsSync(pairingFile(dir));i++)await new Promise(r=>setTimeout(r,2));
  assert.equal(readFileSync(pairingFile(dir),'utf8'),'','closed while linking');
  ui.child.disconnect();await ui.ended;
  assert.equal(linked(dir),true);
  assert.ok(!/246|\d{3}-\d{2}-\d{3}/.test(ui.output.replaceAll(base,'')),'no code in the log');
  ui=page();
  const tado=openTado(dir,{timeout:4000});
  assert.deepEqual(await tado.read(),{current:19.4,target:20,heat:true,auto:true,heating:true,humidity:48});
  const details={manufacturer:'tado',model:'ST01',serialNumber:'RU0000000001',firmwareRevision:'54.20',min:5,max:25};
  assert.deepEqual(await tado.details(),details);
  // Kept by an older version, without the limits.
  const {min,max,...older}=details;writeFileSync(join(dir,'thermostat.json'),JSON.stringify(older));
  assert.deepEqual(await tado.details(),details);
  assert.deepEqual(sets,[],'reading changes nothing');
  await tado.write({target:21.5,heat:true});
  assert.deepEqual([state.target,state.mode],[21.5,1],'leaves the Tado schedule');
  sets.length=0;await tado.write({target:18,heat:true});assert.deepEqual(sets,[['target',18]]);
  await tado.write({target:18,heat:false});assert.equal(state.mode,0);assert.equal((await tado.read()).heat,false);
  assert.deepEqual([tado.limit(30),tado.limit(1),tado.limit(20.04)],[25,5,20]);
  // The bridge reports a change made elsewhere, also after it has restarted.
  let reports=0;
  const reported=async()=>{for(let i=0;i<100&&!reports;i++)await new Promise(r=>setTimeout(r,20));assert.ok(reports);reports=0};
  const elsewhere=(type,key,value)=>{state[key]=value;room.updateCharacteristic(type,value)};
  tado.watch(()=>{reports++});await tado.read();await new Promise(r=>setTimeout(r,300));reports=0;
  elsewhere(C.TargetTemperature,'target',19);await reported();
  assert.equal((await tado.read()).target,19);
  // It is on again, and the room is warm enough.
  state.mode=1;elsewhere(C.CurrentHeatingCoolingState,'heating',0);await reported();
  assert.deepEqual([(await tado.read()).heating,(await tado.read()).heat],[false,true],'on, but not heating now');
  // Refused by the bridge: reading goes on over the same connection.
  room.getCharacteristic(C.TargetTemperature).onSet(()=>{throw new hap.HapStatusError(-70402)});
  await assert.rejects(tado.write({target:23,heat:true}),{code:'REFUSED'});assert.equal((await tado.read()).current,19.4);
  room.getCharacteristic(C.TargetTemperature).onSet(v=>{state.target=v});
  // The bridge restarts on the same port. The next change arrives at once, not after a timeout.
  await bridge.unpublish();await new Promise(r=>setTimeout(r,300));await start();
  const began=Date.now();await tado.write({target:22,heat:true});assert.equal(state.target,22);assert.ok(Date.now()-began<3000);
  // The bridge restarts on another port.
  await bridge.unpublish();
  await assert.rejects(tado.read());
  assert.deepEqual(await tado.details(),details,'also without the bridge');
  port=45822;await start();
  let back;for(let i=0;i<3&&!back;i++)back=await tado.read().catch(()=>undefined);
  assert.equal(back?.current,19.4);assert.equal(JSON.parse(readFileSync(pairingFile(dir),'utf8')).port,45822);
  reports=0;elsewhere(C.CurrentTemperature,'current',20.1);await reported();elsewhere(C.CurrentTemperature,'current',19.4);
  // A running plugin notices that the page unlinks and links the bridge.
  await tado.read();
  await ui.ask('/unlink');
  await assert.rejects(tado.read(),{code:'UNLINKED'});
  assert.deepEqual(await tado.details(),{});assert.equal(existsSync(join(dir,'thermostat.json')),false);
  await announced(true);
  await ui.ask('/link',{id,code});
  assert.equal((await tado.read()).current,19.4);
  await tado.close();await ui.ask('/unlink');
  // It can be added to Apple Home again.
  await announced(true);
  // The keys cannot be saved after pairing: the bridge must not stay locked.
  mkdirSync(pairingFile(dir)+'.new');
  await assert.rejects(pair(dir,await discover(),code),{code:'EISDIR'});
  assert.equal(linked(dir),false);await announced(true);
  // Keys the bridge does not accept stay, as long as it is in use. Once it says it is free, they are useless.
  await pair(dir,await discover(),code);
  const right=readFileSync(pairingFile(dir),'utf8'),other=JSON.parse(right);other.keys.iOSDevicePairingID=Buffer.from('someone else').toString('hex');
  writeFileSync(pairingFile(dir),JSON.stringify(other));
  await announced(false);await assert.rejects(unpair(dir));assert.equal(linked(dir),true);
  writeFileSync(pairingFile(dir),right);await unpair(dir);assert.equal(existsSync(pairingFile(dir)+'.old'),false);
  await announced(true);
  writeFileSync(pairingFile(dir),right);await unpair(dir);assert.equal(linked(dir),false);
  assert.equal(readFileSync(pairingFile(dir)+'.old','utf8'),right);assert.equal(statSync(pairingFile(dir)+'.old').mode&0o777,0o600);
});
