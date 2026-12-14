// The preview is real HTML. No JS, missing WebGL, or an interrupted load
// leaves the seven shots and direct links available before the 3D payload.
(() => {
 const cover=document.getElementById('start');
 const status=document.getElementById('bootStatus');
 const canvas=document.getElementById('view');
 function show(text) {
  status.textContent=text;
  cover.hidden=false;
 }
 window.addEventListener('error',e=>{
  if(!cover.hidden && e instanceof ErrorEvent)show('3Dの起動に失敗しました。静止画と映像を利用できます。');
 });
 canvas.addEventListener('webglcontextlost',()=>{
  show('3Dの描画が中断されました。再開するにはページを開き直してください。');
 });
 try{
  // Match Three's context attributes; the renderer reuses this same context.
  window.bayGL=!!canvas.getContext('webgl2',{powerPreference:'high-performance',antialias:false});
 }catch{window.bayGL=false}
 if(!window.bayGL){
  show('この画面では WebGL 2 が使えません。3D版は対応ブラウザで開いてください。');
  return;
 }
 status.textContent='格納庫を描画中…';
})();
