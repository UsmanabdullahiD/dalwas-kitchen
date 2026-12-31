// The beige section above the menu melts: it runs down as one smooth, creamy sauce. Without WebGL the line stays plain.
(() => {
  const menu = document.getElementById('menu'), bowl = document.getElementById('bowl');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wide = matchMedia('(min-width:700px)');
  const cv = document.createElement('canvas'); cv.className = 'sauce'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const rand = (a, b) => a + Math.random() * (b - a), clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  // one strand per stretch of the line: how thick, how far it hangs
  const plan = [[1.5, .72], [.62, .5], [.8, .9], [1.05, .42], [1.75, 1], [.6, .3], [.62, .55], [1.2, .6], [.7, .82], [1.6, .5], [.95, .7], [.55, .36], [1.3, .92]], N = 40;

  // Every strand and drop adds to a soft field, so they melt together and pinch off. Each piece returns its strength and its slope.
  const vs = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}';
  const fs = `#version 300 es
precision highp float;
uniform vec2 size;uniform float px,gap,lip;uniform vec4 drip[${N}];uniform vec4 drop[${N}];
out vec4 o;
vec3 edgeOf(float v,vec2 dv){float s=1./(1.+exp(clamp(v,-30.,30.)));return vec3(s,-s*(1.-s)*dv);}
vec3 blob(vec2 q,vec2 k){float g=exp(-.7*dot(q,q));return vec3(g,-1.4*g*q*k);}
vec3 both(vec3 a,vec3 b){return vec3(a.x*b.x,a.x*b.yz+b.x*a.yz);}
vec3 field(vec2 p){ // first the layer itself, a little thicker here and there
  float e=lip+lip*.2*sin(p.x*.021)+lip*.16*sin(p.x*.047+1.3),s=lip*(.0042*cos(p.x*.021)+.0075*cos(p.x*.047+1.3));
  vec3 f=1.2*edgeOf((p.y-e)/3.2,vec2(-s,1.)/3.2);
  int at=int(floor(p.x/gap));
  for(int i=max(at-1,0);i<=min(at+1,${N-1});i++){
    vec4 d=drip[i],b=drop[i];if(abs(p.x-d.x)>(p.y<lip*2.2?8.:4.)*d.w+6.)continue; // nothing of this strand here
    float down=clamp(p.y/max(d.y,1.),0.,1.),mid=d.x+d.z*.3*sin(p.y*.045+float(i)*2.4)*down; // it wanders a little and thins on the way down
    float r=d.z*(1.18-.42*down+1.5*exp(-max(p.y-lip,0.)/(d.z*2.2)));
    f+=both(blob(vec2((p.x-mid)/r,0.),vec2(1./r,0.)),edgeOf((p.y-d.y)/2.2,vec2(0.,1./2.2)));
    vec2 tip=vec2(d.x+d.z*.3*sin(d.y*.045+float(i)*2.4),d.y),c=vec2(1.,.7)/d.w;f+=blob((p-tip)*c,c)*step(lip*.8,d.y);
    if(b.z>.3){c=vec2(1.,1./b.w)/b.z;vec2 q=(p-b.xy)*c;float t=1.+.55*max(-q.y,0.);c.x*=t;q.x*=t;f+=blob(q,c);}
  }
  return f;
}
vec4 coat(vec3 f,vec3 deep,vec3 base,vec3 lit,float shine){
  float w=max(length(f.yz)/px*.8,.003),a=smoothstep(-w,w,f.x-.5),e=exp(-2.1*max(f.x-.5,.002)),h=sqrt(1.-e);
  vec3 n=normalize(vec3(-f.yz*1.05*e/h*6.,1.)),l=normalize(vec3(-.42,-.5,.86));
  float d=dot(n,l),r=clamp(dot(n,normalize(l+vec3(0,0,1))),0.,1.);
  vec3 c=mix(deep,base,smoothstep(-.25,.8,d));c=mix(c,lit,smoothstep(.8,1.,d)*.55);
  c+=vec3(1.,.98,.95)*(pow(r,60.)*.55+pow(r,12.)*.07)*shine;
  return vec4(clamp(c,0.,1.)*a,a);
}
// a soft shadow on the side away from the light, instead of an outline
float shade(vec3 f){return smoothstep(.04,.5,f.x)*clamp(.35-dot(f.yz/(length(f.yz)+.004),vec2(.5,.68)),0.,1.);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px;vec3 f=field(p);
  if(f.x<.05){o=vec4(0);return;}
  vec4 a=coat(f,vec3(.80,.67,.49),vec3(.925,.838,.695),vec3(.985,.93,.83),.6);
  float below=smoothstep(1.,lip*1.1,p.y),s=.2*shade(f)*below;
  a.rgb=mix(vec3(.9137,.8275,.6824)*a.a,a.rgb,below); // starts as the very colour of the section above, so there is no line
  o=a+vec4(vec3(.30,.15,.08)*s,s)*(1.-a.a);
}`;
  const shader = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
  const u = {}; ['size', 'px', 'gap', 'lip', 'drip', 'drop'].forEach(n => { u[n] = gl.getUniformLocation(pr, n); });

  let W = 0, H = 0, gap = 80, px = 1, quality = 1;
  const D = new Float32Array(N * 4), B = new Float32Array(N * 4), drips = Array.from({ length: N }, (_, i) => { const [w, far] = plan[i % plan.length]; return { w, far, at: rand(.24, .76), len: 0, y: 0, vy: 0, r: 0, back: 0, pace: rand(.75, 1.25), start: rand(0, .8) }; });
  const hang = () => wide.matches ? 122 : 94, thick = () => wide.matches ? 6.2 : 5.1;
  function size() {
    W = menu.clientWidth; gap = Math.max(wide.matches ? 62 : 44, W / N); H = Math.round(hang() + 90);
    drips.forEach((d, i) => { d.x = (i + d.at) * gap; }); cv.style.height = H + 'px'; scale();
  }
  function scale() { px = Math.min(devicePixelRatio || 1, wide.matches ? 2 : 2.5) * quality; cv.width = Math.round(W * px); cv.height = Math.round(H * px); gl.viewport(0, 0, cv.width, cv.height); }

  let born = 0, kick = 0, finger = null;
  function step(d, dt) { // thick sauce: creeps, stretches, pinches off, springs back
    const most = d.far * hang(), near = finger ? Math.max(0, 1 - Math.abs(finger.x - d.x) / 60) : 0, full = d.len / most;
    if (d.back > 0) { d.back -= dt; d.len += (most * .52 - d.len) * Math.min(1, dt * 4); }
    else d.len += (4 + 9 * full * full) * d.pace * (1 + kick * 6 + near * 6) * dt;
    if (d.len >= most && !d.r) { d.y = d.len; d.vy = 20; d.r = d.w * thick() * 1.05; d.back = 1; d.pace = rand(.75, 1.25); }
    if (d.r) { d.vy += 620 * dt; d.y += d.vy * dt; if (d.y > hang() + 90) d.r = 0; }
  }
  function draw() {
    drips.forEach((d, i) => {
      const w = d.w * thick(), full = clamp(d.len / (d.far * hang()), 0, 1);
      D.set([d.x, d.len, w * (1 - .2 * full), w * (.92 + .26 * full) * (d.back > 0 ? .9 : 1) * clamp(d.len / 8, 0, 1) + .01], i * 4);
      B.set([d.x + w * .24 * Math.sin(d.far * hang() * .045 + i * 2.4), d.y, d.r * clamp((H - 8 - d.y) / 50, 0, 1), 1 + Math.min(.6, d.vy / 700)], i * 4);
    });
    gl.uniform2f(u.size, W, H); gl.uniform1f(u.px, px); gl.uniform1f(u.gap, gap); gl.uniform1f(u.lip, wide.matches ? 27 : 22);
    gl.uniform4fv(u.drip, D); gl.uniform4fv(u.drop, B); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let seen = false, going = 0, last = 0, slow = 0, frames = 0, half = false, odd = 0;
  function frame(now) {
    going = 0; if (!seen || document.hidden || document.querySelector('dialog[open]')) { last = 0; return; }
    const gone = last ? now - last : 16; last = now; const dt = Math.min(.04, gone / 1000), age = (now - born) / 1000;
    kick *= Math.exp(-1.7 * dt);
    drips.forEach(d => { if (age < d.start + 1.6) { const g = clamp((age - d.start) / 1.6, 0, 1); d.len = d.far * hang() * .62 * (1 - Math.pow(1 - g, 3)); } else step(d, dt); }); // the first run is quicker, so you see it start
    if (!half || (odd ^= 1)) draw();
    slow += gone > 24 ? 1 : 0; if (++frames >= 50) { if (slow > 20 && quality > .5) { quality *= .8; scale(); } else if (slow > 20) half = true; slow = frames = 0; } // slower phones get a softer picture, not a slower one
    going = requestAnimationFrame(frame);
  }
  const go = () => { if (!going && seen && !calm && born) going = requestAnimationFrame(frame); };
  cv.addEventListener('webglcontextlost', () => { seen = false; cv.remove(); });
  menu.prepend(cv); size();
  const still = () => { drips.forEach(d => { d.len = d.far * hang() * .7; }); draw(); };
  addEventListener('resize', () => { size(); if (calm) still(); });
  if (calm) { still(); return; }
  new IntersectionObserver(l => { seen = l[0].isIntersecting; go(); }).observe(cv);
  document.addEventListener('visibilitychange', go); document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', go));
  setTimeout(() => { born = performance.now(); go(); }, document.documentElement.classList.contains('seen') ? 900 : 2300);

  addEventListener('pointermove', e => { if (!seen) return; const b = cv.getBoundingClientRect(), y = e.clientY - b.top; finger = y > -20 && y < H ? { x: e.clientX - b.left } : null; }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { if (e.pointerType !== 'mouse') finger = null; }));
  bowl.addEventListener('click', () => { kick = 1.4; });
})();
