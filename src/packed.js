// The baked lighting and simulated volume are byte-exact in both builds.
function unpackBake(data,n){
 const packed=atob(data);
 const bytes=new Uint8Array(packed.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=packed.charCodeAt(i);
 const raw=unzlibSync(bytes);
 if(n!=null&&raw.length!==n)throw Error('Bad bake length');
 return raw;
}
