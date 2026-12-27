// Runs only while the settings page is open. It links the Tado bridge and reads it; it never changes the heating.
import {HomebridgePluginUiServer,RequestError} from '@homebridge/plugin-ui-utils';
import {discover,linked,openTado,pair,tadoDir,unpair} from '../src/tado.js';
const explain=e=>/^M4/.test(e.message)?'The Tado bridge did not accept this code. Check the 8 digits and try again.'
  :/^M\d/.test(e.message)?'The Tado bridge refused to link. Unplug it for ten seconds, wait a minute and try again.'
  :e.message[0].toUpperCase()+e.message.slice(1).replace(/([^.])$/,'$1.');
// The page asks for news every few seconds, which would fill the Homebridge log.
console.log=()=>{};
class Server extends HomebridgePluginUiServer{
  busy;
  constructor(){
    super();
    const dir=tadoDir(this.homebridgeStoragePath);
    // Closing the page ends this process. Finish linking first: the bridge would keep keys that nobody has.
    process.on('SIGTERM',async()=>{await this.busy?.catch(()=>{});process.exit()});
    const on=(path,work)=>this.onRequest(path,async body=>{try{return await work(body)}catch(e){throw new RequestError(explain(e),{})}});
    const alone=work=>{
      if(this.busy)throw Error('still working on the previous step');
      return this.busy=work().finally(()=>{this.busy=undefined});
    };
    // Kept open while the page shows the temperature, so the bridge gets one connection instead of many.
    let tado,shown;
    const release=async()=>{const old=tado;tado=undefined;await old?.close()};
    on('/status',async({room})=>{
      if(!linked(dir)){await release();return {linked:false}}
      if(!tado||shown!==room){await release();tado=openTado(dir,{room:room||undefined});shown=room}
      const answer={linked:true};
      try{answer.rooms=await tado.rooms();answer.now=await tado.read()}catch(e){answer.error=explain(e)}
      return answer;
    });
    on('/find',async()=>{
      const bridge=await discover();
      return bridge&&{id:bridge.id,free:bridge.free};
    });
    on('/link',({id,code})=>alone(async()=>{
      const digits=String(code).replace(/\D/g,'');
      if(digits.length!==8)throw Error('the code has 8 digits');
      const bridge=await discover(String(id));
      if(!bridge)throw Error('the Tado bridge is no longer found on the network');
      await pair(dir,bridge,digits.replace(/(...)(..)(...)/,'$1-$2-$3'));
    }));
    on('/unlink',()=>alone(async()=>{await release();await unpair(dir)}));
    this.ready();
  }
}
new Server();
