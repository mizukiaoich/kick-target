import * as THREE from 'three';
import { turfTexture, crowdTexture, boardTexture, canvasTexture } from './textures.js';

export function createStadium() {
  const g = new THREE.Group();
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(80, 44), new THREE.MeshLambertMaterial({ map: turfTexture() }));
  turf.rotation.x = -Math.PI / 2; turf.position.z = 9; turf.receiveShadow = true; g.add(turf);

  const lineMat = new THREE.MeshBasicMaterial({ color: '#f6fff2', transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const line = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); g.add(m); };
  line(60, 0.13, 0, 0); line(10.4, 0.13, 0, 5.2); line(0.13, 5.2, -5.2, 2.6); line(0.13, 5.2, 5.2, 2.6);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), lineMat); spot.rotation.x = -Math.PI / 2; spot.position.set(0, 0.013, 11); g.add(spot);

  const boards = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.15), new THREE.MeshLambertMaterial({ map: boardTexture(), emissive: '#333333' }));
  boards.material.map.wrapS = THREE.RepeatWrapping; boards.material.map.repeat.x = 1.5; boards.material.map.offset.x = 0.19;
  boards.position.set(0, 0.58, -6.4); g.add(boards);

  const crowd = crowdTexture(); crowd.wrapS = THREE.RepeatWrapping; crowd.repeat.x = 3;
  const stand = new THREE.Mesh(new THREE.PlaneGeometry(64, 6.2), new THREE.MeshLambertMaterial({ map: crowd, color: '#8fa9b5', emissive: '#122028' }));
  stand.position.set(0, 3.1, -10.5); stand.rotation.x = -0.5; g.add(stand);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(64, 0.35, 3.4), new THREE.MeshLambertMaterial({ color: '#f4f8f4' }));
  roof.position.set(0, 7.5, -12.2); g.add(roof);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(64, 0.22, 0.1), new THREE.MeshLambertMaterial({ color: '#ff7a1a' }));
  trim.position.set(0, 7.5, -10.45); g.add(trim);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(170, 60), new THREE.MeshBasicMaterial({
    fog: false, map: canvasTexture(1024, 512, (ctx, w, h) => {
      const s = ctx.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#1f8fdc'); s.addColorStop(0.55, '#7dcff5'); s.addColorStop(1, '#dff5fb');
      ctx.fillStyle = s; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (const [x, y, k] of [[380, 215, 1], [610, 175, 1.3], [500, 262, 0.7], [150, 230, 1.4], [860, 240, 1.2]])
        for (const [a, b, r] of [[0, 0, 24], [25, -9, 20], [-25, 4, 17], [47, 4, 14]]) { ctx.beginPath(); ctx.ellipse(x + a * k, y + b * k, r * k, r * k * 0.62, 0, 0, 7); ctx.fill(); }
    }),
  }));
  sky.position.set(0, 14, -50); g.add(sky);
  // 月面の回だけ景色を変える
  const grass = turf.material.map; let dust;
  g.userData.setMoon = (on) => {
    if (on && !dust) dust = canvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#a9adb8'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) { ctx.fillStyle = Math.random() < 0.5 ? 'rgba(60,64,80,.12)' : 'rgba(255,255,255,.12)'; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      for (let i = 0; i < 26; i++) { const x = 40 + Math.random() * (w - 80), y = 40 + Math.random() * (h - 80), r = 6 + Math.random() * 28; ctx.fillStyle = 'rgba(70,74,92,.35)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(205,208,218,.5)'; ctx.beginPath(); ctx.arc(x + r * 0.16, y + r * 0.2, r * 0.82, 0, 7); ctx.fill(); }
    }, { repeat: [7, 4] });
    turf.material.map = on ? dust : grass; turf.material.needsUpdate = true;
    sky.material.color.set(on ? '#141a3c' : '#ffffff'); stand.visible = roof.visible = trim.visible = !on;
  };
  return g;
}
