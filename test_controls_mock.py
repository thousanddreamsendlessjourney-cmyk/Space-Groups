from playwright.sync_api import sync_playwright
from pathlib import Path
import re,time
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-gpu'])
 p=b.new_page(viewport={'width':1100,'height':800});errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 html=(root/'index.html').read_text()
 html=re.sub(r'<link rel="stylesheet" href="style.css\?v=[^"]+">',lambda _: '<style>'+(root/'style.css').read_text()+'</style>',html)
 html=re.sub(r'<script src="[^"]+"(?: defer)?></script>','',html)
 p.goto('about:blank');p.set_content(html)
 patch='''(()=>{const orig=HTMLCanvasElement.prototype.getContext;let counter=1;
 const gl=new Proxy({}, {get(o,k){if(k==='getShaderParameter'||k==='getProgramParameter')return ()=>true;
  if(k==='getError')return ()=>0;
  if(k==='NO_ERROR')return 0;
  if(k==='createBuffer'||k==='createTexture'||k==='createVertexArray'||k==='createProgram'||k==='createShader')return ()=>({fake:counter++});
  if(k==='getUniformLocation')return ()=>({uniform:true});
  if(k==='getShaderInfoLog'||k==='getProgramInfoLog')return ()=>'';
  if(k==='canvas')return document.getElementById('scene');
  if(k==='getParameter')return ()=>2048;
  if(typeof k==='string'&&k===k.toUpperCase())return 1;
  return ()=>{};
 }});
 HTMLCanvasElement.prototype.getContext=function(t,...args){if(t==='webgl2')return gl;return orig.call(this,t,...args)};
 })();'''
 p.add_script_tag(content=patch)
 for x in ['assets-inline.js','volume-inline.js','spacegroups-data.js','fundamental-faces.js','crystals.js','section-patterns.js','main.js']:
  t=time.monotonic();p.add_script_tag(content=(root/x).read_text());print('loaded',x,round(time.monotonic()-t,2),flush=True)
 try:p.wait_for_function('window.SPACEGROUP_DEBUG && window.SPACEGROUP_DEBUG.materialNames.length===9',timeout=60000)
 except Exception as e:print('FAILED',str(e)[:500]);print('error box',p.locator('#error').text_content());print('PAGE ERR',errors[:5]);raise
 print('init',p.evaluate('''() => ({len:SPACEGROUP_DEBUG.GROUPS.length,selected:SPACEGROUP_DEBUG.state.group,symbol:SPACEGROUP_DEBUG.GROUPS[SPACEGROUP_DEBUG.state.group].symbol,opts:document.querySelectorAll('#group option').length})'''),flush=True)
 assert p.evaluate('SPACEGROUP_DEBUG.GROUPS.length')==230
 assert p.evaluate("document.querySelectorAll('#group option').length")==230
 p.locator('#groupSearch').fill('225')
 print('search',p.locator('#groupResultCount').text_content(),p.locator('#group').text_content()[:150],flush=True)
 p.locator('#groupSearch').fill('')
 p.locator('#crystalSystem').select_option('hexagonal')
 print('hex',p.locator('#groupResultCount').text_content(),flush=True)
 p.locator('#groupFeatured').select_option('225')
 print('featured',p.evaluate("[SPACEGROUP_DEBUG.state.group,SPACEGROUP_DEBUG.GROUPS[SPACEGROUP_DEBUG.state.group].order]"),flush=True)
 p.locator('#ground').check()
 # Group Pm: ensure changing the period scales specimen, never transforms viewer or floor.
 p.locator('#groupFeatured').select_option('6')
 d='SPACEGROUP_DEBUG'
 before=p.evaluate(f'''()=>{{const s={d}.state;return {{period:s.period,origin:s.origin.slice(),seed:[...s.seed],ground:s.ground,cell:{d}.point({d}.cellOp([0,0,0],{d}.GROUPS[s.group].ops[0]),s.origin)}}}}''')
 p.locator('#period').evaluate("e=>{e.value='1.20';e.dispatchEvent(new Event('input',{bubbles:true}))}")
 after=p.evaluate(f'''()=>{{const s={d}.state;return {{period:s.period,origin:s.origin.slice(),seed:[...s.seed],ground:s.ground,cell:{d}.point({d}.cellOp([0,0,0],{d}.GROUPS[s.group].ops[0]),s.origin)}}}}''')
 ratio=after['period']/before['period'];print('period ratio',ratio,flush=True)
 assert abs(ratio-2.0)<1e-8
 assert after['origin']==before['origin'], 'Cell origin must never move'
 assert after['ground']==before['ground'], 'Floor toggle changed'
 for idx in [0,1,2,4,5,6,8,9,10]:
  assert abs(after['seed'][idx]-before['seed'][idx]*ratio)<2e-7,(idx,before['seed'][idx],after['seed'][idx])
 for i in range(3):
  assert abs(after['seed'][12+i] - (before['origin'][i]+ratio*(before['seed'][12+i]-before['origin'][i])))<1e-6
  assert abs(after['cell'][i] - (before['origin'][i]+ratio*(before['cell'][i]-before['origin'][i])))<1e-6
 # The separate motif-size slider must not change period or lattice origin.
 p.locator('#occupancy').evaluate("e=>{e.value='45';e.dispatchEvent(new Event('input',{bubbles:true}))}")
 size_after=p.evaluate(f'''()=>{{const s={d}.state;return {{period:s.period,origin:s.origin.slice(),seed:[...s.seed]}}}}''')
 assert size_after['period']==after['period'] and size_after['origin']==after['origin']
 assert abs(size_after['seed'][0]-after['seed'][0])>1e-4
 # A further period change must keep the adjusted motif-to-cell size ratio.
 p.locator('#period').evaluate("e=>{e.value='0.60';e.dispatchEvent(new Event('input',{bubbles:true}))}")
 reset=p.evaluate(f'''()=>{{const s={d}.state;return {{period:s.period,origin:s.origin.slice(),seed:[...s.seed]}}}}''')
 assert abs(reset['period']-.6)<1e-9
 assert reset['origin']==before['origin']
 assert abs(reset['seed'][0]-size_after['seed'][0]*.5)<1e-6
 print('Scaling checks pass: fixed origin, motif + cell grow together, separate motif slider, no floor transform',flush=True)
 # activation of sheet and volume
 p.locator('#representation').select_option('sheet');p.evaluate(f'{d}.regen()')
 print('sheet geometry',p.evaluate(f'{d}.sheetCount'),flush=True)
 assert p.evaluate(f'{d}.sheetCount')>0
 p.locator('#representation').select_option('slice')
 p.evaluate(f'{d}.regen()')
 p.wait_for_timeout(250)
 print('slice ready',p.evaluate(f'{d}.getGLError()'),flush=True)
 # Representative settings in all seven crystal systems, including high-order cubic.
 for n in [1,14,62,76,146,194,221,225,230]:
  p.evaluate(f'{d}.changeGroup({n-1})')
  p.evaluate(f'{d}.regen()')
  obj=p.evaluate(f'()=>({{group:{d}.state.group,order:{d}.GROUPS[{d}.state.group].ops.length,ready:{d}.volumeTexture!==null,error:document.querySelector("#error").textContent}})')
  print('group',n,'ops',obj['order'],'volume',obj['ready'],flush=True)
  assert obj['group']==n-1 and obj['order']>0 and not obj['error']
 # The perspective shortcut and crop sliders should reproduce the P4 study.
 p.locator('#representation').select_option('motif')
 p.locator('#perspective').click()
 assert p.evaluate('''() => {
   const d=SPACEGROUP_DEBUG, s=d.state; d.regen();
   return [s.group,s.motif,s.spherical,s.grid,s.radius,s.fadeStart,s.sceneCount];
 }''') == [74,'magnet',True,False,8,6,6420]
 p.locator('#radius').evaluate("e=>{e.value='16';e.dispatchEvent(new Event('input'))}")
 assert p.evaluate('''() => {
   const d=SPACEGROUP_DEBUG, s=d.state; d.regen();
   return [s.radius,s.fadeStart,s.sceneCount];
 }''') == [16,14,51200]
 p.locator('#fadeStart').evaluate("e=>{e.value='16';e.dispatchEvent(new Event('input'))}")
 assert p.evaluate(f'{d}.state.fadeStart')==16
 for name in ['diamond','frame','tripod','amethyst','topaz','rutile','graphite','pyrite','fluorite','halite','archer','target','tree','magnet']:
  p.keyboard.press('m')
  assert p.evaluate(f'{d}.state.motif')==name
  assert p.locator('#motif').input_value()==name
 p.locator('#radius').evaluate("e=>{e.value='6';e.dispatchEvent(new Event('input'))}")
 p.locator('#spherical').uncheck()
 assert p.evaluate('''() => {
   const d=SPACEGROUP_DEBUG; d.regen();
   return [d.state.fadeStart,d.state.sceneCount];
 }''')==[6,1144]
 p.evaluate('''() => {
   const d=SPACEGROUP_DEBUG;
   d.setVal('quality','safe');d.changeGroup(224);d.resetAll();d.regen();
 }''')
 assert p.evaluate(f'{d}.state.sceneCount')==192
 print('P4 perspective, fourteen motifs, maximum radius and wrapped Fm-3m orbit pass',flush=True)
 assert p.evaluate('''() => {
  const d=SPACEGROUP_DEBUG,s=d.state;
  d.setVal('grid',false);
  for(const [id,c] of Object.entries(ATLAS_CRYSTALS.catalog)){
   d.setVal('motif',id);
   document.getElementById('nativeLattice').click();
   d.regen();
   if(!s.native||s.group!==c.group-1||!s.sceneCount)return false;
   d.changeGroup(229);d.regen();
   if(s.native||s.motif!==id||!s.sceneCount)return false;
  }
  s.menuRow=7;d.menuChange(1);
  if(!s.native)return false;
  d.setVal('representation','slice');
  s.menuRow=6;
  const visited=new Set();
  for(let i=0;i<d.materialNames.length;i++){
   d.menuChange(1);d.regen();visited.add(s.volume);
  }
  return !s.native&&visited.size===9&&d.canonicalCache.size===1;
 }''')
 for name in ['amethyst','topaz','rutile','graphite','pyrite','fluorite','halite']:
  p.locator('#crystalPicker').select_option(name)
  assert p.evaluate('[SPACEGROUP_DEBUG.state.representation,SPACEGROUP_DEBUG.state.motif]')==['motif',name]
  assert p.locator('#nativeLattice').is_visible()
 for name in ['lamina','waves','beacons','helix','chevrons','rails']:
  p.locator('#volumePicker').select_option(name)
  assert p.evaluate('[SPACEGROUP_DEBUG.state.representation,SPACEGROUP_DEBUG.state.volume]')==['slice',name]
  assert p.locator('#volumeHint').is_visible()
  assert p.locator('#crystalPicker').input_value()==''
 assert p.evaluate('''() => {
  const d=SPACEGROUP_DEBUG,s=d.state;
  s.menuRow=0;d.menuChange(1);
  if(s.motif!=='amethyst'||s.representation!=='motif')return false;
  s.menuRow=1;d.menuChange(1);d.menuChange(1);
  return s.representation==='slice'&&s.volume==='waves';
 }''')
 print('errors',errors[:4],flush=True)
 assert not errors
 b.close()
