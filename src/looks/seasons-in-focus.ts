// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// A close lens, two exposures. Keep the foreground registered to the
// glass and petals. The moving light is projected in the scene, not
// attached to the screen. Panoramas continue only the unfocused side.
const LENS_PRINT = STILL_LIFE + BOUNDED_LIGHT + glsl`
  vec3 closeGate(vec2 fn,bool right) {
    float aspect=u_resolution.x/u_resolution.y;
    float tall=1.0-smoothstep(0.59,1.13,aspect);
    float h=right?929.0:929.0-77.0*tall,w=h*aspect;
    float left=right?min(1306.0-w*0.53,1666.0-w):max(6.0,311.0-w*0.461);
    return vec3(left+fn.x*w,6.0+h*(1.0-fn.y),max(1.0,h*filmPixel()));
  }
  vec3 distantLight(vec2 p,float footprint,bool right){
    float off=right?-p.x:p.x-1672.0;
    // The lamp sits against the left edge of the negative. As the gate
    // opens past it, use the cloth below it as the wing. Take the whole
    // bulb out of frame before revealing the back of the set.
    if(right){
      if(off<=-563.0)return negativeAt(p,footprint);
      float wing=smoothstep(1.773,1.951,u_resolution.x/u_resolution.y);
      float tail=max(0.0,off+563.0);
      float pitch=tail/(1.0+tail/1313.0);
      vec2 cloth=vec2(219.0+0.47*pitch,269.0+0.57*p.y+0.09*pitch);
      vec3 skirt=negativeAt(cloth,max(footprint,31.0))*exp(-0.00043*tail);
      float curtain=smoothstep(-563.0,-349.0,off);
      // Carry the lamp only as far as its defocused blur at small crops.
      vec3 base=negativeAt(p,footprint);
      return mix(base,skirt,mix(smoothstep(-41.0,139.0,off),curtain,wing));
    }
    if(off<=0.0)return negativeAt(p,footprint);
    float reach=off/(1.0+off/649.0);
    float y=p.y+reach*(0.117+0.073*sin(0.005*p.y))*(1.0-p.y/941.0);
    float inset=0.741*reach;
    vec2 sampleAt=vec2(1672.0-inset,y);
    float lod=log2(max(footprint,1.0+min(57.0,off*0.19)));
    vec3 soft=textureLod(u_material,sampleAt/vec2(1672.0,941.0),lod).rgb;
    return soft*exp(-0.00049*off);
  }
  vec2 movingLamp(float t,float phase,float span) {
    return vec2(swingAt(phase,t,span),swingAt(phase+1.571,t,span));
  }
  vec3 contactPrint(vec3 source,vec2 fn){
    vec3 positive=max(vec3(0.0),source);
    float y=luma709(positive);
    vec3 print=mix(vec3(y),positive,u_p.w);
    float d=length((fn-0.5)*vec2(0.729,1.413));
    float outside=smoothstep(0.29,0.817,d);
    float reserve=0.171+0.241*outside*outside;
    float above=max(0.0,y-0.017);
    // The darkest tones keep the full toe of the original exposure.
    float density=above/reserve;
    // Preserve a gentle slope on the high end. The varnish and folds
    // in a backlit flower should retain contrast even at a close crop.
    float top=max(print.r,max(print.g,print.b));
    float bottom=min(print.r,min(print.g,print.b));
    // Roll bright reflections towards the colour of the illuminant.
    // Compress all channels by one factor to keep the hue of the cloth.
    float gain=inversesqrt(1.0+density*density);
    float headroom=1.0-0.51*smoothstep(0.63,1.57,top*gain);
    float saturation=min(headroom,0.993*y/max(0.00001,y-bottom));
    return max(vec3(0.0),mix(vec3(y),print,saturation))*gain;
  }
`;

