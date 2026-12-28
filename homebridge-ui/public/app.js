(()=>{
  const $=id=>document.getElementById(id),hb=window.homebridge;
  let blocks,config,saved,bridge,timer,busy=false;
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  const say=(title,text='')=>{set('title',title);set('text',text)};
  const askCode=()=>say('Link your Tado bridge','Enter the 8-digit HomeKit code. It is on the bridge or in its manual.');
  const fail=text=>{set('error',text||'');$('error').hidden=!text};
  // look: searching, taken: still in Apple Home, ready: waiting for the code, linked: done.
  function panel(name,waiting){
    $('linked').hidden=name!=='linked';$('setup').hidden=name==='linked';$('setup').dataset.step=name;
    $('taken').hidden=name!=='taken';$('ready').hidden=name!=='ready';
    $('wait').hidden=!waiting;set('waiting',waiting||'');$('after').hidden=name!=='taken';
    const code=name==='ready',[now,other]=code?['step2','step1']:['step1','step2'];
    $(now).setAttribute('aria-current','step');$(other).removeAttribute('aria-current');$('step1').classList.toggle('done',code);
  }
  const contact=ok=>{set('contact',ok?'Connected':'No contact');$('contact').classList.toggle('lost',!ok)};
  function value(id,number,unit){
    const small=document.createElement('small');small.textContent=unit||'';
    if($(id).textContent!==number+small.textContent)$(id).replaceChildren(number,small);
  }
  function values(now){
    value('current',now?now.current.toFixed(1):'–',now&&'°C');
    value('target',!now?'–':now.heat?String(now.target):'Off',now?.heat&&'°C');
    value('humidity',now&&now.humidity!==null?String(now.humidity):'–',now&&now.humidity!==null&&'%');
  }
  const later=ms=>{clearTimeout(timer);timer=setTimeout(refresh,ms)};
  const digits=()=>$('code').value.replace(/\D/g,'').slice(0,8);
  function show({now,rooms=[],error}){
    panel('linked');
    const choice=rooms.length>1,unchosen=choice&&!rooms.includes(config.room);
    $('rooms').hidden=!choice;$('climate').hidden=unchosen;
    if(choice&&$('room').options.length!==rooms.length+1)
      $('room').replaceChildren(new Option('Choose a room',''),...rooms.map(r=>new Option(r,r,false,r===config.room)));
    contact(!!now||unchosen);values(now);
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
        if(!found){panel('look','Still looking…');say('No Tado bridge found','Check that it has power and is on the same network as Homebridge.')}
        else if(!found.free){panel('taken','Waiting for removal…');say('Prepare your Tado bridge','Your bridge is still in Apple Home. Remove it there before you link it to Homebridge.')}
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
    say('Linking your Tado bridge…','Keep this window open.');set('link','Linking…');
    const done=await act('/link',{id:bridge.id,code});
    set('link','Link bridge');
    if(done){$('code').value='';$('link').disabled=true;contact(true);values();panel('linked');await refresh()}
    else{askCode();$('code').select()}
  });
  $('adaptive').addEventListener('change',async()=>{
    config.adaptiveTemperature=$('adaptive').checked;
    // Say what turning it on does before it is saved.
    if(config.adaptiveTemperature)$('how').open=true;
    await keep();
  });
  // Homebridge's own Save button works only when there is something to save.
  async function keep(){
    await hb.updatePluginConfig(blocks);
    const same=saved&&(config.adaptiveTemperature===true)===saved.adaptive&&(config.room||'')===saved.room;
    $('restart').hidden=!!same;
    if(same)hb.disableSaveButton?.();else hb.enableSaveButton?.();
  }
  const ask=open=>{$('sure').hidden=!open;$('unlink').hidden=open;(open?$('no'):$('unlink')).focus()};
  $('unlink').addEventListener('click',()=>ask(true));$('no').addEventListener('click',()=>ask(false));
  $('yes').addEventListener('click',async()=>{if(await act('/unlink')){ask(false);panel('look','Looking for the bridge…');say('Bridge unlinked');await refresh()}else later(10000)});
  $('room').addEventListener('change',async()=>{config.room=$('room').value;await keep();clearTimeout(timer);await refresh()});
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
    if(blocks.length){[config]=blocks;saved={adaptive:config.adaptiveTemperature===true,room:config.room||''};hb.disableSaveButton?.()}
    else{config={platform:'TadoV3AdaptiveTemperature',name:'Tado'};blocks.push(config);await keep()}
    $('adaptive').checked=config.adaptiveTemperature===true;
    panel('look','One moment…');
    await refresh();
  });
})();
