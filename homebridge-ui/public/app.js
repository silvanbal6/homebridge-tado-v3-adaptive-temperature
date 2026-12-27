(()=>{
  const $=id=>document.getElementById(id),hb=window.homebridge;
  let blocks,config,bridge,timer,busy=false;
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  const say=(title,text='')=>{set('title',title);set('text',text)};
  const askCode=()=>say('Tado bridge found','Enter its 8-digit HomeKit code. It is on the bridge or in its manual.');
  const fail=text=>{set('error',text||'');$('error').hidden=!text};
  const panel=name=>{for(const id of ['taken','ready','linked'])$(id).hidden=id!==name};
  const later=ms=>{clearTimeout(timer);timer=setTimeout(refresh,ms)};
  const digits=()=>$('code').value.replace(/\D/g,'').slice(0,8);
  function show({now,rooms=[],error}){
    panel('linked');say('Tado is linked');
    const choice=rooms.length>1,unchosen=choice&&!rooms.includes(config.room);
    $('rooms').hidden=!choice;
    if(choice&&$('room').options.length!==rooms.length+1)
      $('room').replaceChildren(new Option('Choose a room',''),...rooms.map(r=>new Option(r,r,false,r===config.room)));
    $('now').hidden=!now;
    if(now){
      set('now',now.current.toFixed(1)+'°');
      set('more',[now.humidity!==null&&now.humidity+'% humidity',now.heat?'set to '+now.target+'°':'heating off'].filter(Boolean).join(' · '));
    }else set('more',unchosen?'Which room should Apple Home control?':'');
    fail(now||unchosen?'':error);
  }
  // Keeps itself up to date, so nobody has to press "check again".
  async function refresh(){
    if(busy)return;
    let wait=4000;
    try{
      const answer=await hb.request('/status',{room:config.room});
      if(busy)return;
      if(answer.linked){show(answer);wait=10000}
      else{
        const found=await hb.request('/find');
        if(busy)return;
        fail();bridge=found;
        if(!found){panel();say('No Tado bridge found','Check that it has power and is on the same network as Homebridge. Still looking…')}
        else if(!found.free){panel('taken');say('Your Tado bridge is still in Apple Home','This page continues by itself once it is removed.')}
        else{panel('ready');askCode();$('code').focus();return}
      }
    }catch(e){fail(e?.message||'Something went wrong. Trying again…')}
    later(wait);
  }
  async function act(path,body){
    clearTimeout(timer);busy=true;fail();
    const buttons=[...document.querySelectorAll('.tado button,.tado #code')];buttons.forEach(b=>b.disabled=true);
    try{await hb.request(path,body);return true}
    catch(e){fail(e?.message||'Something went wrong. Try again.')}
    finally{busy=false;buttons.forEach(b=>b.disabled=false);$('link').disabled=digits().length!==8}
  }
  $('code').addEventListener('input',()=>{
    const d=digits();$('code').value=[d.slice(0,3),d.slice(3,5),d.slice(5)].filter(Boolean).join('-');$('link').disabled=d.length!==8;
  });
  $('ready').addEventListener('submit',async e=>{
    e.preventDefault();
    const code=digits();if(code.length!==8)return;
    say('Linking…','Keep this window open.');
    if(await act('/link',{id:bridge.id,code})){$('code').value='';say('Tado is linked');panel('linked');await refresh()}
    else{askCode();$('code').select()}
  });
  $('adaptive').addEventListener('change',async()=>{
    config.adaptiveTemperature=$('adaptive').checked;
    await hb.updatePluginConfig(blocks);
    $('restart').hidden=false;
  });
  const ask=open=>{$('sure').hidden=!open;$('unlink').hidden=open;(open?$('no'):$('unlink')).focus()};
  $('unlink').addEventListener('click',()=>ask(true));$('no').addEventListener('click',()=>ask(false));
  $('yes').addEventListener('click',async()=>{if(await act('/unlink')){ask(false);panel();say('Unlinked');await refresh()}else later(10000)});
  $('room').addEventListener('change',async()=>{config.room=$('room').value;await hb.updatePluginConfig(blocks);clearTimeout(timer);await refresh()});
  hb.addEventListener('ready',async()=>{
    // Take over the colour that Homebridge uses for its main buttons.
    const sample=document.createElement('button');sample.className='btn btn-primary';document.body.append(sample);
    const colour=getComputedStyle(sample).backgroundColor;sample.remove();
    if(!/^rgba\(.*, 0\)$|transparent/.test(colour)){
      const style=document.querySelector('.tado').style;
      style.setProperty('--accent',colour);
      style.setProperty('--link',document.body.classList.contains('dark-mode')?`color-mix(in srgb,${colour} 45%,#fff)`:colour);
    }
    blocks=await hb.getPluginConfig();
    if(!blocks.length){blocks.push({platform:'TadoV3AdaptiveTemperature',name:'Tado'});await hb.updatePluginConfig(blocks)}
    [config]=blocks;
    $('adaptive').checked=config.adaptiveTemperature===true;
    await refresh();
  });
})();
