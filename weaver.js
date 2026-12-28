// النسّاج: يرسم خريطة العُقد صوفاً، وتحت خط النسج خيوط السدى العارية. WebGL2 خام بلا مكتبات.
// الإحداثيات ببكسل CSS، ونقطة الأصل أعلى يسار الصفحة كلها.
import { DYES } from './loom.js';

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes, uPtr; uniform float uDpr, uTime, uScroll, uK, uW, uEnd, uCut, uLean, uPress; uniform vec3 uWin;
uniform sampler2D uMap, uNap, uStr;
float hash(vec2 p){ p=fract(p*vec2(127.31,311.7)); p+=dot(p,p+34.19); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// خط النسج غير مستقيم: يسبق في مواضع ويتأخر في أخرى، كما تنسج اليد.
float fell(float col,float row){ float w=uW; if(row>=uWin.x&&row<uWin.y) w=min(w,uWin.z); return w+6.*(noise(vec2(col*.055,2.))-.5); }
float tight(vec2 cell){ return clamp((fell(cell.x,cell.y)-cell.y-2.6*hash(cell+.5))/1.7,0.,1.); }
vec2 page(){ return vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr+vec2(0.,uScroll); }
vec2 nap(vec2 p){ vec2 n=(texture(uNap,p/uK/vec2(textureSize(uNap,0))).rg*255.-128.)/127.; return n+vec2(0.,uLean); }
// العقدة: فتلتان مائلتان، تلتقيان في الوسط.
float strand(vec2 f){ return 1.-f.y*f.y*1.5-smoothstep(.3,.5,abs(f.x))*.24-smoothstep(.13,0.,abs(f.x))*.1; }
float wool(vec2 p,vec2 n,vec2 cell){ // ضوء وألياف
  float light=dot(n,vec2(-.45,-.8))*.2;
  float fibre=(noise(vec2(p.x*1.1+p.y*.5,p.y*.5))-.5)*.15;
  vec2 d=(p-vec2(uPtr.x,uPtr.y+uScroll))/300.; float lamp=exp(-dot(d,d))*.09;
  return light+fibre+lamp+(hash(cell)-.5)*.08; }
`;

const QUAD = `#version 300 es
layout(location=0) in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;

const RUG = COMMON + `
uniform vec3 uDye[6]; out vec4 o;
vec3 dyeAt(ivec2 c){ return uDye[int(texelFetch(uMap,clamp(c,ivec2(0),textureSize(uMap,0)-1),0).r*255.+.5)]; }

vec3 warp(vec2 p,float top){ // خيوط السدى فوق ظلمة النول
  float below=(p.y-top)/uK, col=floor(p.x/uK);
  vec3 c=vec3(.066,.043,.032)*(1.+.5*exp(-below*.02));
  c*=1.-.55*exp(-max(below,0.)*.22);
  float bottom=uScroll+uRes.y+160., end=uEnd*uK, past=p.y-end;
  if(uCut>0.&&past>0.){ // انتهت الزربية: تُقصّ الخيوط وتُعقد أهداباً
    float g=floor(col/8.), mid=(g*8.+4.)*uK, len=mix(uRes.y*1.2,uK*(11.+4.*hash(vec2(g,3.))),uCut);
    float q=clamp(past/uK,0.,20.), pinch=mix(1.,q<3.?mix(1.,.16,q/3.):mix(.16,.62,smoothstep(3.,12.,q)),uCut);
    float sway=sin(uTime*1.1+g*.7)*q*q*.012*uK*uCut;
    for(float i=0.;i<8.;i++){ float a=texelFetch(uStr,ivec2(clamp(int(g*8.+i),0,textureSize(uStr,0).x-1),0),0).r;
      float x=mid+(i-3.5)*uK*pinch+sway+a*q*.06, r=uK*.19, d=abs(p.x-x);
      if(d<r&&past<len*(.82+.18*hash(vec2(i,g)))) c=vec3(.86,.81,.73)*(.45+.55*sqrt(1.-d*d/(r*r)))*(.86+.14*sin((p.y+d*2.)*4./uK)); }
    float k=length((p-vec2(mid+sway*.1,end+uK*3.1))/vec2(uK*1.15,uK*.95)); if(k<1.) c=mix(c,vec3(.80,.75,.67)*(1.05-.5*k),uCut);
    return c; }
  for(float i=-3.;i<=3.;i++){ float n=col+i; vec4 s=texelFetch(uStr,ivec2(clamp(int(n),0,textureSize(uStr,0).x-1),0),0);
    float y0=clamp(s.g,top+uK*4.,bottom-uK*4.), env=p.y<y0?(p.y-top)/(y0-top):(bottom-p.y)/(bottom-y0);
    float x=(n+.5)*uK+s.r*clamp(env,0.,1.), d=abs(p.x-x), r=uK*.17, back=mod(n,2.);
    c*=1.-.3*smoothstep(r*3.,r,abs(p.x-x-uK*.22))*(1.-.5*back);
    if(d<r) c=vec3(.88,.83,.75)*(.34+.62*sqrt(1.-d*d/(r*r)))*(.84+.16*sin((p.y+(p.x-x)*2.)*3.4/uK))*(1.-.3*back); }
  // خيوط الصوف الملوّنة التي لم تُشدّ بعد
  for(float i=-1.;i<=1.;i++){ float n=col+i, h=hash(vec2(n,9.)), len=uK*(2.+9.*h*h), y=p.y-top;
    if(n<0.||y<-uK||y>len) continue;
    float x=(n+.5)*uK+sin(y*.55/uK+h*6.3+uTime*.6)*uK*.34*smoothstep(0.,uK*3.,y), d=abs(p.x-x), r=uK*.26*(1.-.5*max(0.,y)/len);
    if(d<r) c=dyeAt(ivec2(int(n),int(top/uK)+1))*(.5+.55*sqrt(1.-d*d/(r*r))); }
  return c; }

void main(){
  vec2 p=page(), n=nap(p), h=p-vec2(uPtr.x,uPtr.y+uScroll); float r2=dot(h,h)/(uK*uK*70.), hand=uPress*exp(-r2);
  vec2 q=p+n*uK*.3*vec2(1.,.7)-h*hand*.32; // اليد تضغط الصوف فتتباعد العُقد تحتها
  float cx=floor(q.x/uK), fx=q.x/uK-cx-.5, yy=q.y/uK+abs(fx)*.8-.2, row=floor(yy); vec2 cell=vec2(cx,row), f=vec2(fx,yy-row-.5);
  float t=row>=uEnd?0.:tight(cell);
  float size=t*.78, inside=t>=1.?1.:smoothstep(size,size-.12,max(abs(f.x),abs(f.y)*.9)*step(.001,t)+step(t,.001));
  vec3 c=vec3(0);
  if(inside<1.) c=warp(p,min(fell(cx,row),uEnd)*uK);
  if(t>0.){
    vec2 m=texelFetch(uMap,ivec2(clamp(cell,vec2(0),vec2(textureSize(uMap,0)-1))),0).rg; int i=int(m.r*255.+.5); float calm=1.-.62*m.g;
    float bath=(noise(vec2(row*.09,float(i)*7.))-.5)*.16; // صبغة كل دفعة صوف تختلف قليلاً
    vec3 w=uDye[i]*(1.+bath*calm+(strand(f)-.815)*calm+wool(p,n,cell)*mix(.7,1.,calm));
    w*=1.+hand*(.16-.3*r2);
    c=mix(mix(c,uDye[i]*.34,step(.02,t)),w*(.72+.28*t),inside); }
  o=vec4(c,1.);
}`;

const PIC_V = `#version 300 es
layout(location=0) in vec2 a; uniform vec4 uBox; uniform vec2 uRes; uniform float uScroll;
void main(){ vec2 p=uBox.xy+(a*.5+.5)*uBox.zw; p.y-=uScroll; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;

// الصورة تُنسج عُقداً أولاً، ثم تصفو عقدة عقدة كلما ارتفعت عن خط النسج.
const PIC = COMMON + `
uniform sampler2D uImg; uniform vec4 uBox; uniform float uClear; out vec4 o;
void main(){
  vec2 p=page(), n=nap(p); float cx=floor(p.x/uK), fx=p.x/uK-cx-.5, yy=p.y/uK+abs(fx)*.8-.2, row=floor(yy); vec2 cell=vec2(cx,row), f=vec2(fx,yy-row-.5);
  float t=tight(cell); if(t<.5) discard;
  vec2 uv=(p-uBox.xy)/uBox.zw, ku=clamp(((cell+.5)*uK-uBox.xy)/uBox.zw,0.,1.);
  float lod=log2(max(1.,float(textureSize(uImg,0).x)/uBox.z*uK));
  vec3 knot=textureLod(uImg,ku,lod).rgb*(1.+(strand(f)-.815)+wool(p,n,cell));
  float up=(fell(cx,row)*uK-p.y)/uRes.y, clear=max(uClear,smoothstep(0.,1.,(up-.13-.12*hash(cell+3.))/.07));
  o=vec4(mix(knot,texture(uImg,uv).rgb,clear),1.);
}`;

export function createWeaver(canvas, { onLost } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('weaver:', gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(''), gl.getProgramInfoLog(p));
      return null;
    }
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const rug = program(QUAD, RUG), pic = program(PIC_V, PIC);
  if (!rug || !pic) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const texture = (min, mag = min) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const map = texture(gl.NEAREST), napT = texture(gl.LINEAR), strT = texture(gl.NEAREST), images = new Map();
  const dyes = new Float32Array(DYES.flat().map((v) => v / 255));
  let w = 0, h = 0, dpr = 1, quality = 1, cols = 1, rows = 1, k = 7, nap = null, dirty = null, seen = 0, slow = 0;

  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 1.75) * quality;
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
  }

  /** خريطة جديدة. تبقى آثار اليد على الصوف إن لم يتغيّر العرض. */
  function setMap(data, c, r, knot) {
    const keep = nap && c === cols ? nap : null;
    cols = c; rows = r; k = knot;
    nap = new Uint8Array(c * r * 2).fill(128); if (keep) nap.set(keep.subarray(0, nap.length));
    gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, c, r, 0, gl.RG, gl.UNSIGNED_BYTE, data);
    gl.bindTexture(gl.TEXTURE_2D, napT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, c, r, 0, gl.RG, gl.UNSIGNED_BYTE, nap);
    dirty = null;
  }

  /** تمرير اليد من نقطة إلى أخرى: تميل الوبرة في اتجاه الحركة وتبقى مائلة. بلا اتجاه تميل إلى الخارج. */
  function brush(x0, y0, x1, y1, radius = 7) {
    if (!nap) return;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), force = len ? Math.min(1, len / (k * 2)) : 1;
    const steps = Math.min(24, Math.max(1, Math.ceil(len / (k * 3))));
    for (let s = 1; s <= steps; s++) {
      const cx = (x0 + dx * s / steps) / k, cy = (y0 + dy * s / steps) / k;
      const top = Math.max(0, Math.floor(cy - radius)), bottom = Math.min(rows - 1, Math.ceil(cy + radius));
      for (let y = top; y <= bottom; y++) for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(cols - 1, cx + radius); x++) {
        const rx = x + .5 - cx, ry = y + .5 - cy, d = Math.hypot(rx, ry) / radius;
        if (d >= 1) continue;
        const a = (1 - d * d) * force * .6, i = (y * cols + x) * 2, ux = len ? dx / len : rx / (d * radius + .01), uy = len ? dy / len : ry / (d * radius + .01);
        nap[i] += (128 + ux * 120 - nap[i]) * a; nap[i + 1] += (128 + uy * 120 - nap[i + 1]) * a;
      }
      if (bottom >= top) dirty = dirty ? [Math.min(dirty[0], top), Math.max(dirty[1], bottom)] : [top, bottom];
    }
  }

  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  function common({ p, u }, s) {
    gl.useProgram(p);
    gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uScroll, s.scroll); gl.uniform1f(u.uK, k);
    gl.uniform1f(u.uW, s.w); gl.uniform1f(u.uEnd, s.end); gl.uniform1f(u.uCut, s.cut); gl.uniform1f(u.uLean, s.lean); gl.uniform1f(u.uPress, s.ptr.press); gl.uniform3f(u.uWin, ...s.win); gl.uniform2f(u.uPtr, s.ptr.x, s.ptr.y);
    bind(0, map, u.uMap); bind(1, napT, u.uNap); bind(2, strT, u.uStr);
  }

  function frame(s) {
    if (gl.isContextLost() || !nap) return;
    gl.activeTexture(gl.TEXTURE0);
    if (dirty) {
      gl.bindTexture(gl.TEXTURE_2D, napT);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, dirty[0], cols, dirty[1] - dirty[0] + 1, gl.RG, gl.UNSIGNED_BYTE, nap, dirty[0] * cols * 2);
      dirty = null;
    }
    gl.bindTexture(gl.TEXTURE_2D, strT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, cols, 1, 0, gl.RG, gl.FLOAT, s.strings);
    gl.viewport(0, 0, canvas.width, canvas.height);
    common(rug, s); gl.uniform3fv(rug.u.uDye, dyes); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    common(pic, s);
    for (const p of s.pics) {
      const t = images.get(p.img); if (!t) continue;
      bind(3, t, pic.u.uImg); gl.uniform4f(pic.u.uBox, p.x, p.top, p.w, p.h); gl.uniform1f(pic.u.uClear, p.clear);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // إن بطؤ الجهاز نقلّل دقة الرسم درجة درجة بدل أن تتقطّع الحركة.
    if (s.dt) { seen++; slow += s.dt > 1 / 42 ? 1 : 0; if (seen === 50) { if (slow > 25 && quality > .45) { quality *= .75; resize(); } seen = slow = 0; } }
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost?.(); }, { once: true });
  resize();
  return {
    frame, resize, setMap, brush,
    addImage(img) {
      if (images.has(img)) return;
      const t = texture(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); images.set(img, t);
    },
    clearImages() { images.forEach((t) => gl.deleteTexture(t)); images.clear(); },
    has: (img) => images.has(img),
  };
}
