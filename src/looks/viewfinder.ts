// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { GLINT_ZONE } from './glint-zone.js';
import { glsl } from './shared.js';
import { FOUNDRY } from './foundry.js';

// A rangefinder on a green-lit optical bench. The curved leaves
// under the front element change the exposure in the rear group.
// The graduated ring moves independently of the three set screws.
export const RANGEFINDER = FOUNDRY + GLINT_ZONE + glsl`
  vec3 bezelAt(vec2 q,float blur) {
    vec2 dims=vec2(textureSize(u_material,0));
    vec2 at=(vec2(619.0,618.0)+q*vec2(596.0,-604.0))/dims;
    float lod=log2(max(1.0,blur*604.0));
    return textureLod(u_material,at,lod).rgb;
  }
  float apertureEdge(float angle,float radius,float opening,float rotation,float blades) {
    float spacing=TAU/blades;
    float arc=angle-rotation+2.13*(radius-opening);
    float position=fract(arc/spacing+0.5)-0.5;
    return radius*cos(position*spacing)-opening;
  }
  float stripe(float y,float width,float blur) {
    float aa=length(vec2(0.0039,blur));
    return 1.0-smoothstep(width-aa,width+aa,abs(y));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.093,1.109);
    vec2 m=lampOrbit(u_seed.y,t,travel);
    vec2 n=lampOrbit(0.379+0.117*u_seed.x,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.601,1.341,aspect);
    float wide=smoothstep(1.949,4.117,aspect);
    vec2 p=framePoint(fn);
    float size=min(aspect*0.487,0.493+0.169*wide);
    vec2 pivot=vec2(0.257*aspect*(1.0-tall),0.079+0.117*tall);
    vec2 center=pivot+size*(0.043*m+0.027*n);
    float tilt=0.239+0.103*n.y;
    vec2 q=turn(tilt)*(p-center)/size;
    float px=opticalPixel()/size;
    vec2 look=vec2(0.277+0.151*m.x,0.137*n.y);
    q.x/=sqrt(1.0-look.x*look.x);
    q/=max(0.731,1.0+0.103*dot(look,q));
    float r=length(q);
    float a=atan(q.y,q.x+0.000001);
    vec2 axis=q/max(0.001,r);
    vec3 dark=gel(u_pal[1]),jade=gel(u_pal[2]),key=gel(u_pal[3]);
    vec3 violet=dispersed(u_pal[1],-1.171);
    vec3 pearl=mix(lampColour(),vec3(1.0),0.719);
    vec3 brass=mix(key,vec3(1,0.579,0.231),0.891);
    float width=u_p.x;
    float level=0.157+1.279*u_p.y;
    float lamp=swingAt(0.313*u_seed.w,t,travel);
    float focus=abs(0.213+dot(look,q)-0.153*n.y);
    float blur=length(vec2(px,0.031*focus*focus));
    // Matte enamel and a return from a defocused second ring.
    float satin=grainField(0.79*p,327.0);
    float bench=bell(1.91*(p.x+0.137*p.y+0.517+0.157*m.x));
    float echo=length(q+vec2(3.13+1.171*wide,0.717)+0.49*look);
    vec3 c=mix(dark,violet,0.373)*(0.007+0.017*bench)*(0.871+0.37*satin);
    float sheen=bell((echo-1.179)*4.17);
    float metal=bell((echo-1.239)*7.13)+0.27*bell((echo-1.41)*8.71);
    metal*=1.0-0.971*wide;
    float returnLight=bell((q.y+0.139*m.x)*1.97);
    c+=level*bench*metal*(brass*(0.011+0.171*returnLight)+dark*0.019);
    c+=0.027*jade*sheen*bench*(1.0-wide);
    c*=1.0-0.83*bell(3.917*(r-1.0));
    float finish=0.0;
    float rotation=0.137+0.179*m.x+0.173*n.y;
    float aim=0.31*u_seed.x+0.917*n.x-0.771*m.y;
    float throwAt=0.419+0.317*m.x;
    vec2 rot=turn(aim)*axis;
    float lobe=bell(3.91*(rot.y-0.137))*smoothstep(-0.079,0.39,rot.x);
    float window=bell((axis.x+0.73*axis.y-throwAt)*3.73);
    if(r<1.391) {
      vec2 barrel=q-0.219*look;
      float cylinder=length(barrel);
      float angle=atan(barrel.y,barrel.x+0.00001);
      float ridge=softTrace(sin(93.0*angle),0.513,93.0*blur);
      float grip=max(0.0,dot(axis,normalize(look)));
      float recess=smoothstep(1.0,1.039,r);
      float side=0.004+0.061*window*grip*grip*recess;
      vec3 paint=(dark*0.011+pearl*side)*(0.271+0.973*ridge);
      paint+=brass*softTrace(cylinder-0.971,0.0047,blur)*0.079*grip*recess;
      c=mix(c,paint*level,1.0-smoothstep(0.991-blur,0.991+blur,cylinder));
    }
    if(r<1.053){
      vec3 stock=bezelAt(q,blur);
      vec3 dial=bezelAt(turn(rotation)*q,blur);
      vec3 steel=mix(stock,dial,stripe(r-0.779,0.043,blur));
      float burnish=clamp(steel.r-steel.b,0.0,1.0);
      float nickel=luma709(steel);
      float keyLight=0.191+0.971*window+0.39*lobe;
      vec3 mount=mix(pearl,jade,0.19)*nickel*keyLight;
      mount+=brass*burnish*(0.731+1.319*keyLight);
      mount+=jade*0.231*nickel*(0.159+0.813*lobe);
      mount+=key*softTrace(r-0.737,0.0037,blur)*window*0.717;
      float groove=stripe(r-0.659,0.077,blur);
      mount+=jade*groove*(0.013+0.071*lobe);
      mount+=pearl*softTrace(r-0.597,0.0043,blur)*(0.013+0.739*lobe);
      finish=nickel*keyLight;
      c=mix(c,level*mount,1.0-smoothstep(0.997-blur,0.997+blur,r));
    }
    // The two lens surfaces, stop and reticle have different depths.
    // Use an angled view so their small parallax stays visible.
    vec2 lens=q-0.091*look;
    float lr=length(lens);
    if(r<0.619){
      vec2 stopAt=q-0.247*look;
      float radius=length(stopAt);
      float opening=0.091+width*0.191+0.057*lamp;
      float angle=atan(stopAt.y,stopAt.x+0.000001);
      float turnBy=0.517*lamp+0.073*n.x+width;
      // Keep a whole number of iris leaves at the angular join.
      float blades=7.0+floor(8.0*u_complexity+0.5);
      float d=apertureEdge(angle,radius,opening,turnBy,blades);
      float stepAt=fract((angle-turnBy+2.13*(radius-opening))*blades/TAU+0.5);
      float spacing=TAU/blades*radius;
      float aa=length(vec2(px,0.0021+0.011*focus));
      float seam=softTrace(min(stepAt,1.0-stepAt)*spacing,0.0031,aa);
      vec2 stockAt=turn(turnBy)*stopAt;
      float finishAt=grainField(stockAt,311.0)+grainField(stockAt,79.0)*0.37;
      float radial=clamp((radius-opening)/(0.597-opening),0.0,1.0);
      float shadow=(1.0-0.87*bell(stepAt*4.717))*(1.0-0.973*radial);
      float fold=0.093+0.791*bell((stepAt-0.83)*1.71);
      float tooth=0.011+0.039*fold*(1.0+0.37*finishAt);
      vec3 blueSteel=mix(pearl,violet,0.57);
      vec3 leaf=blueSteel*tooth*(0.39+0.719*window)*shadow;
      leaf+=pearl*(0.013+0.057*window)*seam+brass*(0.017+0.137*window)*softTrace(d,0.0027,aa);
      float rear=length(q-0.353*look);
      vec3 back=dark*0.003+jade*0.009*bell(rear*6.71);
      vec3 iris=mix(back,leaf,smoothstep(-aa,aa,d));
      vec3 normal=normalize(vec3(lens,sqrt(max(0.0,0.771-lr*lr))));
      vec3 ray=reflect(normalize(vec3(look,-1.0)),normal);
      vec2 boxAt=turn(0.497)*ray.xy;
      // A raking bank of workshop lights, split by the glass
      // coating. Retain negative space above the aperture.
      float height=0.611+0.039*m.y-0.21*boxAt.x*boxAt.x;
      float penumbra=0.011+2.07*aa;
      float panel=stripe(boxAt.y-height,0.047,penumbra);
      float bars=stripe(fract(3.91*boxAt.x+0.5)-0.5,0.39,penumbra*3.91);
      float rim=stripe(boxAt.y-height-0.117,0.011,0.019+penumbra);
      float span=bell((boxAt.x+0.137)*2.971);
      float edge=softTrace(boxAt.y-height+0.119,0.039,0.043+penumbra);
      float red=studioBox(ray,normalize(vec3(0.439,-0.491,0.93)),0.297,aa);
      float blue=studioBox(ray,normalize(vec3(-0.217,0.531,0.737)),0.257,aa);
      float glint=studioBox(ray,normalize(vec3(-0.17,0.357,0.433)),0.031,2.0*aa);
      float ghost=studioBox(ray,normalize(vec3(0.319,-0.417,0.517)),0.093,2.0*aa);
      float foot=softTrace(boxAt.y+0.71+0.079*boxAt.x,0.037,0.027+penumbra);
      vec3 face=iris+violet*red*0.053+jade*0.217*blue+pearl*glint*0.79;
      float glare=span*(panel*(0.031+0.619*bars)+rim*0.171);
      face+=mix(jade,pearl,0.579)*glare+brass*edge*span*0.17;
      face+=jade*foot*0.23*bell(3.31*boxAt.x)+violet*0.17*ghost;
      float annulus=softTrace(lr-0.491,0.012,aa);
      float wire=softTrace(lr-0.437,0.0023,aa);
      float lightLeak=bell((ray.y-0.31+ray.x*0.217)*2.93);
      float sweep=0.069+0.419*width;
      float arc=bell(rot.y/sweep)*smoothstep(0.0,0.391,rot.x);
      float track=0.137+0.873*lightLeak;
      face+=key*(0.017+0.119*window)*annulus*track;
      face+=jade*wire*track*(0.031+0.571*arc);
      face+=jade*arc*bell((lr-0.397)*7.13)*0.113;
      face+=brass*arc*softTrace(lr-0.383,0.0021,aa);
      face*=1.0-0.913*smoothstep(0.413,0.579,r);
      float glass=1.0-smoothstep(0.537,0.597,r);
      c=mix(c,level*face,glass);
      finish=mix(finish,glint+0.71*glare,glass);
    }
    float cap=0.147+0.917*glintZone(fn)*smoothstep(0.069,0.719,finish);
    float meter=luma709(c)/cap;
    return c*inversesqrt(1.0+meter*meter)+0.317*u_pal[0];
  }
`;