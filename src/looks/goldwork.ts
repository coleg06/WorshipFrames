// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import { glsl } from './shared.js';
import { STILL_LIFE } from './still-life.js';
import { BOUNDED_LIGHT } from './light-motion.js';

// Metalwork under moving light. Fix the lens on the object. Project a
// broad window on the room and a much narrower strip on the raised work.
// The marks on the brass and individual twists of thread break up the
// highlight. No screen-space noise or displacement of the artwork.
const GOLDWORK = STILL_LIFE + BOUNDED_LIGHT + glsl`
  vec3 workGate(vec2 fn,bool dial){
    float ar=u_resolution.x/u_resolution.y;
    float h=max(dial?883.0:918.0,(dial?657.0:697.0)/ar);
    float w=ar*h;
    float left=min((dial?1332.0:1284.0)-0.5*w,(dial?1661.0:1619.0)-w);
    float top=dial?43.0:461.0-h*0.5;
    return vec3(left+w*fn.x,top+h*(1.0-fn.y),max(1.0,h*filmPixel()));
  }
  vec3 mount(vec3 gate,bool dial) {
    // Roll the top and bottom of an extra-tall crop gently out of focus.
    // The brass and the raised seam stay at the original lens scale.
    vec2 p=gate.xy;
    float over=max(0.0,p.y-836.0);
    float under=max(0.0,83.0-p.y);
    p.y+=under*under/(79.0+under)-over*over/(99.0+over);
    float loss=under+over;
    float footprint=max(gate.z,1.0+min(0.127*loss,47.0));
    vec3 plate=negativeAt(p,footprint);
    if(p.x<251.0){
      float distance=251.0-p.x;
      float y=p.y;
      // Sample unoccupied fabric or stone in a series of receding bays.
      // Only the dark edges of two adjacent bays overlap. The original
      // column and the embroidery stay on the right side of the frame.
      float pitch=dial?1497.0:1091.0;
      float x=distance/pitch;
      if(!dial)x+=0.137*(sin(x*2.79+0.271)-sin(0.271));
      float bay=floor(x),u=fract(x);
      float slope=sin(2.319*bay+1.313);
      float focus=footprint+1.731+distance*0.00117;
      vec2 sampleAt;
      if(dial){
        float offset=(u-0.573-0.039*slope)*589.0;
        float high=y*(0.81-0.091*slope)+61.0+37.0*slope;
        sampleAt=vec2(min(1023.0,851.0-offset),high);
      }else{
        // Cross each fold in one direction. A reflected texture would
        // make a conspicuous cusp at the centre of every curtain.
        float bias=sin(2.113*bay+1.93);
        float sweep=u+0.091*bias*sin(TAU*u);
        float skew=0.139*(y-419.0)*slope;
        sampleAt=vec2(917.0-sweep*(649.0+71.0*slope)+skew,
                      111.0+0.731*y+93.0*cos(bay*2.33));
      }
      float faded=exp(-0.00013*distance);
      float smoothEdge=smoothstep(0.0,0.271,min(u,1.0-u));
      vec3 end=negativeAt(vec2(183.0+93.0*sin(4.19*x),y),focus+19.0);
      vec3 room=negativeAt(sampleAt,focus);
      room*=dial?1.911+0.311*slope:0.971+0.189*slope;
      vec3 wing=mix(end,room,smoothEdge)*faded;
      plate=mix(plate,wing,smoothstep(0.0,229.0,distance));
    }
    return plate*exp(-loss*0.0037);
  }
  vec2 highWindow(float phase,float t,float span) {
    return vec2(swingAt(phase,t,span),swingAt(phase+1.571,t,span));
  }
  vec3 patina(vec3 c,vec2 fn,float relief,bool dial){
    // Keep the glints above the body of the metal. Allow a longer
    // shoulder off the line of type, especially for the wider crops.
    float y=luma709(c);
    float r=length((fn-0.5)*vec2(0.961,1.391));
    float corner=smoothstep(0.28,0.89,r);
    // The top threads and raised cuts must be able to escape the
    // diffuse shoulder. Meter them against the unlit surface so a
    // bright moving lamp cannot erase the underlying texture.
    float polish=smoothstep(dial?0.199:0.427,0.97,relief);
    float limit=(dial?0.107+0.227*relief:0.079+0.169*relief);
    limit+=0.691*polish*polish+0.213*corner*corner;
    float roll=max(0.0,(y-0.017)/limit);
    vec3 light=c*inversesqrt(1.0+roll*roll);
    float crest=smoothstep(0.39,1.29,peak3(light));
    return mix(light,vec3(luma709(light)),0.391*crest);
  }
`;

