// SPDX-License-Identifier: Apache-2.0
import { LIGHT_THROW } from './light-motion.js';
import { glsl } from './shared.js';
import { TEXTILE } from './textile.js';

// A ribbon is ruled in three dimensions. At a fixed position down
// the roll the camera sees one cross-section. Tension holds a
// little width at each turn. Use the same restraint on its derivative.
export const FOLDED_RIBBON = TEXTILE + LIGHT_THROW + glsl`
  struct Roll {
    float y;
    float tilt;
    float slope;
    float depthSlope;
    float spin;
  };
  Roll twist(float x, float index, float phase, float travel) {
    float pitch=u_p.x;
    float strength=u_p.z;
    float hold=breath(1.23*index-0.73,phase,travel);
    float pull=breath(2.13+index*0.79,phase,travel);
    float curl=breath(3.73-0.87*index,2.0*phase,travel*0.79);
    float a=2.371*x+0.561*index+0.391*hold+0.319*sin(u_seed.x);
    float b=4.07*x-1.17*index-0.611*pull+0.13*u_seed.z;
    float c=1.89*x+2.39*index+0.313*curl+0.31*cos(u_seed.y);
    float ripple=2.793+1.474*u_complexity;
    float d=ripple*x+1.87*index+0.817*hold+0.37*pull;
    float shape=0.201*sin(a)+0.071*strength*cos(b);
    float dy=0.201*2.371*cos(a)-0.071*4.07*strength*sin(b);
    float dz=strength*(0.231*1.89*cos(c)+0.059*4.07*sin(b));
    float turnScale=0.561+0.49*strength;
    float twistAngle=turnScale*(0.71*sin(c)+0.691*cos(d)+0.179*curl);
    float rate=turnScale*(0.71*1.89*cos(c)-0.691*ripple*sin(d));
    float y=pitch*(0.369*index+0.147*pull)+shape;
    float roll=tanh(twistAngle/1.473);
    return Roll(y,1.473*roll,dy,dz,rate*(1.0-roll*roll));
  }
  float filament(float d,float width,float blur) {
    float sigma=length(vec2(width,blur));
    return bell(d/sigma)*width/sigma;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float scale=clothScale();
    float px=filmPixel()/scale;
    vec2 p=turn(0.293+0.127*sin(u_seed.w))*((fn-0.5)*gateSpan()/scale);
    float t=lightPhase();
    float travel=lightThrow(1.17,1.49);
    float pan=breath(0.61,t,travel);
    float tilt=breath(1.89,t,travel);
    vec3 shade=gel(u_pal[1]),body=gel(u_pal[2]),white=gel(u_pal[3]);
    vec2 dir=turn(u_p.w+0.339*pan)*vec2(0.0,1.0);
    vec3 key=normalize(vec3(dir,0.713+0.317*tilt));
    vec3 fill=normalize(vec3(-dir.yx,0.417));
    vec3 view=normalize(vec3(-p*0.313,1.0));
    vec3 halfKey=normalize(view+key);
    vec3 halfFill=normalize(view+fill);
    float pool=spot(vec2(1.31*p.x+0.371*pan,2.71*p.y+0.491*tilt));
    float backlight=bell((p.y-0.391*p.x-0.21*tilt)*3.19);
    vec3 c=mix(shade*shade,body,0.21*pool)*(0.017+0.029*pool);
    c+=mix(shade,white,0.291)*backlight*(0.013+0.037*pool);
    // Out-of-focus return from the satin behind the separate folds.
    float rear=p.y-0.179*cos(3.917*p.x-0.847*pan)+0.041*tilt;
    float depth=0.51+0.49*cos(rear*21.7+1.71*pan+0.497*cos(11.173*rear));
    c+=mix(shade,body,depth*depth)*(0.006+0.027*depth*depth)*bell(rear*2.13);
    float gloss=0.0;
    for (int i=0;i<7;i++) {
      float k=float(i)-3.0;
      Roll r=twist(p.x,k,t,travel);
      vec2 axis=vec2(cos(r.tilt),sin(r.tilt));
      float width=u_p.x*(0.313+0.041*cos(1.73*k));
      float extent=width*axis.x;
      float y=p.y-r.y;
      float aa=max(0.83*px,0.791*fwidth(y)+0.317*fwidth(extent));
      float cover=smoothstep(-aa,aa,y+extent)-smoothstep(-aa,aa,y-extent);
      float edge=extent-abs(y);
      float u=clamp(y/axis.x,-width,width);
      float v=u/width;
      // The folded strip intercepts the key before it illuminates
      // the one behind it. Penumbra and offset follow the light.
      float shift=dir.y-r.slope*dir.x;
      float farEdge=width*abs(axis.x-0.43*axis.y*shift);
      float gap=0.091+0.037*u_p.z;
      float shadow=abs(y+gap*shift)-farEdge;
      float broad=0.047+aa+0.019*abs(shift);
      c*=0.187+0.813*smoothstep(-broad,broad,shadow);
      // All rays in the cross-section share the same weft. The warp
      // rotates about the centreline and bends over a rolled edge.
      float ridge=filament(edge-0.013*extent,0.013*extent,aa);
      vec2 st=vec2(1.173*p.x+0.13*k,u+0.173*k);
      float fp=max(length(dFdx(st)),length(dFdy(st)));
      // Keep quad derivatives outside the coverage branch. Only the
      // visible folds pay for the fabric, stitching and reflections.
      if(cover<=0.0) continue;
      float grain=threadDetail(st*1.619,1.813*max(fp,px),vec3(0,1,0),0.07);
      vec3 along=normalize(vec3(1.0,vec2(r.slope,r.depthSlope)+r.spin*u*vec2(-axis.y,axis.x)));
      float camber=(0.317+0.371*u_p.z)*v+0.621*ridge*v+0.027*sin(15.0*v+4.17*p.x);
      vec3 across=vec3(0.0,axis+camber*vec2(-axis.y,axis.x));
      vec3 n=normalize(cross(along,across));
      float face=smoothstep(0.21,0.79,axis.x);
      TangentFrame mat=TangentFrame(n,along,cross(n,along));
      float selectDye=0.49+0.459*cos(k*2.493+0.591);
      vec3 dyeColor=mix(shade*shade,body,mix(0.071,0.901,selectDye));
      dyeColor=mix(shade*body,dyeColor,0.217+0.783*face);
      float graze=max(0.0,dot(n,key));
      float diff=0.017+0.163*graze+0.071*max(0.0,dot(n,fill));
      float diffuse=exp2(0.941*grain);
      vec3 ribbon=dyeColor*diff*diffuse;
      float glint=shineAt(mat,halfKey,vec2(0.186,0.537));
      float reflected=shineAt(mat,halfFill,vec2(0.191,0.439));
      float rim=pow(max(0.0,1.0-abs(dot(view,n))),3.417);
      vec3 ray=reflect(-view,n);
      float sheen=bell(5.371*(dot(ray.xy,dir)-0.551-0.07*pan))*smoothstep(-0.071,0.431,ray.z);
      float beam=bell(2.177*(p.x+0.27*k-0.373*tilt));
      float lamp=(0.617*glint+0.263*reflected+0.117*rim+sheen*(0.109+0.331*beam))*u_p.y;
      vec3 tint=mix(body,white,0.407+0.459*selectDye);
      ribbon+=tint*lamp*exp2(1.181*grain);
      // The return from the heavier woven edge broadens over the
      // turned cloth. Its two fine welts follow the same warp as the face.
      float selvedge=filament(edge-0.057*extent,0.017*extent,aa);
      float stitch=filament(edge-0.089*extent,0.009*extent,aa);
      float seam=filament(edge-0.071*extent,0.047*extent,aa);
      ribbon*=1.0-0.293*seam;
      float contour=0.289*ridge+0.263*selvedge+0.093*stitch;
      vec3 braid=mix(white,body,0.317);
      ribbon+=braid*contour*u_p.y*(0.317+0.773*graze+0.719*rim)*diffuse;
      float fall=0.73+0.47*bell((p.x-0.391*pan+0.179*k)*2.017);
      c=mix(c,ribbon*fall,cover);
      gloss=mix(gloss,clamp(lamp+contour,0.0,1.0),cover);
    }
    return exposure(c,gloss,fn);
  }
`;
