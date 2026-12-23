// A transparent ink layer for VLE, inspired by React Bits' SplashCursor.
// Velocities are measured in simulation cells/second. Ink has an independent,
// finer grid so fine filaments don't require a high resolution pressure solve.
const settings = {
  radius: 12, force: 1, swirl: 12, trail: .72, momentum: .9, intensity: .42,
  iterations: 11, fadeAfter: 1850,
};

// A short trace in the blue and teal of the optical illustrations.
const palette = [
  [45, 94, 196], [40, 137, 169], [77, 123, 226], [65, 89, 192],
];
function hue(t) {
  const i = Math.floor(t) % palette.length;
  const next = palette[(i+1) % palette.length];
  return palette[i].map((n,k) => (n + (next[k]-n)*(t%1)) / 255);
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  gl_Position = vec4(2.*uv - 1., 0., 1.);
}`;

const common = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 result;
uniform sampler2D field, aux;
uniform vec2 cell;
uniform float dt;

vec2 axisX() { return vec2(cell.x, 0.); }
vec2 axisY() { return vec2(0., cell.y); }
`;

// Distance to the entire swept segment in CSS pixels, independent of device
// pixel ratio. A click uses a separate radial velocity and two-tone crown.
const splat = `
uniform vec2 start, finish, viewport;
uniform float radius, seed;
uniform int eventType;

vec2 offset() {
  vec2 p = uv*viewport - start;
  vec2 d = finish - start;
  float t = clamp(dot(p,d) / max(dot(d,d), .01), 0., 1.);
  return (p - d*t) / radius;
}
float petals(float a) {
  return 1. + .24*sin(7.*a+seed) + .14*sin(11.*a-seed) + .1*cos(4.*a);
}
`;