// Reflected light in a mercury glass ornament. Aim the lamps in 3D
// and evaluate them in the reflected view direction. The reflected
// window is broader than the two practicals near its edges.
export const VELVET_BOKEH = LENS_PRINT + glsl`
  float reflectedLamp(vec3 ray,vec3 source,float cone,float pixel) {
    float width=cone*cone+pixel*pixel;
    vec3 offset=ray-normalize(source);
    return cone*cone/width*exp(-dot(offset,offset)/width);
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec3 gate=closeGate(fn,true);
    vec2 p=gate.xy;
    vec3 plate=distantLight(p,gate.z,true);
    float t=lightPhase(),span=boundedTravel(1.629,1.037);
    vec2 m=movingLamp(t,u_seed.z+0.713,span);
    vec2 n=movingLamp(2.0*t,1.179+u_seed.y,span);
    float flow=u_p.y,breath=u_p.z,size=u_p.x;
    float driftBy=m.x*flow;
    vec3 ruby=mix(vec3(1.0,0.039,0.023),gel(u_pal[1]),0.391);
    vec3 green=mix(vec3(0.261,0.457,0.141),gel(u_pal[2]),0.219);
    vec3 gold=mix(vec3(1.0,0.569,0.191),gel(u_pal[3]),0.251);
    float bulb=0.61+0.37*m.y;
    float fire=0.59+0.39*n.x;
    // Light returns from the distant arched windows and out-of-focus
    // evergreen. Follow the luminance of the plate to occlude the lights
    // where the needles and ribbon cross the glass.
    float window=spot((p-vec2(1157.0,241.0))/vec2(211.0,217.0));
    float pine=spot((p-vec2(1147.0,71.0))/vec2(399.0,127.0));
    float shaft=bell((p.x+0.43*p.y-677.0-2371.0*driftBy-93.0*n.y)/(391.0*size));
    float ground=1.0-smoothstep(631.0,1193.0,p.x);
    float mask=spot((p-vec2(1371.0,599.0))/vec2(397.0,371.0));
    float broad=0.5+0.461*n.y;
    float ambient=1.137+breath*(window*(3.123*broad-1.317)+0.917*mask*m.x);
    float velvet=mix(1.0,0.591+(0.731+1.721*breath)*shaft,ground);
    ambient*=velvet;
    float glow=spot((p-vec2(53.0+417.0*driftBy,41.0-63.0*m.y))/vec2(243.0,139.0)/size);
    float tie=spot((p-vec2(1301.0,391.0))/vec2(95.0,317.0));
    float pool=spot((p-vec2(1437.0,381.0))/vec2(379.0,479.0));
    vec3 c=plate*max(0.331,ambient);
    // On wide walls let the other end of the velvet catch the same
    // golden practical, far out of focus. Keep its centre off screen.
    float stage=smoothstep(1.81,3.91,u_resolution.x/u_resolution.y);
    float spill=spot((fn-vec2(-0.027,1.17+0.29*driftBy))*vec2(5.1,3.19)/size);
    c+=gold*spill*stage*(0.019+0.071*bulb);
    if(p.x<0.0){
      // A raking light picks up two long folds in the left wing.
      float u=fn.x-0.117*fn.y+0.029*m.x;
      float left=1.0-smoothstep(-593.0,0.0,p.x);
      float folds=bell((u-0.113)*19.43)+0.531*bell((u-0.179)*25.7);
      c+=ruby*folds*left*(0.009+0.043*bulb)*bell((fn.y-0.191)*1.87);
    }
    c+=plate*(gold*window*bulb*0.371+green*pine*(0.731+0.47*n.x));
    c+=ruby*(0.0037+ground*shaft*(0.017+0.081*bulb));
    c+=gold*glow*plate.r*(0.217+0.917*fire);
    c+=gold*plate.r*window*bulb*0.911;
    // Vary the fill on the needle tips and the ribbon's fine folds
    // with the bauble reflections. The cloth itself stays in shadow.
    float fill=0.319+1.362*u_complexity;
    c+=plate*(0.711*mask+(0.571*tie+0.391*pine)*fill);
    c+=green*pool*0.0061*(1.0+0.719*m.y);
    // Roll across the pile of the velvet from a distant lamp.
    float cloth=bell((p.x-0.413*p.y-1393.0+413.0*driftBy)/(91.0*size));
    c+=ruby*cloth*plate.r*(0.191+fire*0.39);
    vec2 q=(p-vec2(1306.0,599.0))/vec2(130.0,-130.0);
    float r2=dot(q,q);
    if(r2<1.0){
      vec3 normal=vec3(q,sqrt(max(0.0,1.0-r2)));
      vec3 ray=reflect(vec3(0,0,-1),normal);
      vec3 tall=vec3(-0.701+0.173*driftBy,0.23+0.089*n.x,0.671);
      // Swing the source itself around the bauble. Changing just its
      // distance would leave the normalized reflection nearly stationary.
      vec3 candle=vec3(-0.949,0.21+flow*0.561*m.y,-0.17);
      candle.xz=turn(1.573*driftBy+0.081*n.x)*candle.xz;
      vec3 pin=vec3(0.969,-0.099+0.093*n.y,0.213);
      pin.xz=turn(-0.937*driftBy-0.061*n.x)*pin.xz;
      float cone=gate.z*0.019;
      float sky=reflectedLamp(ray,tall,0.411*size,cone);
      float key=reflectedLamp(ray,candle,0.189*size,cone);
      float warm=reflectedLamp(ray,pin,0.219*size,cone);
      float hot=reflectedLamp(ray,candle,0.069*size,cone);
      float coat=1.0-smoothstep(0.839,1.0,r2);
      float silver=0.39+0.61*smoothstep(0.017,0.231,plate.r);
      float pulse=0.631+1.713*breath*bulb;
      c+=coat*plate*(sky*pulse+key*(1.17+1.39*breath*fire)+warm*bulb*1.31);
      c+=coat*silver*(gold*(0.279*key+1.371*hot*u_complexity)*fire+0.217*mix(ruby,vec3(1.0,0.781,0.519),0.457)*warm*bulb);
    }
    return contactPrint(c,fn);
  }
`;