// The polished outer limb of the dial catches a sweeping reflection.
// A second, less directional source reads the fretwork inside the rim.
export const CATHEDRAL_ASTROLABE = GOLDWORK + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec3 gate=workGate(fn,true);
    vec3 plate=mount(gate,true);
    float t=lightPhase(),span=boundedTravel(1.451,1.071);
    vec2 m=highWindow(u_seed.z+0.561,t,span);
    vec2 n=highWindow(u_seed.y+1.717,-t,span);
    vec3 wall=gel(u_pal[1]),bounce=gel(u_pal[2]);
    vec3 daylight=mix(vec3(1.0,0.839,0.537),gel(u_pal[3]),0.431);
    vec2 q=(gate.xy-vec2(1332.0,508.0))/285.0;
    float r=length(q);
    vec2 radial=q/max(0.01,r);
    float shaft=q.x+0.531*q.y-0.991*m.x;
    float wash=bell(shaft*1.71);
    float returnLight=bell((shaft+1.39)*0.89);
    float offAxis=bell((shaft-0.319)*2.67);
    float rim=bell((r-0.927)*12.7);
    float depth=0.5*(u_p.x-1.0);
    float width=0.041+7.13*u_p.y;
    float key=0.47+0.29*n.y+0.21*m.y;
    float band=q.x-0.773*q.y-1.171*n.x;
    float direct=bell(band/(3.17*width));
    float engraving=bell((band+0.371)/width)*depth;
    float brass=smoothstep(0.011,0.249,plate.r);
    vec3 metal=plate*(0.517+0.391*key+0.531*wash+0.327*returnLight);
    metal+=plate*daylight*(direct+0.531*engraving)*(0.71+1.47*u_p.z);
    metal+=plate*bounce*(0.33+0.521*u_complexity)*offAxis;
    float turn=1.209*m.y-0.717;
    vec2 lamp=vec2(sin(turn),-cos(turn));
    float parallel=dot(lamp,radial);
    float crosswise=dot(lamp,vec2(-radial.y,radial.x));
    float lit=0.31+0.69*smoothstep(-0.39,0.76,parallel);
    float spec=bell(crosswise/width)+0.319*bell((crosswise+0.197)/(width*1.74));
    float arc=lit*spec*rim;
    float teeth=bell((crosswise-0.117)/width)*lit;
    float arcLight=arc*(1.3+7.51*u_p.w)+teeth*(0.29+0.93*depth)*u_p.z;
    metal+=daylight*plate.r*arcLight*brass;
    // Lens scatter follows the limb. The broad pool from the clerestory
    // continues past the quiet side of the negative on panoramic walls.
    float bloom=rim*lit*bell(crosswise*2.317)*(1.0-smoothstep(0.94,1.0,r));
    vec2 air=fn-vec2(0.09+0.19*m.x,1.13);
    float high=spot(air*vec2(3.71,3.57));
    float pane=0.5+0.5*cos(31.0*(air.x+0.179*air.y+0.039*n.x));
    float shadow=bell((fn.x-0.297-0.18*fn.y+0.071*n.y)*7.31);
    vec3 c=roomLight(metal,0.433);
    c+=wall*(0.0017+high*(0.019+0.029*pane)+shadow*0.0091*(1.0+0.61*n.x));
    float wide=smoothstep(1.83,3.91,u_resolution.x/u_resolution.y);
    if(wide>0.0){
      float lens=fn.x+0.117*fn.y-0.127*m.y;
      float spill=bell((lens-0.433)*5.71);
      float shafts=0.193+0.413*key+0.293*pane;
      c+=wide*plate.r*wall*spill*shafts*4.311*(1.0-smoothstep(0.47,0.71,fn.x));
    }
    c+=daylight*(0.029*plate.r*u_complexity*returnLight+0.029*bloom*u_p.w);
    return patina(c,fn,luma709(plate),true);
  }