const passes = {
  transport: splat + `
    uniform float force, damping;
    void main() {
      vec2 v = texture(field,uv).xy;
      v = texture(field,uv - v*cell*dt).xy * damping;
      if (eventType == 1) {
        vec2 p = offset();
        vec2 d = finish - start;
        vec2 push = d / (cell*viewport) / max(dt,.012);
        push *= min(1., 260./max(length(push), .01));
        float w = exp(-.57*dot(p,p));
        v += w*(push*force - .35*v);
      } else if (eventType == 2) {
        vec2 p = offset();
        float a = atan(p.y,p.x+.0001), r = length(p);
        vec2 n = p / max(r, .08);
        float impulse = exp(-.38*r*r)*petals(a);
        v += force*195.*impulse*(n + .27*sin(5.*a+seed)*vec2(-n.y,n.x));
      }
      result = vec4(clamp(v,vec2(-390.),vec2(390.)), 0., 1.);
    }`,

  curl: `
    void main() {
      float dv = texture(field,uv+axisX()).y - texture(field,uv-axisX()).y;
      float du = texture(field,uv+axisY()).x - texture(field,uv-axisY()).x;
      result = vec4(.5*(dv-du),0.,0.,1.);
    }`,

  confine: `
    uniform float swirl;
    void main() {
      vec2 g = vec2(abs(texture(aux,uv+axisX()).x)-abs(texture(aux,uv-axisX()).x),
                    abs(texture(aux,uv+axisY()).x)-abs(texture(aux,uv-axisY()).x));
      vec2 n = g / (length(g)+.001);
      vec2 v = texture(field,uv).xy + dt*swirl*texture(aux,uv).x*vec2(n.y,-n.x);
      result = vec4(v,0.,1.);
    }`,

  divergence: `
    void main() {
      vec2 v = texture(field,uv).xy;
      float l = uv.x < cell.x ? -v.x : texture(field,uv-axisX()).x;
      float r = uv.x > 1.-cell.x ? -v.x : texture(field,uv+axisX()).x;
      float b = uv.y < cell.y ? -v.y : texture(field,uv-axisY()).y;
      float t = uv.y > 1.-cell.y ? -v.y : texture(field,uv+axisY()).y;
      result = vec4(.5*(r-l+t-b),0.,0.,1.);
    }`,

  pressure: `
    void main() {
      float sum = texture(field,uv-axisX()).r + texture(field,uv+axisX()).r
                + texture(field,uv-axisY()).r + texture(field,uv+axisY()).r;
      result = vec4(.25*(sum-texture(aux,uv).r),0.,0.,1.);
    }`,

  project: `
    void main() {
      vec2 grad = vec2(texture(aux,uv+axisX()).r - texture(aux,uv-axisX()).r,
                       texture(aux,uv+axisY()).r - texture(aux,uv-axisY()).r);
      result = vec4(texture(field,uv).xy - .5*grad,0.,1.);
    }`,

  color: splat + `
    uniform vec3 tint, accent;
    uniform float strength, fade;
    void main() {
      vec2 v = texture(aux,uv).xy;
      vec4 ink = texture(field,uv-v*dt*cell) * fade;
      if (eventType == 1) {
        vec2 p = offset();
        vec2 d = finish - start;
        float side = dot(p,vec2(-d.y,d.x)) / max(length(d),.01);
        vec3 tone = mix(tint,accent,smoothstep(-1.3,1.3,side));
        ink += vec4(tone,1.) * strength * exp(-dot(p,p));
      } else if (eventType == 2) {
        vec2 p = offset();
        float a = atan(p.y,p.x+.0001), r = length(p);
        float edge = petals(a);
        float ring = (r-1.45*edge) * 2.2;
        float dust = (r-2.15*edge) * 6.;
        float mist = .64*exp(-.55*r*r) + exp(-ring*ring)
                   + .5*exp(-dust*dust)*smoothstep(.3,1.,sin(a*17.+seed));
        vec3 tone = mix(tint,accent,.5+.5*cos(3.*a+seed+r));
        ink += vec4(tone,1.) * strength * mist;
      }
      result = ink * min(1.,3./max(ink.a,.001));
    }`,

  display: `
    uniform float dark, opacity;
    void main() {
      vec4 ink = texture(field,uv);
      vec3 rgb = ink.rgb / max(ink.a,.0001);
      vec2 px = 1. / vec2(textureSize(field,0));
      float light = texture(field,uv+px).a - texture(field,uv-px).a;
      float ridge = clamp(light*1.55,-.24,.31);
      rgb = mix(rgb,vec3(1.),dark*.13 + max(ridge,0.));
      rgb *= 1. + min(0.,ridge);
      float a = opacity*(1.-exp(-ink.a*1.7))*(.61 + dark*.1);
      result = vec4(rgb*a,a);
    }`,
};

