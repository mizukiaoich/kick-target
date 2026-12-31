import * as THREE from 'three';
// ナイター(暗闇とライト)と霧。画面全体に重ねる見た目だけの仕掛けで、当たり判定には関わらない。
export class Veil {
  constructor() {
    this.u = { night: { value: 1 }, light: { value: new THREE.Vector3() }, ball: { value: new THREE.Vector3() }, rect: { value: new THREE.Vector4() }, amount: { value: 0 }, t: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: this.u,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp float; uniform float night,amount,t; uniform vec3 light,ball; uniform vec4 rect;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 p=gl_FragCoord.xy;
          if(night>.5){ float a=smoothstep(.72,1.,length(p-light.xy)/light.z)*smoothstep(.55,1.,length(p-ball.xy)/ball.z); gl_FragColor=vec4(.015,.03,.09,a*.965); }
          else { vec2 q=(p-rect.xy)/rect.zw, e=smoothstep(vec2(1.25),vec2(.85),abs(q)); float w=rect.z; float c=n(p/w*3.+vec2(t*.35,0.))*.6+n(p/w*7.-vec2(t*.5,t*.1))*.4;
            gl_FragColor=vec4(vec3(.93,.96,.98),e.x*e.y*clamp(amount*1.7-.35+c*.5*amount,0.,1.)*.99); } }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 999; this.mesh.visible = false; this.stage = null;
  }
  set(stage) { this.stage = stage; this.mesh.visible = !!(stage?.light || stage?.fog); this.u.night.value = stage?.light ? 1 : 0; }
  update(sec, cam, ball, size, ratio, on) {
    const s = this.stage; if (!this.mesh.visible) return;
    const px = (x, y, z) => { const p = cam.project(x, y, z); return [p.x * ratio, (size.h - p.y) * ratio]; }, m = cam.view.pxPerMeter * ratio;
    this.u.t.value = sec;
    if (s.light) { // ライトはゴールの中を8の字に動く
      const a = sec * s.light.speed * Math.PI * 2, [x, y] = px(Math.sin(a) * 1.9, 2 + Math.sin(a * 2) * 1.15, 0);
      this.u.light.value.set(x, y, (on ? s.light.radius : 9) * m); const b = px(ball.x, ball.y, ball.z), e = px(ball.x + 1, ball.y, ball.z); this.u.ball.value.set(b[0], b[1], (e[0] - b[0]) * 0.75);
    } else {
      const [x, y] = px(0, 2, 0); this.u.rect.value.set(x, y, 3.7 * m, 2.7 * m);
      const k = (sec % s.fog.period) / s.fog.period, g = s.fog.gap, edge = 0.1; // 周期のうち gap の間だけ晴れる
      this.u.amount.value = !on ? 0 : k < g ? Math.max(0, 1 - k / edge) : Math.min(1, (k - g) / edge);
    }
  }
}
