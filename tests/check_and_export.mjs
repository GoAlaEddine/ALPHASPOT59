// Node 18+. Extracts the actual unchanged V04 geometry and solver, not a reimplementation.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=fs.readFileSync(path.join(root,'lab/ALPHA2059_mechanical_lab_V04.html'),'utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const cut=(a,b)=>{const i=script.indexOf(a),j=script.indexOf(b,i);if(i<0||j<0)throw Error('V04 source changed: '+a);return script.slice(i,j)};
const src=cut('const $=','const state=')+ '\nconst state={phase:0,mod:"stock",side:-1,amount:0,inspectMode:"assembly",explode:0};\n'+cut('const identity=','function visible(')+ '\nreturn {geom,meta,solve,sweep,model,xf,apply,state,constants:{F,B,Z,H,L,R,Y,RY,PR,GR,SR}};';
const lab=new Function(src)();
let worst=0, samples=0;
for(let i=0;i<=720;i++) for(const s of [-1,1])for(const m of [false,true]){
 const t=i/2,bias=m?.25*Math.sin((t+(s===1?180:0))*Math.PI/180):0;
 const v=lab.solve(s,t,bias);if(!Object.values(v).flat().every(Number.isFinite))throw Error('Nonfinite solution');
 worst=Math.max(worst,v.rodError,v.rockerError);samples++;
}
if(worst>1e-8||lab.sweep.min<=0||lab.sweep.minMod<=0)throw Error('Analytic closure/clearance regression');
const report={source:'unchanged V04 HTML',samples,worstClosureMm:worst,reportedSweep:lab.sweep,constantsMm:lab.constants,scope:'Analytic closure and selected gaps only; not collision, dynamics, or measured factory accuracy.'};
fs.writeFileSync(path.join(root,'tests/analytic_results.json'),JSON.stringify(report,null,2)+'\n');
const out=path.join(root,'cad_reference');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'v04_parameters_and_parts.json'),JSON.stringify({constantsMm:lab.constants,parts:lab.meta,axes:'X longitudinal (+front), Y transverse, Z up; units mm; side -1 right, +1 left',status:'all geometry estimated'},null,2)+'\n');
const model=lab.model('stock');let obj=['# V04 REFERENCE ONLY - mm - phase 0 - raw triangle surfaces, not manufacturing CAD','mtllib v04_reference.mtl'];let mats=new Map(),index=1;let count=0;
for(const [id,m] of Object.entries(lab.meta)){
 if(['mod','floor'].includes(m.kind))continue;
 obj.push('o '+id);const xf=lab.xf(id,model,'stock');let prev='';
 for(const t of lab.geom.filter(t=>t.g===id)){
  const mat='c'+t.c.map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('');mats.set(mat,t.c);
  if(mat!==prev){obj.push('usemtl '+mat);prev=mat;}
  for(const v of t.p)obj.push('v '+lab.apply(v,xf).map(x=>x.toFixed(6)).join(' '));
  obj.push(`f ${index} ${index+1} ${index+2}`);index+=3;count++;
 }
}
fs.writeFileSync(path.join(out,'v04_stock_phase0_REFERENCE_ONLY.obj'),obj.join('\n')+'\n');
fs.writeFileSync(path.join(out,'v04_reference.mtl'),[...mats].map(([n,c])=>`newmtl ${n}\nKd ${c.join(' ')}\n`).join('\n'));
console.log(JSON.stringify({...report,exportedTriangles:count},null,2));