function createRenderer(canvas, gl) {
  function shader(type, code) {
    const handle = gl.createShader(type);
    gl.shaderSource(handle,code);
    gl.compileShader(handle);
    return handle;
  }
  const vs = shader(gl.VERTEX_SHADER,vertex);
  const programs = {};
  for (const [name,body] of Object.entries(passes)) {
    const program = gl.createProgram();
    const fs = shader(gl.FRAGMENT_SHADER,common + body);
    gl.attachShader(program,vs);
    gl.attachShader(program,fs);
    gl.linkProgram(program);
    gl.deleteShader(fs);
    programs[name] = {program,fs,uniforms:{}};
  }
  gl.deleteShader(vs);
  for (const {program,fs,uniforms} of Object.values(programs)) {
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      throw Error(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    const count = gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
    for (let i=0; i<count; i++) {
      const {name} = gl.getActiveUniform(program,i);
      uniforms[name] = gl.getUniformLocation(program,name);
    }
    gl.uniform1i(uniforms.field,0);
    if (uniforms.aux) gl.uniform1i(uniforms.aux,1);
  }

  const buffers = [];
  function target(width,height,format,linear=false) {
    const texture = gl.createTexture(), frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,width,height);
    for (const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,filter,linear ? gl.LINEAR : gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Floating-point framebuffer unavailable');
    const buffer = {width,height,texture,frame};
    buffers.push(buffer);
    return buffer;
  }
  function pair(...args) {
    return {read:target(...args), write:target(...args),
      swap() { const prev = this.read; this.read = this.write; this.write = prev; }};
  }
  let velocity, pressure, scalar, dye, width, height;
  function reset() {
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const buffer of buffers) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer.frame);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    for (const {texture,frame} of buffers) {
      gl.deleteFramebuffer(frame);
      gl.deleteTexture(texture);
    }
    buffers.length = 0;
    // Fixed work budget even on Retina screens and 4K displays.
    const scale = Math.min(1, 1152/Math.max(width,height), Math.sqrt(760000/(width*height)));
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    const resolution = Math.min(.27, 284/Math.max(width,height));
    const w = Math.ceil(width*resolution), h = Math.ceil(height*resolution);
    velocity = pair(w,h,gl.RG16F,true);
    pressure = pair(w,h,gl.R16F);
    scalar = target(w,h,gl.R16F); // Curl and divergence have disjoint lifetimes.
    dye = pair(canvas.width,canvas.height,gl.RGBA16F,true);
    reset();
  }

  function draw(pass,out,field,aux,configure) {
    const {program,uniforms:u} = programs[pass];
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER,out.frame ?? null);
    gl.viewport(0,0,out.width,out.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,field.texture);
    if (aux) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,aux.texture);
    }
    if (u.cell) gl.uniform2f(u.cell,1/velocity.read.width,1/velocity.read.height);
    if (configure) configure(u);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }

  function render(dt,stroke,opacity) {
    if (!velocity || !width || !height) return;
    const burst = stroke?.burst;
    function inject(u) {
      gl.uniform1f(u.dt,dt);
      gl.uniform1i(u.eventType,stroke ? (burst ? 2 : 1) : 0);
      if (!stroke) return;
      gl.uniform2f(u.viewport,width,height);
      gl.uniform2f(u.start,stroke.from.x,height-stroke.from.y);
      gl.uniform2f(u.finish,stroke.to.x,height-stroke.to.y);
      gl.uniform1f(u.radius,settings.radius*(width < 650 ? .8 : 1)*(burst ? 1.3 : 1));
      gl.uniform1f(u.seed,stroke.phase*3);
    }
    draw('transport',velocity.write,velocity.read,null,u => {
      inject(u);
      gl.uniform1f(u.force,settings.force);
      gl.uniform1f(u.damping,Math.exp(-2.8*dt/settings.momentum));
    });
    velocity.swap();
    draw('curl',scalar,velocity.read);
    draw('confine',velocity.write,velocity.read,scalar,u => {
      gl.uniform1f(u.dt,dt);
      gl.uniform1f(u.swirl,settings.swirl);
    });
    velocity.swap();
    draw('divergence',scalar,velocity.read);
    gl.bindFramebuffer(gl.FRAMEBUFFER,pressure.read.frame);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (let n=0;n<settings.iterations;n++) {
      draw('pressure',pressure.write,pressure.read,scalar);
      pressure.swap();
    }
    draw('project',velocity.write,velocity.read,pressure.read);
    velocity.swap();
    draw('color',dye.write,dye.read,velocity.read,u => {
      inject(u);
      gl.uniform1f(u.fade,Math.exp(-3.4*dt/settings.trail));
      if (stroke) {
        gl.uniform3fv(u.tint,hue(stroke.phase));
        gl.uniform3fv(u.accent,hue(stroke.phase+(burst ? 2.2 : .85)));
        const distance = Math.hypot(stroke.to.x-stroke.from.x,stroke.to.y-stroke.from.y);
        const amount = burst ? 1.35 : Math.min(.78,.10 + distance*.022);
        gl.uniform1f(u.strength,settings.intensity*amount*(stroke.subtle ? .32 : 1));
      }
    });
    dye.swap();
    draw('display',canvas,dye.read,null,u => {
      gl.uniform1f(u.dark,document.documentElement.dataset.theme === 'dark' ? 1 : 0);
      gl.uniform1f(u.opacity,opacity);
    });
  }
  resize();
  return {render,resize,reset};
}

