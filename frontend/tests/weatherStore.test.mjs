import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import ts from 'typescript';
const source = ts.transpileModule(fs.readFileSync('src/lib/weatherStore.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const hisar = {lat:29.15, lon:75.72, city:'Hisar', region:'Haryana', country:'India'};
const delhi = {...hisar, lat:28.61, lon:77.21, city:'Delhi'};
const tick = () => new Promise(resolve => setImmediate(resolve));
function harness(saved, mode='manual') {
  const memory = new Map(saved ? [['pnapana.weatherLocation',JSON.stringify(saved)],['pnapana.weatherLocationMode',mode]] : []);
  const calls=[]; const gps=[]; const events={};
  const exports={};
  const context={setInterval:()=>1,clearInterval:()=>{},exports, require:()=>({getApiUrl:()=>'/weather.php'}),process:{env:{}},AbortSignal,URLSearchParams,Intl,Date,Number,JSON,Promise,Set,Math,
    localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},
    window:{addEventListener:(k,fn)=>events[k]=fn},
    navigator:{onLine:true,geolocation:{getCurrentPosition:(ok,fail,options)=>gps.push({ok,fail,options})}},
    fetch:(url,options)=>new Promise((resolve,reject)=>calls.push({url,options,resolve,reject}))};
  vm.runInNewContext(source,context);
  const weather=(i,temp=20)=>calls[i].resolve({ok:true,json:async()=>({status:'success',weather:{temp,isDay:true}})});
  const place=i=>calls[i].resolve({ok:true,json:async()=>({city:'Delhi',principalSubdivision:'Delhi',countryName:'India'})});
  return {s:exports,memory,calls,gps,events,context,weather,place};
}
test('manual startup, multiple subscribers and refresh never request GPS', async()=>{
 const h=harness(hisar); let updates=0; h.s.subscribeWeather(()=>updates++); h.s.subscribeWeather(()=>updates++);
 h.s.initializeWeather(); h.s.initializeWeather(); assert.equal(h.calls.length,1); h.weather(0); await tick();
 const p=h.s.refreshWeather(); assert.equal(h.gps.length,0); assert.deepEqual(JSON.parse(h.calls[1].options.body),{lat:hisar.lat,lon:hisar.lon});h.weather(1);await p;
 assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Hisar');assert.ok(updates>=4);
});
test('empty startup does not request GPS',()=>{const h=harness();h.s.initializeWeather();assert.equal(h.gps.length,0);assert.equal(h.calls.length,0);});
test('late weather response cannot overwrite a newer city',async()=>{
 const h=harness();const a=h.s.chooseWeatherLocation(hisar);const b=h.s.chooseWeatherLocation(delhi);
 h.weather(1,30);await b;h.weather(0,10);await a;assert.equal(h.s.getWeatherSnapshot().weather.temp,30);assert.equal(h.s.getWeatherSnapshot().weather.city,'Delhi');
});
test('refresh failure preserves valid weather and reports error',async()=>{
 const h=harness(hisar);h.s.initializeWeather();h.weather(0);await tick();const before=h.s.getWeatherSnapshot().weather;
 const p=h.s.refreshWeather();h.calls[1].reject(new Error('Weather unavailable'));await p;assert.equal(h.s.getWeatherSnapshot().weather,before);assert.match(h.s.getWeatherSnapshot().error,/unavailable/);
});
for (const failure of ['denied','inaccurate','invalid','unresolved']) test(`GPS ${failure} keeps selected city and weather`,async()=>{
 const h=harness(hisar);h.s.initializeWeather();h.weather(0);await tick();const before=h.s.getWeatherSnapshot().weather;const persisted=h.memory.get('pnapana.weatherLocation');
 const p=h.s.useDeviceWeatherLocation();assert.equal(h.gps[0].options.maximumAge,0);
 if(failure==='denied')h.gps[0].fail({code:1,PERMISSION_DENIED:1});
 else h.gps[0].ok({coords:{latitude:failure==='invalid'?100:28.61,longitude:77.21,accuracy:failure==='inaccurate'?90000:30}});
 await tick();if(failure==='unresolved'){h.calls[1].resolve({ok:false});}await p;
 assert.equal(h.s.getWeatherSnapshot().weather,before);assert.equal(h.memory.get('pnapana.weatherLocation'),persisted);assert.ok(h.s.getWeatherSnapshot().error);
});
test('successful fresh GPS persists only after city resolution and restores without GPS',async()=>{
 const h=harness(hisar);h.s.initializeWeather();h.weather(0);await tick();const p=h.s.useDeviceWeatherLocation();h.gps[0].ok({coords:{latitude:28.61,longitude:77.21,accuracy:30}});await tick();
 assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Hisar');h.place(1);await tick();assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Delhi');assert.equal(h.s.getWeatherSnapshot().weather,null);h.weather(2);await p;
 const record=JSON.parse(h.memory.get('pnapana.weatherLocation'));assert.equal(record.mode,'device');const restart=harness(record,'device');restart.s.initializeWeather();assert.equal(restart.gps.length,0);assert.equal(restart.s.getWeatherSnapshot().locationMode,'device');
});
test('manual choice supersedes pending GPS',async()=>{
 const h=harness();const gps=h.s.useDeviceWeatherLocation();const manual=h.s.chooseWeatherLocation(hisar);h.weather(0);await manual;h.gps[0].ok({coords:{latitude:28.61,longitude:77.21,accuracy:30}});await gps;assert.equal(h.calls.length,1);assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Hisar');
});
test('new city API failure never exposes previous city weather to care consumers',async()=>{
 const h=harness(hisar);h.s.initializeWeather();h.weather(0);await tick();const revision=h.s.getWeatherSnapshot().revision;const p=h.s.chooseWeatherLocation(delhi);h.calls[1].reject(new Error('Failed'));await p;
 assert.equal(h.s.getWeatherSnapshot().weather,null);assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Delhi');assert.ok(h.s.getWeatherSnapshot().revision>revision);
});
test('cross-tab selection updates shared state',async()=>{
 const h=harness(hisar);h.s.initializeWeather();h.weather(0);await tick();h.memory.set('pnapana.weatherLocation',JSON.stringify({...delhi,mode:'manual'}));h.events.storage({key:'pnapana.weatherLocation'});assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Delhi');h.weather(1);await tick();assert.equal(h.s.getWeatherSnapshot().weather.city,'Delhi');
});
test('unavailable GPS and offline refresh retain selection with actionable errors',async()=>{
 const h=harness(hisar);h.s.initializeWeather();h.weather(0);await tick();const p=h.s.useDeviceWeatherLocation();h.gps[0].fail({code:2,POSITION_UNAVAILABLE:2});await p;assert.match(h.s.getWeatherSnapshot().error,/Location Services/);
 h.context.navigator.onLine=false;const refresh=h.s.refreshWeather();h.calls[1].reject(new Error('Fetch failed'));await refresh;assert.match(h.s.getWeatherSnapshot().error,/offline/);assert.equal(h.s.getWeatherSnapshot().weather.city,'Hisar');
});
test('invalid persisted coordinates never reach the backend',()=>{const h=harness({...hisar,lat:120});h.s.initializeWeather();assert.equal(h.calls.length,0);assert.equal(h.s.getWeatherSnapshot().selectedLocation,null);});
async function following(mode, permission='granted') {
 const h=harness({...hisar,mode},mode);h.context.navigator.permissions={query:async()=>({state:permission})};
 h.s.initializeWeather();h.weather(0);await tick();return h;
}
const at=(h,latitude,longitude,accuracy=50)=>h.gps[0].ok({coords:{latitude,longitude,accuracy}});
test('device location follows the user after a real move',async()=>{
 const h=await following('device');assert.equal(h.gps.length,1);at(h,28.61,77.21);await tick();h.place(1);await tick();h.weather(2,12);await tick();
 const state=h.s.getWeatherSnapshot();assert.equal(state.selectedLocation.city,'Delhi');assert.equal(state.weather.temp,12);assert.equal(JSON.parse(h.memory.get('pnapana.weatherLocation')).city,'Delhi');
});
test('GPS drift and very rough readings keep the saved location',async()=>{
 for(const [lat,accuracy] of [[29.151,50],[28.61,90000]]){const h=await following('device');at(h,lat,75.72,accuracy);await tick();assert.equal(h.calls.length,1);assert.equal(h.s.getWeatherSnapshot().selectedLocation.city,'Hisar');}
});
test('background check never runs for a searched city or without permission',async()=>{
 assert.equal((await following('manual')).gps.length,0);assert.equal((await following('device','prompt')).gps.length,0);
});
