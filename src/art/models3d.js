/* ===== 3D 模型：用 GLB 取代某些敵人的點陣精靈 =====
   模型由 AI 3D 生成（Higgsfield / Tripo），貼圖已壓成 1024px WebP，存成 env/m3d_<kind>.json（glTF，幾何資料內嵌）＋ env/m3d_<kind>_N.webp 貼圖——
   因為發佈平台不收 .glb 檔。
   做法：精靈照常建立（戰鬥規則、特寫、死亡動畫都不用改），只是把平面圖藏起來，
   在同一個 holder 裡放模型。holder 的位移、縮放、隱藏都會一起帶動模型。
   模型還沒載好、或載入失敗時，就照舊顯示點陣精靈。 */
const MODEL3D={
  coil:{file:'env/m3d_coil.json',h:3.9,spin:.12,glow:true},   // 雷暴線圈（頭目）
};
const M3D={};   // kind -> 已載入的 THREE.Group（原型，用時 clone）
function m3dMat(m){
  /* 遊戲用線性色彩、沒有環境貼圖：金屬度高的 PBR 材質會整片發黑，改成 Phong 才跟場景其他物件同一套光 */
  const map=m.map||null;if(map){map.encoding=THREE.LinearEncoding;map.anisotropy=4;}
  const p=new THREE.MeshPhongMaterial({map,normalMap:m.normalMap||null,shininess:38,specular:0x3a3428,emissive:0x16161c});
  if(p.normalMap)p.normalMap.encoding=THREE.LinearEncoding;return p;}
function m3dLoad(kind){
  const D=MODEL3D[kind];if(!D||M3D[kind]||typeof THREE.GLTFLoader!=='function')return;
  M3D[kind]='loading';
  new THREE.GLTFLoader().load(D.file,g=>{
    const root=g.scene;root.traverse(o=>{if(o.isMesh){o.material=m3dMat(o.material);o.castShadow=true;o.receiveShadow=true;}});
    const b=new THREE.Box3().setFromObject(root),sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
    const k=D.h/sz.y;root.scale.setScalar(k);root.position.set(-c.x*k,-b.min.y*k,-c.z*k);
    const wrap=new THREE.Group();wrap.add(root);M3D[kind]=wrap;
    E.sprites.forEach(s=>{if(s.kind===kind)m3dApply(s);});
  },undefined,err=>{M3D[kind]=null;console.warn('3D 模型載入失敗，改用點陣精靈：',D.file,err&&err.message);});
}
function m3dApply(s){
  const D=MODEL3D[s.kind],P=M3D[s.kind];if(!D||!P||P==='loading'||s.model3d)return;
  const m=P.clone(true);m.traverse(o=>{if(o.isMesh)o.material=o.material.clone();});
  m.rotation.y=Math.PI*.15;s.holder.add(m);s.model3d=m;
  s.plane.visible=false;   // 平面圖藏起來（特寫畫面另外用自己的立繪，不受影響）
  const mats=[];m.traverse(o=>{if(o.isMesh)mats.push(o.material);});
  E.fxs.push((dt,t)=>{
    if(!s.holder.parent)return false;   // 戰鬥結束、場景清掉了就停
    m.position.y=s.mesh.position.y;     // 跟著受擊時的小跳
    m.rotation.y+=dt*(D.spin||0);
    if(D.glow){const e=typeof B!=='undefined'&&B&&B.enemies?B.enemies.find(x=>x.spr===s):null;
      const charging=e&&e.charge,grounded=e&&e.grounded;
      const v=grounded?.05:charging?.35+.3*Math.abs(Math.sin(t*9)):.12+.06*Math.sin(t*2.2);
      mats.forEach(q=>q.emissive.setRGB(v*.55,v*.75,v));}
  });
}
{const o=makeSprite;makeSprite=function(frames,hgt,opts={}){const s=o(frames,hgt,opts);if(s.kind&&MODEL3D[s.kind]){if(M3D[s.kind])m3dApply(s);else m3dLoad(s.kind);}return s;};}
/* 點陣精靈的重新上色（chApply）會在圖載好後把平面設回可見，模型在的話要再藏一次 */
{const o=chApply;chApply=function(s){o(s);if(s&&s.model3d)s.plane.visible=false;};}
/* 進入第三章地圖時就先背景下載，打頭目時不用等 */
HOOK.before('enterMap',id=>{const m=MAPS[id];if(m&&m.ch===3)Object.keys(MODEL3D).forEach(m3dLoad);});