function listen() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'splash-cursor';
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50;';
  let gl, renderer, unavailable = false;
  let previous, pending, click, lastInput = 0, lastFrame = 0, frame = 0, phase = 0;
  function stop() {
    cancelAnimationFrame(frame);
    frame = lastFrame = 0;
    previous = pending = click = null;
    renderer?.reset();
  }
  function initialize() {
    if (!gl) {
      gl = canvas.getContext('webgl2',{alpha:true,depth:false,antialias:false,premultipliedAlpha:true});
    }
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
      unavailable = true;
      return;
    }
    document.body.append(canvas);
    try {
      renderer = createRenderer(canvas,gl);
    } catch (error) {
      unavailable = true;
      canvas.remove();
      console.warn('Splash cursor disabled:',error.message);
    }
  }
  function tick(now) {
    frame = 0;
    const idle = Math.max(0,now-lastInput);
    if (idle > settings.fadeAfter || reduced.matches || document.hidden) return stop();
    if (!renderer) initialize();
    if (!renderer) return;
    const elapsed = lastFrame ? now-lastFrame : 16.67;
    if (elapsed >= 15) {
      lastFrame = now;
      const stroke = click || pending;
      if (click) click = null;
      else pending = null;
      renderer.render(Math.min(.034,elapsed/1000),stroke,Math.min(1,(settings.fadeAfter-idle)/450));
    }
    frame = requestAnimationFrame(tick);
  }
  function input(point,burst=false) {
    if (document.hidden || reduced.matches || unavailable || gl?.isContextLost()) return;
    const now = performance.now();
    const to = {x:point.clientX,y:point.clientY};
    // Leave visual evidence and fine scrubbing controls easier to inspect.
    const subtle = point.target?.closest?.('.footage, .solution, .replays #frame, .transport, .atlas, table, .lb-card, .task-names, .top, .performance, .capability-index, .cite, .sourced');
    const from = previous;
    previous = to;
    if (!burst && (!from || (to.x === from.x && to.y === from.y))) return;
    const length = burst ? 0 : Math.hypot(to.x-from.x,to.y-from.y);
    phase += burst ? .85 : Math.min(.7,length/390 + (now-lastInput)*.00085);
    if (burst) {
      click = {burst:true,from:to,to,phase,subtle};
      pending = null;
    } else {
      pending = {from:pending?.from || from,to,phase,subtle};
    }
    lastInput = now;
    if (!frame) frame = requestAnimationFrame(tick);
  }

  // Passive listeners leave native scrolling, text selection and video controls intact.
  const passive = {passive:true,capture:true};
  window.addEventListener('pointermove',e => {
    if (e.isPrimary && e.pointerType !== 'touch') input(e);
  },passive);
  window.addEventListener('pointerdown',e => {
    if (e.isPrimary && e.button === 0) input(e,true);
  },passive);
  window.addEventListener('touchmove',e => {
    if (e.touches.length === 1) input(e.touches[0]);
  },passive);
  const lift = () => { previous = null; };
  window.addEventListener('touchend',lift,passive);
  window.addEventListener('touchcancel',lift,passive);
  document.documentElement.addEventListener('pointerleave',lift);
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',stop);
  reduced.addEventListener('change',stop);
  window.addEventListener('resize',() => { stop(); renderer?.resize(); });
  canvas.addEventListener('webglcontextlost',event => {
    event.preventDefault();
    renderer = null;
    stop();
  });
  canvas.addEventListener('webglcontextrestored',() => { unavailable = false; });
}
listen();
