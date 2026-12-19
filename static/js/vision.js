import { LAND, LAKES } from "./coastlines.js";

// A continuous move from a human gaze to a view of the cosmos.
// Distances and orbital speeds are composed for the hero, not to scale.
(() => {
  const canvas = document.querySelector(".vision-scene");
  if (!canvas) return;
  const replay = canvas.closest(".vision-replay");
  const title = document.querySelector(".hero h1");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) {
    replay.remove();
    return;
  }

  // All distances are expressed in the same camera coordinates.
  const vertex = `#version 300 es
    layout(location=0) in vec4 point;  // position, surface
    layout(location=1) in vec4 light;  // energy, diameter, colour, random phase
    uniform vec2 viewport, gaze;
    uniform float time, aperture;
    uniform bool night;
    out vec4 tint;
    out float flare;

    #define globe point
    #define star light
    uniform int pass;
    const float tau = 6.2831853;
    const float pi = 3.14159265;
    float phase(float a, float b) { return smoothstep(a,b,time); }
    mat2 rotate(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }

    // Shared camera coordinates keep the horizon, atmosphere and Earth
    // at the same curvature and the planet on the third orbit.
    uniform vec4 flight;  // surface, solar system, deep space, outer galaxies
    uniform vec4 origin;  // Earth and Sun centres
    uniform vec3 scales;  // Earth radius, orbit magnification, solar retreat
    uniform float unfold;
    uniform float gather, opacity;
    #define lift flight.x
    #define orbit flight.y
    #define deep flight.z
    #define beyond flight.w
    #define earth origin.xy
    #define sun origin.zw
    #define radius scales.x
    #define retreat scales.z
    vec2 path(float angle, float distance) {
      return rotate(-.2*orbit)*vec2(cos(angle),.32*sin(angle))*distance;
    }

    void cosmos(out vec2 p,out vec3 rgb,out float a,out float d) {
      int id = gl_VertexID;
      float seed = fract(light.x*37.);
      float u = fract(float(id)*.618034);
      float variation = fract(light.y*.713);
      vec3 ink = night ? vec3(.36,.78,1.) : vec3(.018,.16,.49);
      rgb = ink;
      d = 1.2+seed*1.6;
      if (id < 5000) {
        // From the ground we see only a sliver of the atmospheric limb.
        float angle = (u-.5)*min(tau,1300./radius);
        p = earth+vec2(sin(angle),-cos(angle))*(radius+seed*seed*7.);
        a = phase(2.03,3.09)*(1.-smoothstep(0.,.73,orbit))*(.1+.64*(1.-seed));
        d = 2.35;
        if (id%5==0) {
          d = 22.+34.*(1.-lift);
          a *= .054;
          rgb = night ? vec3(.23,.64,1.) : vec3(.02,.44,.94);
          float sunlight = (1.-lift)*exp(-abs(p.x-sun.x)*.009);
          rgb = mix(rgb,vec3(1.,.68,.28),sunlight);
          a *= 1.+sunlight*2.;
        }
      } else if (id < 9000) {
        // Just a sliver of sunlight at first. The Sun rises over the
        // same arc that the camera follows back to an orbital view.
        float r = sqrt(seed);
        float scale = (10.+orbit*18.+3.*sin(pi*lift))*retreat;
        p = sun+vec2(cos(tau*u),sin(tau*u))*r*scale;
        float visible = smoothstep(-2.,3.,length(p-earth)-radius);
        rgb = mix(vec3(1.,.96,.78),vec3(1.,.48,.075),pow(r,3.));
        a = phase(2.06,2.85)*(1.-phase(10.3,12.25));
        d = 3.3*sqrt(retreat);
        if (id<5003) {
          d = (id==5000 ? 61. : id==5001 ? 124. : 212.)*sqrt(retreat);
          a *= id==5002 ? .17 : .45;
          p = sun;
        } else {
          a *= visible*retreat;
        }
      } else if (id < 25000) {
        int index = (id-9000)/2000;
        float dist[8] = float[8](78.,126.,178.,219.,301.,378.,435.,488.);
        float range = dist[index];
        float angle = tau*u;
        float zoom = scales.y;
        a = phase(7.28,9.35)*(1.-phase(10.34,12.36));
        if ((id-9000)%2000 < 1450) {
          p = sun+path(angle,range*zoom);
          d = 1.65;
          a *= .42;
        } else {
          float base[8] = float[8](.8,4.1,pi,5.8,2.36,.47,3.74,5.5);
          float sizes[8] = float[8](3.,6.,9.,5.,19.,14.,9.,8.);
          float theta = base[index]+(time-9.65)*.18*pow(178./range,1.5);
          p = sun+path(theta,range*zoom);
          vec2 disk = vec2(cos(angle),sin(angle))*sqrt(seed);
          if(index==5 && id%3==0) disk = rotate(-.34)*vec2(1.8*cos(angle),.48*sin(angle));
          p += disk*sizes[index]*sqrt(zoom);
          if(index==2) a = 0.; // Earth is still the original globe.
          if(index==3 || index==4 || index==5) rgb = vec3(.94,.49,.2);
          a *= .7-.36*disk.x;
          d = 3.1;
        }
      } else if(id < 30000) {
        vec2 ray = vec2(cos(tau*u),sin(tau*u));
        float depth = fract(seed+unfold*.12+lift*.18+orbit*.24+deep*.32);
        p = ray*vec2(750.,345.)*(1.-depth);
        p = rotate(-.3*orbit)*p;
        a = phase(1.34,3.45)*smoothstep(0.,.22,depth)*(1.-smoothstep(.65,1.,depth));
        a *= (.17+.74*variation)*(.74+.26*sin(seed*281.+time*.7));
        // Occlude the sky below the horizon and behind the rotating globe.
        a *= mix(1.,smoothstep(-1.,5.,length(p-earth)-radius),phase(2.1,2.9));
        d = 1.15+1.55*pow(variation,5.);
        if (variation>.996) {
          flare = .95;
          rgb = vec3(.95,.97,1.);
          a *= 1.45;
        }
      } else {
        // Small island galaxies appear as the view widens.
        float group = floor(float(id-30000)/680.);
        float seed2 = fract(sin(group*32.37)*234.567);
        float theta = time*.025+log(1.+seed*11.)*3.3+step(.5,u)*pi+1.8*fract(light.z*38.);
        float extent = 9.+seed2*36.;
        vec2 cloud = vec2(cos(theta),sin(theta)*.48)*seed*extent;
        cloud.y += (fract(u*23.)-.5)*extent*.49;
        vec2 center = vec2((245.+220.*seed2)*cos(group*pi), 151.*sin(group*1.35));
        p = (center+rotate(group*17.)*cloud)*exp(1.9*(1.-beyond));
        d = 1.25+.94*(1.-seed);
        rgb = mix(ink,night ? vec3(1.,.8,.6) : vec3(.39,.16,.69),seed2);
        a = (.045+.28*(1.-seed))*beyond;
      }
    }
    // A tilted planet. Front-facing land gets the strongest light,
    // with a grazing band of atmosphere at the limb.
    void planet(out vec2 pos, out vec3 rgb, out float a, out float d) {
      float angle = (time-6.25)*.255 - .86;
      vec3 q = globe.xyz;
      q.xz = mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*q.xz;
      q.yz = mat2(.978,.208,-.208,.978)*q.yz;
      pos = earth + radius*(mat2(.956,.293,-.293,.956)*q.xy);
      float land = globe.w;
      float rim = pow(1.-abs(q.z),4.);
      float daylight = clamp(.57+.61*dot(q,vec3(.69,-.51,.51)),.18,1.);
      float front = smoothstep(-.06,.03,q.z);
      d = (mix(1.95,2.65,land)+rim*.6)*clamp(radius/130.,.42,2.1);
      rgb = night ? mix(vec3(.12,.39,.94),vec3(.36,.8,1.),land)
                  : mix(vec3(.08,.35,.77),vec3(.012,.08,.29),land);
      a = front*(mix(.14,1.12,land)*daylight+.21*rim);
      a *= phase(3.98,5.7)*(1.-phase(10.37,12.08))*clamp(radius/100.,.1,1.);
    }

    // A rotating disk in perspective. Outer arms move more slowly than the core.
    void galaxy(out vec2 pos, out vec3 rgb, out float a, out float d) {
      float r = star.y;
      float angle = star.x + .14*sin(time*.147) + .42*sin(time*.095)/(1.+r*.025);
      // Even and odd vertices belong to opposite arms. Unwind each toward
      // its own side without swapping particles as they cross the centre.
      float axis = (gl_VertexID%2==0) ? pi : tau;
      angle = mix(angle,axis,smoothstep(.0,.8,gather));
      vec3 q = vec3(r*cos(angle),star.z,r*sin(angle));
      float tilt = .32 + .035*sin(time*.13);
      pos = vec2(q.x,q.y+q.z*tilt)*(1000./(1000.-q.z*.36));
      pos = rotate(-.27)*pos;
      float seed = fract(star.x*23.17+star.z*.17);
      float core = 1.-smoothstep(0.,100.,r);
      float twinkle = .8+.2*sin(time*(.45+seed)+seed*570.);
      vec3 blue = night ? vec3(.15,.55,1.) : vec3(.009,.12,.48);
      vec3 violet = night ? vec3(.65,.54,1.) : vec3(.29,.095,.59);
      rgb = mix(blue,violet,seed*seed);
      rgb = mix(rgb,night ? vec3(1.,.86,.64) : vec3(.14,.29,.89),core*.86);
      d = 1.45+star.w*1.38;
      a = (.33+.78*star.w)*twinkle*(1.-smoothstep(300.,570.,r));
      if (star.w > 1.8) {
        pos = vec2(sin(star.x*99.)*580., (seed-.5)*355.);
        pos.y += 6.*sin(seed*91.+time*.18);
        a = twinkle;
        d = star.w*.78;
      }
      if (star.w > 3.7) {
        rgb = vec3(.98,.99,1.);
        d *= 1.45;
        a *= 2.;
      }
    }

    // Shared by the galaxy's settling stars and the actual opening strokes.
    float crease(float u, float side) {
      return 9.*max(0.,1.-u*u)-2.*u*side;
    }
    vec2 bounds(float u, float side) {
      float arch = max(0.,1.-u*u);
      return crease(u,side)+aperture*arch*vec2(gaze.y*40.-58.,20.);
    }

    // Each curved stroke unfolds into one half of the sunrise. The
    // two highlights disperse before their paths reach the horizon.
    void eyes(out vec2 pos, out vec3 rgb, out float a, out float d) {
      float side = point.x;
      float u = point.y;
      float layer = point.w;
      vec2 center = vec2(side*239.,0.);
      vec2 lens = vec2(145.*sin(gaze.x),76.*gaze.y);
      float hue = light.z;
      a = light.x;
      d = light.y;
      if (layer < 2.) {
        float f = point.z;
        vec2 limits = bounds(u,side);
        float arch = max(0.,1.-u*u);
        float edge = layer==0. ? limits.x : limits.y;
        float flow = sin(3.*u+time*1.24+f*.24)*20.;
        vec2 ribbon = vec2(157.*u+side*f*80.,edge+f*(flow+mix(-37.,28.,layer)*arch));
        float extendX = smoothstep(0.,.57,unfold);
        float angle = (side+u)*310./radius;
        vec2 rim = earth + vec2(sin(angle),-cos(angle))*(radius+f*6.);
        pos = vec2(mix(center.x+ribbon.x,rim.x,extendX),mix(ribbon.y,rim.y,smoothstep(0.,.87,unfold)));
        pos.y += f*24.*sin(pi*unfold)*sin(4.*u+time*1.45);
        a *= mix(pow(arch,.55),1.,unfold)*(1.-.65*abs(f));
        a *= mix(.92,.29,layer)*(1.-phase(2.07,3.04));
        if (layer==1.) a *= smoothstep(-.85,-.1,side*u);
        hue = .48+.44*sin(u*2.4+time*.9+f);
      } else {
        vec2 p = lens+vec2(cos(u)*cos(gaze.x),sin(u))*point.z;
        vec2 limits = bounds(p.x/157.,side);
        float opening = min(p.y-limits.x,limits.y-p.y);
        float release = phase(1.34,2.65);
        float seed = light.w;
        float angle = seed*tau*13.;
        vec2 drift = vec2(cos(angle),sin(angle))*vec2(225.,115.)*sqrt(seed);
        pos = center+p+release*drift;
        a *= mix(smoothstep(0.,8.,opening)*aperture,.35,phase(1.32,1.8));
        a *= 1.-phase(1.50,2.36+seed*.34);
        if (layer==3.) {
          pos = center+p;
          flare = 1.;
          a *= 1.-phase(1.32,1.79);
        }
      }
      vec3 indigo = night ? vec3(.3,.38,1.) : vec3(.12,.09,.52);
      vec3 cyan = night ? vec3(.18,.9,1.) : vec3(.005,.37,.74);
      rgb = mix(indigo,cyan,hue);
      if (layer==2.) {
        rgb = night ? mix(vec3(.04,.09,.35),vec3(.09,.7,1.),hue)
                    : mix(vec3(.07,.1,.45),vec3(.07,.59,.96),hue);
        if (night) a *= .63;
      }
      if (layer==3.) rgb = vec3(1.,.99,.92);
    }

    void settle(inout vec2 p, inout vec3 colour, inout float energy, inout float size) {
      float side = gl_VertexID%2==0 ? -1. : 1.;
      // Invert the radial distribution used by destinations(). This gives
      // each arm an evenly sampled, tapered stroke instead of a bright lump.
      float u = side*(2.*pow(star.y/495.,1./1.22)-1.);
      float seed = fract(star.x*23.17+star.z*.17);
      float k = smoothstep(.11,.76,gather-.08*seed);
      float arch = max(0.,1.-u*u);
      float wave = sin(pi*k)*(15.+28.*seed)*sin(3.*u-3.*k+side*.6);
      vec2 target = vec2(side*239.+157.*u,crease(u,side));
      p = mix(p,target,k);
      p.y += wave;
      vec3 blue = night ? vec3(.21,.75,1.) : vec3(.035,.23,.73);
      colour = mix(colour,blue,k);
      energy *= mix(1.,(.08+.42*seed)*arch,k);
      size *= 1.-.36*k;
    }

    void main() {
      vec2 p;
      vec3 colour;
      float energy,size;
      flare = 0.;
      if(pass==0) {
        eyes(p,colour,energy,size);
      } else if(pass==1) {
        planet(p,colour,energy,size);
      } else if(pass==2) {
        cosmos(p,colour,energy,size);
      } else {
        galaxy(p,colour,energy,size);
        if (star.w<1.8) {
          float zoom = exp(2.88*(1.-deep));
          p = sun+rotate(.52*(1.-deep))*(p+vec2(142.,-18.))*zoom;
          p *= 1.-.38*beyond;
          size *= 1.-.16*beyond;
          if (gather>0.) settle(p,colour,energy,size);
        }
        energy *= phase(9.95,12.40);
        flare = star.w > 4.16 ? deep : 0.;
      }
      // Let peripheral stars recede before the two ribbons come into focus.
      if (gather>0. && (pass==2 || (pass==3 && star.w>1.8))) {
        energy *= 1.-smoothstep(.27,.66,gather);
      }
      float scale = min(viewport.x/1080.,viewport.y/390.);
      gl_Position = vec4(p*vec2(2.,-2.)*scale/viewport,0.,1.);

      float diameter = size*scale*(1.+flare*6.);
      gl_PointSize = max(1.,diameter);
      tint = vec4(colour,opacity*energy*min(1.,pow(diameter,1.65)));
    }`;
  const fragment = `#version 300 es
    precision mediump float;
    in vec4 tint;
    in float flare;
    out vec4 colour;
    void main() {
      vec2 p = gl_PointCoord*2.-1.;
      float l = max(0.,1.-dot(p,p));
      float a = min(1.,tint.a*l*l);
      if (flare > 0.) {
        float r = length(p);
        float rays = exp(-min(abs(p.x),abs(p.y))*70.)*max(0.,1.-r);
        float glow = exp(-r*6.)+.4*rays;
        a = mix(a,min(1.,tint.a*glow),flare);
      }
      colour = vec4(tint.rgb*a,a);
    }`;

  function particles() {
    const data = [];
    let seed = 271;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    for (const side of [-1,1]) {
      const add = (x,y,layer,energy,size,tone) => {
        data.push(side,x,y,layer,energy,size,tone,random());
      };
      // Taper the open ends of each ribbon into a handful of fine strands.
      for (const lid of [0,1]) {
        for (let i=0; i<11; i++) {
          const offset = i===0 ? 0 : (i-4)/8;
          const n = i===0 ? 950 : 460;
          for (let j=0;j<n;j++) {
            const u = 2*j/n-1;
            add(u,offset,lid,i===0 ? .8 : .235,i===0 ? 4.85 : 2.3,0);
          }
        }
      }
      // A translucent optical lens with a fixed catchlight.
      for (let j=0;j<7500;j++) {
        const theta = random()*Math.PI*2;
        const r = Math.sqrt(random());
        add(theta,41*r,2,.14+.28*r,2.4,.5+.5*Math.sin(theta));
      }
      for (let j=0;j<960;j++) {
        const theta = random()*Math.PI*2;
        add(theta,41+random(),2,.34,2.2,.48+.42*Math.sin(theta));
      }
      add(0,0,2,.64,55,.25);
      add(0,0,3,1.85,7,1);
    }
    return new Float32Array(data);
  }

  // Rasterize the local outlines just once, then sample equally spaced points
  // on a sphere. No geographic data is fetched during playback.
  function landMask() {
    const map = document.createElement("canvas");
    map.width = 720;
    map.height = 360;
    const ctx = map.getContext("2d");
    function paint(polygons,mode) {
      ctx.globalCompositeOperation = mode;
      for (const polygon of polygons) {
        for (const offset of [360,-360]) {
          ctx.beginPath();
          for (let i=0; i<polygon.length; i+=2) {
            ctx.lineTo(offset+2*polygon[i],180-2*polygon[i+1]);
          }
          ctx.fill();
        }
      }
    }
    paint(LAND,"source-over");
    paint(LAKES,"destination-out");
    return ctx.getImageData(0,0,720,360).data;
  }

  function destinations(count) {
    const mask = landMask();
    const data = new Float32Array(count*8);
    const {cos,sin,PI} = Math;
    let seed = 912;
    const random = () => (seed = seed*16807 % 2147483647)/2147483647;
    const spread = () => random()+random()+random()-1.5;
    for (let i=0; i<count; i++) {
      const y = 2*(i+.5)/count-1;
      const lat = -Math.asin(y), lon = ((i*.61803398875)%1-.5)*2*PI;
      const row = Math.floor(180-lat*360/PI);
      const col = Math.floor(360+lon*360/PI);
      const k = i*8;
      data[k] = cos(lat)*sin(lon);
      data[k+1] = y;
      data[k+2] = cos(lat)*cos(lon);
      data[k+3] = mask[(row*720+col)*4+3]/255;

      const r = 495*random()**1.22;
      const arm = (i%2)*PI;
      const diffuse = random()<.24;
      data[k+4] = arm+Math.log(1+r*.016)*2.75+spread()*(diffuse ? 4 : .26);
      data[k+5] = r;
      data[k+6] = spread()*(diffuse ? 65 : 11+r*.018);
      data[k+7] = random()<.006 ? 1.9+2.6*random()**4 : random()**2;
    }
    return data;
  }

  // Use the camera clock for the lettering too. Offsets are in type
  // units so the light follows the words at every breakpoint.
  function reflect(kind, x, power) {
    if (!title) return;
    if (!kind || power < .002) {
      if (title.dataset.reflection) {
        delete title.dataset.reflection;
        title.style.removeProperty("--light-x");
        title.style.removeProperty("--light-power");
      }
      return;
    }
    if (title.dataset.reflection !== kind) title.dataset.reflection = kind;
    title.style.setProperty("--light-x", x.toFixed(3)+"em");
    title.style.setProperty("--light-power", power.toFixed(3));
  }

  function setup() {
    const program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    const pass = gl.getUniformLocation(program,"pass");
    function geometry(data) {
      const vao = gl.createVertexArray();
      const count = data.length/8;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      for (const i of [0,1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);
      }
      return (layer,first=0,n=count) => {
        gl.uniform1i(pass,layer);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.POINTS,first,n);
      };
    }
    const eyes = geometry(particles());
    const universe = geometry(destinations(58000));
    gl.enable(gl.BLEND);
    const loc = key => gl.getUniformLocation(program,key);
    const time = loc("time"), aim = loc("gaze"), lid = loc("aperture");
    const viewport = loc("viewport"), night = loc("night");
    const flight = loc("flight"), origin = loc("origin"), scales = loc("scales"), unfold = loc("unfold");
    const gather = loc("gather"), opacity = loc("opacity");
    return (t, returning=0, fromStars=false) => {
      const phase = (a,b) => smooth((t-a)/(b-a));
      const lift = phase(3.1,6.35);
      const orbit = phase(6.18,9.68);
      const deep = phase(9.95,14.33);
      const beyond = phase(13.76,starTime);
      const retreat = Math.exp(-4.25*deep);
      const zoom = (1.52-.52*orbit)*retreat;
      const radius = 130*Math.exp(3.12*(1-lift)-2.66*orbit)*retreat;

      // The Sun emerges just behind the horizon. Pull the camera back and
      // roll it into the orbital plane, keeping Earth on that same path.
      const dawn = phase(2.22,3.78);
      const sunX = (-114+318*lift)*(1-orbit)-142*deep;
      const sunY = (37-94*dawn-49*Math.sin(Math.PI*lift))*(1-orbit)+18*deep;
      const theta = Math.PI+(t-9.65)*.18;
      const x = 178*zoom*Math.cos(theta), y = 178*zoom*.32*Math.sin(theta);
      const roll = -.2*orbit;
      const align = phase(5.67,7.25);
      const earthX = (sunX+x*Math.cos(roll)-y*Math.sin(roll))*align;
      const earthY = (radius-130+154*(1-lift))*(1-align)
                    + (sunY+x*Math.sin(roll)+y*Math.cos(roll))*align;

      const dark = document.documentElement.dataset.theme === "dark";
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(viewport,canvas.width,canvas.height);
      gl.uniform1i(night,dark);
      gl.blendFunc(gl.ONE,dark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      // A manual replay before the galaxy stage uses a short dissolve.
      const fadeOut = fromStars ? smooth((returning-.525)/.36) : smooth(returning/.89);
      // The first reflection travels with the rising Sun. When the galaxy
      // unwinds, its two arms carry a softer reflection away from the centre.
      if (fromStars && returning > 0) {
        const spread = smooth((returning-.15)/.65);
        const intensity = smooth((returning-.06)/.32)*(1-smooth((returning-.64)/.30));
        reflect("stars", 2.5*spread, .95*intensity);
      } else {
        reflect("sun", -3.15+6.5*lift, dawn*(1-phase(5.86,6.56))*(1-fadeOut));
      }
      gl.uniform1f(gather,fromStars ? returning : 0);
      gl.uniform1f(opacity,1-fadeOut);
      gl.uniform1f(time,t);
      gl.uniform4f(flight,lift,orbit,deep,beyond);
      gl.uniform4f(origin,earthX,earthY,sunX,sunY);
      gl.uniform3f(scales,radius,zoom,retreat);
      gl.uniform1f(unfold,phase(1.51,2.97));
      const glance = phase(.57,1.23);
      gl.uniform1f(lid,phase(.02,.48)*(1-phase(1.31,1.98)));
      gl.uniform2f(aim,-.16+.35*glance,-.02-.055*glance);

      gl.clear(gl.COLOR_BUFFER_BIT);
      if (t>9.95 && fadeOut<1) universe(3);
      // Only submit the visible ranges of the sky buffer. gl_VertexID
      // includes the starting index, keeping the stars stable at every scale.
      if (t>1.34 && !(fromStars && returning>=.66)) universe(2,25000,t>13.76 ? 17240 : 5000);
      if (t>2.06 && t<12.25) universe(2,5000,4000);
      if (t>7.28 && t<12.36) universe(2,9000,16000);
      if (t>3.98 && t<12.08) universe(1);
      if (t>2.03 && orbit<.73) universe(2,0,5000);
      if (t<3.04) eyes(0);

      // Run the opening strokes up to time zero, with the lenses still
      // closed. Their position, colour and velocity match the next frame.
      const fadeIn = fromStars ? smooth((returning-.59)/.28) : smooth((returning-.17)/.78);
      if (fadeIn>0) {
        gl.uniform1f(time,(returning-1)*(fromStars ? returnTime : dissolveTime));
        gl.uniform1f(unfold,0);
        gl.uniform1f(lid,0);
        gl.uniform1f(opacity,fadeIn);
        eyes(0);
      }
    };
  }

  // Seconds from the beginning of a cycle. A static view stops at starTime.
  const starTime = 17.25;
  const autoReturn = 24;
  const returnTime = 4;
  const dissolveTime = 1.4;
  function smooth(t) {
    const u = Math.min(1,Math.max(0,t));
    return u*u*(3-2*u);
  }
  let draw, frame, last = 0, elapsed = 0, visible = false;
  let returnAt = autoReturn;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.max(0,(now-last)/1000);
    // Only the slow drift can use a lower frame rate. The return to the
    // first frame, like the camera move, follows the display refresh rate.
    if (elapsed >= starTime && elapsed < returnAt && dt < .048) return;
    last = now;
    elapsed += Math.min(.12,dt);
    const fromStars = returnAt >= starTime;
    const duration = fromStars ? returnTime : dissolveTime;
    if (elapsed >= returnAt+duration) {
      elapsed -= returnAt+duration;
      returnAt = autoReturn;
    }
    draw(elapsed,Math.max(0,(elapsed-returnAt)/duration),fromStars);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || gl.isContextLost()) return reflect();
    const ratio = Math.min(Math.max(devicePixelRatio, 1.25), 2.5, 1800 / canvas.clientWidth);
    const w = Math.round(canvas.clientWidth*ratio), h = Math.round(canvas.clientHeight*ratio);
    if (!w || !h) return reflect();
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (motion.matches) {
      draw(starTime);
    } else {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function initialize() {
    try {
      draw = setup();
      refresh();
    } catch (error) {
      replay.remove();
      console.warn("Vision animation unavailable",error);
    }
  }
  initialize();
  if (!draw) return;
  replay.addEventListener("click", () => {
    if (!motion.matches && elapsed < returnAt) returnAt = elapsed;
  });
  function updateMotion() {
    replay.disabled = motion.matches;
    if (motion.matches) {
      elapsed = starTime;
      returnAt = autoReturn;
    }
    refresh();
  }
  updateMotion();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  new ResizeObserver(refresh).observe(canvas);
  document.addEventListener("visibilitychange",refresh);
  document.addEventListener("themechange",refresh);
  motion.addEventListener("change",updateMotion);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    reflect();
  });
  canvas.addEventListener("webglcontextrestored",initialize);
})();
