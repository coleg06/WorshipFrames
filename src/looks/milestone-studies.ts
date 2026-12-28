// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { BOUNDED_LIGHT } from './light-motion.js';
import { STILL_LIFE } from './still-life.js';

// Free-standing battens down the sides of the stage. The light level
// travels up each diffuser. The housing and its foot never move.
export const LED_RAILS = STILL_LIFE + BOUNDED_LIGHT + glsl`
  float boxDist(vec2 p,vec2 radius){
    vec2 q=abs(p)-radius;
    return min(max(q.x,q.y),0.0)+length(max(q,0.0));
  }
  float railGate(float d,float footprint){
    return 1.0-smoothstep(-footprint,footprint,d);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float ratio=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.813,4.71,ratio);
    float lens=max(1.0,ratio*941.0/1672.0);
    vec2 p=camera(fn,vec2(0.5,0.239+0.079*wide),vec2(836,716),lens);
    vec3 plate=negativeAt(p,plateFootprint(lens));
    vec2 stage=vec2(p.x-836.0,716.0-p.y)/941.0;
    float floorLight=luma709(plate);
    float aa=opticalPixel()/lens;
    float deck=smoothstep(712.0-941.0*aa,719.0+941.0*aa,p.y);
    float scale=clamp(ratio/1.697,0.287,1.0);
    // Frame the front pair first. Reserve room above every end cap
    // and to the sides for both the outward rake and the foot.
    float front=0.137*(1.0-0.541*wide);
    float height=min(mix(0.371,0.793,scale),(0.697-0.079*wide)/lens+front-0.0231);
    float profile=min(0.529+0.471*scale,0.217+0.783*height/0.771);
    float slant=(0.191+0.171*wide)*scale;
    float limit=0.5*ratio/lens-0.034*profile;
    float pitchTop=limit*(0.791+0.199*(u_p.x-0.44)/0.43);
    float span=pitchTop-slant*height;
    float time=lightPhase();
    float travel=boundedTravel(1.107,1.093);
    vec3 cyan=gel(u_pal[1]),rose=gel(u_pal[2]),ivory=gel(u_pal[3]);
    vec3 fog=texture(u_lightField,fn).rgb-0.5;
    float medium=exp2(dot(fog,vec3(2.49,1.613,0.719)));
    float beam=0.5+0.5*swingAt(0.31*u_seed.x,time,travel);
    float haze=bell((stage.y-0.117)*4.33);
    float chip=grainField(stage*vec2(0.14,1.0),279.31);
    float scuff=grainField(stage*vec2(0.29,2.73),63.17);
    float grit=0.913*chip+scuff+clamp(floorLight*18.31-0.39,-0.31,1.173);
    vec3 house=mix(cyan,rose,smoothstep(-0.59,0.59,stage.x/scale));
    vec3 c=plate*mix(vec3(0.471),house,0.451)+u_pal[0]*0.213;
    c+=house*(0.006+(1.0-deck)*(0.013+0.013*beam)*haze*medium);
    float cheek=abs(stage.x);
    vec3 lamps=vec3(0.0);
    vec3 hot=vec3(0.0);
    for(int i=0;i<8;i++){
      float j=float(7-i);
      float depth=1.0/(1.0+0.389*j);
      float foot=0.0231-front*depth;
      float y=stage.y-foot;
      float flip=1.0-smoothstep(-aa,aa,y);
      float below=max(-y,0.0);
      // The scratched lacquer softens the virtual image and breaks
      // its brightness. Keep the mirror line straight on the deck.
      float rough=0.139*below;
      float gloss=flip*(0.237+0.181*tanh(grit*1.73))/(1.0+9.31*below);
      float reflectance=1.0-flip+gloss;
      vec2 v=vec2(cheek,abs(y))/depth;
      vec2 q=vec2((v.x-span-slant*v.y)/profile,v.y);
      float pixel=length(vec2(aa,0.517*rough))/(depth*profile);
      float ring=(0.647+0.63*u_complexity)*j+0.29*u_seed.y;
      float cue=swingAt(ring,time,travel);
      float reply=swingAt(ring+2.13,-time,travel);
      float arc=swingAt(0.519*j-1.137+0.17*u_seed.w,time,travel);
      float line=0.487+u_p.z*(1.37*cue+0.723*reply);
      float t=q.y/height;
      float edge=bell((t-line)*5.11);
      float level=0.21+0.53*(1.0-smoothstep(line-0.053,line+0.33,t))+0.671*edge;
      float chase=0.5+0.478*swingAt(0.91*ring+0.131*u_seed.z,time,travel);
      float drive=(0.317+0.683*smoothstep(-1.13,1.13,arc))*(0.751+0.319*chase);
      float hue=smoothstep(-1.0,1.0,0.97*stage.x/scale+0.53*reply-0.49*cue);
      vec3 tint=gel(mix(cyan,rose,hue*hue*(3.0-2.0*hue)));
      float distanceToStrip=length(vec2(q.x,max(0.0,abs(q.y-0.5*height)-0.47*height)));
      float aura=0.167*bell(distanceToStrip*21.79)+0.049*bell(distanceToStrip*6.79);
      float key=bell((distanceToStrip-0.011)*91.3);
      aura+=0.057*key;
      float fogGlow=aura*(0.371+0.673*medium)*drive*level;
      float pool=spot(vec2(v.x-span,y*4.97)/0.11);
      vec2 heel=vec2((v.x-span)/profile,v.y/profile);
      float shadow=spot(vec2(heel.x,heel.y*4.97)/0.079);
      float contact=railGate(boxDist(heel-vec2(0,0.008),vec2(0.047,0.006))-0.002,pixel);
      c*=1.0-0.919*shadow;
      float spill=deck*pool*drive*(0.017+1.579*floorLight);
      vec3 rim=tint*(spill+fogGlow*reflectance)*(1.0-0.873*shadow);
      if(distanceToStrip<0.113+pixel){
        // Black alloy case, bright bezel, opal diffuser and rubber feet.
        float shell=boxDist(vec2(q.x,q.y-height*0.5),vec2(0.020,0.5*height-0.002))-0.002;
        float caseAlpha=railGate(shell,pixel);
        float polished=bell((q.x+0.0197)/length(vec2(0.0011,pixel)));
        float recess=bell((q.x-0.0149)/length(vec2(0.0013,pixel)));
        float cut=0.013*(1.0+sin((q.x-0.0137)*577.0))*exp(-pixel*277.0);
        vec3 metal=tint*(0.011+cut+0.137*polished+0.179*recess)*caseAlpha;
        float pin=spot(vec2((q.x+0.017)/0.0019,(q.y-height*0.977)/0.003));
        metal+=vec3(0.109)*pin*(1.0-smoothstep(0.001,0.003,pixel));
        float race=0.902;
        float gap=0.031+0.183*u_p.w;
        float pitch=u_p.y;
        float x=(t-0.048)*pitch/race;
        float blur=pixel*pitch/(height*race);
        float inset=abs(fract(x)-0.5)-0.5+gap;
        float xEnd=smoothstep(0.0057,0.0113,abs(q.x));
        float segment=railGate(inset+0.061*xEnd,0.053+blur);
        segment=mix(segment,1.0-gap*2.0,smoothstep(0.19,0.49,blur));
        float core=railGate(boxDist(vec2(q.x,q.y-0.499*height),vec2(0.0107,height*0.451)),pixel);
        float strip=0.179+0.821*bell(q.x/0.0067);
        float power=core*drive*level*(0.051+0.799*segment)*strip/(1.0+flip*pixel*27.1);
        float cap=railGate(boxDist(vec2(q.x,heel.y-0.029),vec2(0.029,0.013))-0.002,pixel);
        vec2 lid=vec2(q.x,(height-q.y)/profile);
        float tip=railGate(boxDist(lid-vec2(0,0.009),vec2(0.022,0.007))-0.002,pixel);
        float seal=bell((lid.y-0.0121)/length(vec2(0.0017,pixel)));
        vec3 crown=mix(tint,vec3(1.0),0.217)*(0.027+0.171*seal);
        float occlusion=max(max(cap,contact),max(caseAlpha,tip));
        float chamfer=bell((heel.y-0.013)/length(vec2(0.0017,pixel)));
        float stop=1.0-smoothstep(0.035,0.051,abs(heel.x));
        float bolt=spot(vec2(abs(q.x)-0.0213,heel.y-0.031)/0.0037);
        vec3 base=tint*(0.006+0.039*chamfer+0.073*bolt)*(0.731*cap+0.619*contact);
        base+=mix(tint,vec3(1),0.173)*(0.013+0.139*drive)*chamfer*stop;
        vec3 alloy=mix(mix(metal,base,max(contact,cap)),crown,tip);
        c=mix(c,alloy,occlusion*reflectance);
        vec3 pearl=mix(tint,mix(ivory,vec3(1.0),0.713),0.017+0.327*edge*strip);
        lamps=lamps*(1.0-occlusion*reflectance)+reflectance*power*pearl*2.37;
        // A strip of dies under opal glass. Integrate the narrow
        // hot centre of each cell over the camera footprint.
        float width=length(vec2(0.0041,0.613*pixel));
        float filament=bell(q.x/width)*(0.0041/width);
        float light=filament*drive*core*segment*(0.163+0.57*level+0.361*edge);
        vec3 centre=mix(tint,mix(ivory,vec3(1),0.857),0.381+0.377*edge);
        float cutoff=smoothstep(0.241,0.319,abs(fn.x-0.5));
        float nearLight=smoothstep(0.379,0.791,depth)*(0.089+0.911*scale*scale)*cutoff;
        hot=hot*(1.0-occlusion*reflectance)+(1.0-flip)*nearLight*light*centre;
      }
      c+=rim;
    }
    float wing=abs(fn.x-0.5)*(0.761+0.11*scale);
    float top=abs(fn.y-0.5)*1.071;
    float ends=smoothstep(0.347,0.507,max(wing,top));
    float exposure=0.137+ends*ends*0.941;
    float meter=luma709(c+lamps)/exposure;
    return (c+lamps)*inversesqrt(1.0+meter*meter)+hot;
  }
`;