`;

// Moving side light catches the spun gold and the velvet nap at
// different angles. Use the source luminance for the local relief so
// stray fibres stay with their stitches as the window sweeps by.
export const TRINITY = GOLDWORK + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec3 gate=workGate(fn,false);
    vec3 plate=mount(gate,false);
    vec2 p=gate.xy;
    float t=lightPhase(),span=boundedTravel(1.279,1.059);
    vec2 m=highWindow(u_seed.y+1.39,t,span);
    vec2 n=highWindow(u_seed.z+0.73,-t,span);
    float sweep=0.411+0.831*u_p.x;
    float opening=0.313+0.817*u_p.y;
    vec3 ink=gel(u_pal[1]),rose=gel(u_pal[2]);
    vec3 pearl=mix(vec3(1.0,0.791,0.439),gel(u_pal[3]),0.619);
    float gold=smoothstep(0.003,0.049,plate.r-plate.b*0.67);
    vec2 q=(p-vec2(1284.0,471.0))/271.0;
    float tilt=-0.397+0.199*m.x;
    float u=q.x+tilt*q.y+0.947*sweep*m.y;
    float v=q.y+0.291*q.x+0.819*sweep*n.x;
    float key=bell(u/(0.41*opening));
    float fill=bell(v/(0.71*opening));
    float rim=bell((u-0.19)/(0.091*opening));
    float crest=bell((v+0.21)/(0.159*opening));
    float fine=bell((v-0.313)/(0.061*opening));
    float pile=smoothstep(0.011,0.071,plate.b);
    float light=0.419+0.36*m.x+0.197*n.y;
    vec3 cloth=mix(plate,ink*plate.b,0.893);
    float depth=0.173+0.891*u_p.z;
    float fold=bell((u+2.431)*1.173);
    float shoulder=bell((v+0.739*q.x+1.789)*0.763);
    cloth*=0.711+depth*(0.39+1.791*key+1.61*fold+1.413*fill);
    cloth+=rose*plate.b*(0.139+0.471*light)*(0.41*shoulder+0.51*pile);
    cloth+=ink*plate.b*shoulder*(0.317+1.073*u_complexity);
    vec3 wire=plate*(0.317+0.131*depth+0.31*light+0.429*fill+0.671*key);
    // Grazing light can pick up a dim thread, including a stitch
    // that was in shadow when the material was recorded.
    float twill=smoothstep(0.031,0.479,plate.r);
    float glint=1.17*crest+1.579*rim+0.531*key+0.227*fill;
    float sheen=0.71*rim+0.419*crest+0.193*fine;
    wire*=0.517+0.61*key+0.397*fill;
    cloth*=0.71+0.63*key+0.537*fold+0.419*fill;
    glint+=u_complexity*(0.79*fine+0.311*rim);
    wire+=pearl*plate.r*twill*glint*(0.239+1.071*u_p.w);
    float spill=spot(vec2(u*0.713,v*0.931));
    vec3 c=mix(cloth,wire,gold)+pearl*spill*(0.001+0.009*u_p.w);
    float left=fn.x+0.101*fn.y;
    float first=left-0.13*m.x-0.111;
    float wash=bell(9.417*first)+0.473*bell(17.1*(first-0.139));
    float lift=bell((fn.y-0.97+0.219*n.y)*1.971);
    c+=ink*(0.0037+wash*lift*(0.021+0.013*n.x));
    float wide=smoothstep(1.83,3.91,u_resolution.x/u_resolution.y);
    if(wide>0.0){
      float axis=fn.x+0.113*fn.y+0.119*n.x;
      float pass=bell(7.397*(axis-0.281))+0.417*bell(11.97*(axis-0.613));
      float sky=bell(9.37*(axis-0.473+0.071*m.x));
      float space=1.0-smoothstep(0.551,0.751,fn.x);
      c+=wide*space*plate.b*(ink*pass*1.71+rose*sky*0.41);
    }
    c+=rose*shoulder*(0.001+0.003*light)+0.049*u_pal[0];
    float topLight=0.229*sheen*gold*twill*min(u_p.w,1.0);
    return patina(c,fn,luma709(plate)+topLight,false);
  }
`;
