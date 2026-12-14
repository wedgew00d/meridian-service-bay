"""Optional regeneration of the indirect-light volume and HDR probes. Run in project root."""
from pathlib import Path
import subprocess,tempfile,os,shutil
P=Path
script='import * as T from "three";\n'+'\n'.join(P('src/'+name+'.js').read_text() for name in ('geometry','bay','works'))+"""
const scene=new T.Scene(), surface=new T.MeshBasicMaterial();
for(let i=0;i<512*512;i++)rand();
// Bake the shared, parked-bridge basis to keep both lighting comparisons
// reproducible. Live shadow and reflection passes follow the moved assembly.
const bay=construct();staticWorks(scene);
scene.updateMatrixWorld(true);
const out=[];
scene.traverse(m=>{
 if(!m.isMesh||!['bay walls','gantry','bay','works:trusses','roof','skyPanels','deck','markers','pedestal','works:pipe','works:access','works:bridge'].includes(m.name))return;
 const {attributes:a,index}=m.geometry;
 const p=V();
 for(let j=0;j<index.count;j+=3){
  let i=index.getX(j);
  for(let k=0;k<3;k++){
    p.fromBufferAttribute(a.position,index.getX(j+k)).applyMatrix4(m.matrixWorld);
    out.push(p.x,p.y,p.z);
  }
  out.push(a.tint.getX(i),a.tint.getY(i),a.tint.getZ(i),a.kind.getX(i));
 }
});
process.stdout.write(Buffer.from(new Float32Array(out).buffer));
"""
cmd="bin/esbuild" if P("bin/esbuild").exists() else ("node_modules/.bin/esbuild.cmd" if os.name=="nt" else "node_modules/.bin/esbuild")
js=subprocess.check_output([cmd,'--platform=node','--bundle','--target=node18','--minify'],input=script.encode())
P('lighting').mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as folder:
 src=P(folder)/'bay.cjs';src.write_bytes(js)
 geom=P(folder)/'bay.raw'
 with geom.open('wb') as f:subprocess.run(['node',src],check=True,stdout=f)
 exe=P(folder)/('ray.exe' if os.name=='nt' else 'ray')
 args=[os.environ.get('CXX','g++'),'-std=c++17','-O3','-ffp-contract=off','tools/bounce.cpp','-o',str(exe)]
 if os.name=='posix' and os.uname().sysname=='Linux':args+=['-fopenmp']
 subprocess.run(args,check=True)
 subprocess.run([str(exe),str(geom)],check=True,env=dict(os.environ,OMP_NUM_THREADS=os.getenv("OMP_NUM_THREADS","5")))