// Backlit garden. Let a branch outside the frame cross the sun. The
// near leaves cut a sharper shadow than the mist in the distant valley.
// A narrow strip of light travels down the curved, translucent petals.
export const EASTER_GLOW = LENS_PRINT + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec3 gate=closeGate(fn,false);
    vec2 p=gate.xy;
    vec3 plate=distantLight(p,gate.z,false);
    float t=lightPhase(),span=boundedTravel(1.539,1.049);
    float size=u_p.x,flow=u_p.y,breath=u_p.z;
    vec2 m=movingLamp(t,u_seed.w+0.413,span);
    vec2 n=movingLamp(2.0*t,u_seed.x+0.91,span);
    vec3 dawn=mix(vec3(1.0,0.529,0.191),gel(u_pal[3]),0.237);
    vec3 shade=mix(vec3(0.187,0.211,0.479),gel(u_pal[1]),0.237);
    vec3 rose=mix(vec3(1.0,0.259,0.179),gel(u_pal[2]),0.341);
    vec2 q=p-vec2(171.0,19.0);
    float rim=0.57+0.391*m.x;
    float flare=spot(q/vec2(371,279)/size);
    float axis=q.x-0.517*q.y;
    float beam=bell((axis-1271.0*flow*m.y)/(139.0*size));
    float upper=1.0-smoothstep(270.0,591.0,p.y);
    vec2 glen=p/941.0;
    vec2 wind=vec2(glen.x*1.731,glen.y*4.311)/(size+0.211);
    vec2 air=wind+u_seed.zw+vec2(2.191*m.x,0.79*n.y)*flow;
    float mist=brush(air)+(0.157+0.466*u_complexity)*brush(2.391*air+vec2(1.39,0.71)*n*flow);
    float distanceFog=bell((p.y-259.0+0.119*p.x+479.0*flow*n.y+47.0*mist)/(151.0*size));
    float horizon=0.531+breath*(0.671*mist+1.119*distanceFog+0.617*m.y);
    float leaves=brush(vec2(0.0071*axis+0.43*n.x,p.y*0.00137+0.19*m.x)+u_seed.xy);
    // A gap in the canopy travels past the flower. The brightest
    // petals move into the penumbra before the valley clears.
    float line=axis-931.0*flow*m.x+(27.0+104.0*u_complexity)*leaves;
    float key=smoothstep(-101.0*size,97.0*size,line+171.0);
    float glint=bell((line+101.0)/(51.0*size));
    // Meter the near bank as one continuous exposure. Blending
    // two grades on the outline of the flower paints a dark fringe
    // on the half-covered pixels between each petal and the sky.
    vec2 bank=(p-vec2(231.0,673.0))/vec2(457.0,329.0);
    float foreground=1.0-smoothstep(0.737,1.517,length(bank));
    vec3 soft=negativeAt(p,max(4.0,gate.z));
    float transmission=smoothstep(0.071,0.57,plate.r);
    float veins=max(0.0,plate.r-soft.r)*smoothstep(0.19,0.34,soft.r);
    // The flower fills most of the portrait crop. Rate it for its own
    // white point. A long, nearly linear scale preserves the difference
    // between individual veins, shadows and the thin translucent edges.
    float aspect=u_resolution.x/u_resolution.y;
    float edge=1.0-smoothstep(0.071,0.237,fn.x);
    float wide=smoothstep(0.79,1.919,aspect);
    float latitude=0.287+0.103*wide+0.169*edge;
    float sun=0.601+breath*(0.537*key+0.517*glint+0.157*rim);
    vec3 bloom=plate*sun;
    bloom+=dawn*transmission*(0.031+0.113*glint);
    float airLight=exp2(1.07*mist)*distanceFog*breath;
    bloom+=dawn*(0.057*beam+veins*(0.213+0.413*u_complexity)*glint);
    bloom*=latitude;
    bloom+=rose*airLight*0.037+shade*0.013;
    float light=luma709(bloom);
    float tint=0.717+0.313*(u_p.w-1.0);
    vec3 exposed=max(vec3(0),mix(vec3(light),bloom,tint));
    float peak=0.169+0.073*wide+0.153*edge;
    float density=light/peak;
    exposed*=inversesqrt(sqrt(1.0+density*density*density*density));
    // A thin curl transmits the sun past the diffuse white point.
    // Only warm, translucent highlights in the source can light up.
    float ridge=smoothstep(0.697,0.993,plate.r)*smoothstep(0.097,0.419,plate.r-plate.b);
    float ray=0.371+0.417*key+0.237*glint;
    exposed+=dawn*ridge*ray*(0.031+0.093*u_complexity);
    // Keep the sky rich at the top, then let the foreground leaves
    // interrupt the glow as the light moves across the valley.
    vec3 sky=plate*max(0.217,horizon);
    float through=smoothstep(0.031,0.291,plate.r);
    sky+=dawn*flare*(0.037+0.217*upper*rim+0.037*beam)*(0.237+0.763*through);
    float hazeLayer=distanceFog*exp2(1.417*mist)*breath;
    sky+=rose*hazeLayer*(0.023+0.079*rim);
    sky+=shade*(0.0031+0.0071*mist*mist);
    sky+=dawn*beam*bell(q.y/531.0)*(0.017+0.217*breath*rim);
    float y=luma709(sky);
    float top=smoothstep(0.651,0.997,fn.y);
    float room=0.153+0.729*top*top;
    float gain=0.719+0.251*u_p.w;
    float haze=y/room;
    vec3 distant=max(vec3(0.0),mix(vec3(y),sky,gain))*inversesqrt(1.0+haze*haze);
    return mix(distant,exposed,foreground);
  }
`;
