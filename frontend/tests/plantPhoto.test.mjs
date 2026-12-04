import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const code=ts.transpileModule(fs.readFileSync('src/components/PlantPhoto.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function harness(){
 let failure=null;
 const exports={};
 vm.runInNewContext(code,{exports,require:id=> id==='react'?{useState:()=>[failure,v=>failure=v]}:id==='react/jsx-runtime'?{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})}:id==='lucide-react'?{Leaf:'leaf'}:{useLanguage:()=>({language:'en'})}});
 return exports.default;
}
test('broken photo becomes explicit accessible placeholder, no retry loop',()=>{
 const Photo=harness();let result=Photo({src:'bad.jpg',name:'Monstera'});assert.equal(result.type,'img');result.props.onError();
 result=Photo({src:'bad.jpg',name:'Monstera'});assert.equal(result.type,'div');assert.equal(result.props['aria-label'],'Monstera: photo unavailable');assert.equal(result.props.onError,undefined);
 result=Photo({src:'new.jpg',name:'Monstera'});assert.equal(result.type,'img');assert.equal(result.props.src,'new.jpg');
});
test('missing photo has placeholder, valid featured photo loads eagerly',()=>{const Photo=harness();assert.equal(Photo({name:'Plant'}).type,'div');assert.equal(Photo({src:'valid.jpg',name:'Plant',eager:true}).props.loading,'eager');});
