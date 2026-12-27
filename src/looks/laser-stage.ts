// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { FOUNDRY } from './foundry.js';
import { GLINT_ZONE } from './glint-zone.js';
import { DOLLY } from './dolly.js';
import { glsl } from './shared.js';

// Paired projectors in a dark hall. Project horizontal scan lines
// onto the real stage plane. Above it, intersect a fan of light with
// the moving haze. A second, broader return comes back off the deck.
export const LASER_GRID = FOUNDRY + GLINT_ZONE + DOLLY + glsl`
  float gridLine(float coord,float halfWidth,float pixel) {
    float d=fract(coord+0.5)-0.5;
    return softTrace(d,halfWidth,pixel)*(1.0-smoothstep(0.171,0.47,pixel));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float t=lightPhase(),travel=boundedTravel(1.29,1.083);
    vec2 m=lampOrbit(0.719+0.411*u_seed.z,t,travel);
    vec2 n=lampOrbit(0.137*u_seed.x,-t,travel);
    float aspect=u_resolution.x/u_resolution.y;
    float wide=smoothstep(1.791,4.117,aspect);
    float size=1.071+0.853*wide+0.016*m.y;
    float px=opticalPixel()/size;
    float screen=aspect/size;
    // Wider walls reveal the full trusses with an anamorphic lens.
    // Keep both edges on the negative even at full camera shift.
    float pan=0.227*(u_p.x-0.5);
    float gate=min(screen,1.731-2.0*abs(pan));
    float ratio=gate/screen;
    float offset=(pan+0.013*m.x)*min(1.0,screen);
    vec2 p=(fn-0.5)*vec2(gate,-1.0/size);
    p.y+=0.5+0.013*n.y+0.041*wide;
    p.x+=offset;
    float deck=smoothstep(0.587-0.67*px,0.59+0.67*px,p.y);
    vec2 st=vec2(0.5+0.563*p.x,p.y);
    vec3 negative=textureLod(u_material,st,log2(max(1.0,px*941.0))).rgb;
    vec3 haze=texture(u_lightField,fn).rgb-0.5;
    float air=exp2(dot(haze,vec3(3.41,2.219,1.793)));
    float jet=0.00061+u_p.w*0.0027;
    float cue=TAU*dolly(0.0,0.091);
    float spacing=0.071+0.151*u_p.y;
    float tail=0.071+0.719*u_p.z;
    float reach=0.317*gate;
    vec3 left=gel(u_pal[1]),right=gel(u_pal[2]),lamp=lampColour();
    vec3 tint=mix(left,right,smoothstep(-0.319,0.319,p.x));
    vec3 c=negative*(0.873+0.57*air)+tint*air*0.006;
    c+=air*(left*0.017+right*0.011)*(1.0-0.79*smoothstep(0.517,0.661,p.y))*bell((p.y-0.511+0.03*m.y)*6.17);
    float hot=0.0;
    // The back seam is at row 554. Intersect the deck only below
    // the lens horizon and suppress sub-pixel stripes at the back.
    if(deck>0.0){
      float h=max(0.031,p.y-0.543);
      float depth=0.046/h;
      float x=p.x*depth/spacing;
      float y=(depth-0.091)*2.051/spacing;
      float dx=length(vec2(ratio*depth/spacing,x/h));
      float dy=depth*2.051/(h*spacing);
      float across=gridLine(x,1.91*jet/spacing,0.83*px*dx);
      float rake=gridLine(y,2.31*jet/spacing,0.83*px*dy);
      float flow=0.57*x+1.19*y+u_seed.z;
      float pulse=bell((1.0-cos(flow-2.0*cue))/tail);
      float key=0.173+0.517*pulse+0.337*bell((depth-0.419+0.171*m.x)*9.3);
      float scuff=min(2.11,0.43+13.7*luma709(negative));
      float grid=0.719*across+1.19*rake;
      vec3 stripe=tint*grid*key+lamp*across*rake*0.71*key;
      float pool=bell((depth-0.317+0.131*m.x)*6.3);
      c+=deck*scuff*(stripe+tint*0.053*pool);
      hot+=grid*key*deck;
    }
    for(int i=0;i<2;i++){
      float side=2.0*float(i)-1.0;
      vec3 beam=i==0?left:right;
      vec2 source=vec2(side*reach,0.567);
      vec2 q=vec2((source.x-p.x)*side,source.y-p.y);
      vec2 reflected=vec2(q.x,source.y+p.y-1.178);
      vec2 ray=mix(q,reflected,deck);
      float r=max(0.00001,length(ray));
      float angle=atan(ray.x,ray.y+0.000001);
      float axis=0.521+0.471*m.x+0.113*side*n.y+0.211*wide;
      float spread=(0.049+0.113*u_p.y)*(1.139-0.379*u_complexity);
      float u=(angle-axis)/spread;
      float valid=(1.0-smoothstep(4.89,6.371,abs(u)))*smoothstep(0.0,0.009,ray.y);
      float sig=px*0.79+deck*(0.00177+0.017*r);
      float distancePerRay=spread*r;
      float scale=max(0.0001,distancePerRay);
      float line=gridLine(u,jet/scale,sig/scale);
      // At a distance of less than a pixel between rays, integrate
      // the energy of one angular period into a single soft fan.
      float aperture=min(1.0,1.77245*jet/scale);
      line+=aperture*smoothstep(0.171,0.47,sig/scale);
      float pulse=bell((1.0-cos(0.617*u-0.419*side+cue+1.39*r))/tail);
      float strength=0.173+0.819*pulse;
      float smoke=air*exp(-r*0.871);
      float floorLight=0.29+0.917*luma709(negative);
      float through=mix(smoke,floorLight,deck);
      vec3 colour=mix(beam,lamp,pulse*0.231);
      vec2 pupil=q/vec2(ratio,1.0);
      vec2 box=abs(pupil+vec2(0.0,0.0019))-vec2(0.033,0.0147);
      float d=length(max(box,vec2(0.0)))+min(0.0,max(box.x,box.y))-0.0021;
      float feet=max(abs(abs(pupil.x)-0.023)-0.0037,abs(q.y+0.019)-0.003);
      float body=1.0-smoothstep(-px,px,min(d,feet));
      float rim=softTrace(d+0.001,0.00091,px);
      float vent=gridLine(abs(pupil.x)/0.0041,0.137,px/0.0041);
      float vents=vent*smoothstep(0.014,0.021,abs(pupil.x))*bell(q.y*107.0);
      float shadow=spot(vec2(pupil.x*19.0,(q.y+0.022)*119.0));
      float lip=0.017+0.217*smoothstep(0.007,0.017,q.y);
      vec3 rig=mix(beam,lamp,0.371)*(0.004+0.019*vents+rim*lip);
      c=mix(c*(1.0-0.813*shadow),rig,body);
      c+=colour*valid*through*strength*(0.917*line+0.079);
      hot+=valid*strength*line*through;
      // The projector aperture and its soft vertical reflection.
      float beamSpot=spot(pupil/vec2(0.014,0.013));
      float flash=softTrace(q.y,0.00157,px)*bell(q.x*3.17);
      float nucleus=softTrace(length(pupil),0.0041,px);
      float streak=bell(q.x/(0.027+0.091*abs(q.y)))*bell(q.y*5.39);
      float gain=0.571+0.39*side*n.x;
      c+=beam*gain*(0.19*flash+1.379*beamSpot+0.271*deck*streak);
      c+=lamp*2.137*nucleus;
      c+=beam*air*0.127*gain*spot(q*8.13);
      hot+=nucleus+gain*beamSpot;
    }
    float stop=0.127+glintZone(fn)*0.87*smoothstep(0.231,0.917,hot);
    float meter=luma709(c)/stop;
    return u_pal[0]*0.317+c*inversesqrt(1.0+meter*meter);
  }
`;