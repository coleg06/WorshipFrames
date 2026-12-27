// SPDX-License-Identifier: Apache-2.0
import { MODEL, SURVEY } from './relief.js';
import { glsl } from './shared.js';

// A chart of a sound cut through strata of paper. The tight inner
// turns open into long, easy curves towards the ends of the sound.
export const SOUNDINGS = SURVEY + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=turn(-0.517+0.227*sin(u_seed.z))*mapPoint(fn);
    vec2 s=p+u_seed.xy+vec2(1.37,4.07);
    float reach=brush(s*1.17);
    float cove=brush(1.611*s+0.231*reach);
    float oxbow=brush(turn(-0.837)*s*2.771+0.317*cove);
    float y=p.y+0.149*sin(3.571*p.x+1.3)+0.211*cove+0.063*oxbow;
    float strait=length(vec2(y,0.077+0.057*reach))-0.033;
    float bank=0.617*strait+0.141*reach+0.027*oxbow+0.139;
    float delta=brush(s*4.739+0.263*oxbow);
    float grain=brush(s*7.971-0.127*delta);
    bank+=0.021*delta+0.0049*grain+0.063*p.x;
    return survey(1.0-exp2(-1.613*max(0.0,bank)),0.5+0.319*grain);
  }
`;
export const MARQUETRY = MODEL + glsl`
  // Follow the light across four successive ledges. The shadow is
  // softer the farther it falls from the card casting it.
  float undercut(vec2 fn,vec2 stepToLamp,float layer,float count,float aa){
    float shade=0.0;
    for(int i=0;i<5;i++){
      float ledge=1.0+float(i);
      float d=ledge-0.211;
      float h=altitude(fn+d*stepToLamp)*count;
      float blur=aa+0.011+0.039*d;
      float side=smoothstep(-blur,blur,h-layer-ledge);
      shade=max(shade,side*exp2(-0.143*d));
    }
    return 1.0-0.877*shade;
  }
  // Each cut follows the grain of a different sheet. Remove the
  // broad studio exposure and keep the tooth and reflective flecks.
  vec2 stock(vec2 p,float i,float px) {
    vec2 x=turn(i*2.317+u_seed.w)*p;
    vec2 st=x*vec2(0.577,1.027)+0.531+0.271*sin(i*vec2(1.49,3.47));
    vec2 q=1.0-abs(fract(st*0.5)*2.0-1.0);
    float lod=log2(max(1.0,px*966.0));
    float raw=textureLod(u_material,q,lod).g;
    // Pressed fibres cross at different angles. Remove wider stains
    // from both samples before combining, so a scratch never tiles.
    float wash=textureLod(u_material,q,max(4.31,lod)).g;
    vec2 other=turn(1.391)*x*vec2(0.783,1.393)+0.373*cos(i*vec2(2.13,0.881));
    vec2 uv2=1.0-abs(fract(other*0.5)*2.0-1.0);
    float grain=textureLod(u_material,uv2,lod+0.431).g;
    float pulp=textureLod(u_material,uv2,max(4.37,lod+0.431)).g;
    float fibre=0.61*log2((0.019+raw)/(0.019+wash));
    fibre+=0.63*log2((0.019+grain)/(0.019+pulp));
    float fleck=smoothstep(0.297,0.613,max(raw,grain));
    return vec2(fibre,fleck*(0.117+0.491*smoothstep(0.631,1.431,fibre)));
  }
  vec3 card(float i,float count,float grain,vec3 ink,vec3 body,vec3 white) {
    float k=(i+0.39)/count;
    float seed=sin(i*38.63+u_seed.w);
    float dye=smoothstep(0.211,0.617,k+0.019*seed);
    vec3 pulp=mix(ink,body,dye);
    pulp=mix(pulp,white,0.791*smoothstep(0.547,0.719,k));
    float surface=exp2(0.217*seed+0.493*grain);
    float scattering=0.021+0.593*k*k;
    return pulp*surface*scattering;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=framePoint(fn);
    float px=opticalPixel();
    float levels=u_p.y*(1.691+0.873*u_complexity);
    float h=altitude(fn)*levels;
    vec2 slope=slopeAt(fn,1.19/min(u_resolution.y,u_outputRes.y))*levels;
    float rise=max(0.177,length(slope));
    float footprint=px*rise;
    float aa=min(0.459,0.831*footprint+0.0031);
    vec2 face=-slope/rise;
    float stepNo=floor(h+0.5);
    float edge=h-stepNo;
    vec2 base=stock(p,stepNo-1.0,px);
    vec2 cover=stock(p,stepNo,px);
    float cut=edge+clamp(cover.x,-1.0,1.0)*min(0.033,0.00073*rise);
    float join=smoothstep(-aa,aa,cut);
    float d=cut/rise;
    float phase=lightPhase();
    float pan=passLight(phase,1.13,0.61),tilt=passLight(phase,1.19,2.27);
    float glint=passLight(2.0*phase,0.937,4.61);
    vec2 along=turn(0.947*pan)*vec2(-0.731,0.679);
    float projection=dot(face,along);
    vec2 offset=along*vec2(u_resolution.y/u_resolution.x,1.0)*(0.0231+0.0067*tilt);
    float low=undercut(fn,offset,stepNo-1.0,levels,aa);
    float high=undercut(fn,offset,stepNo,levels,aa);
    float shadow=mix(low,high,join);
    float limit=1.0-smoothstep(0.25,0.479,abs(edge));
    float lip=0.79*limit*bell((d+0.0021)/(0.0059+px));
    float grain=paperNoise(p);
    float water=texture(u_lightField,fn).b;
    vec3 body=gel(u_pal[2]),ink=gel(u_pal[1]),white=gel(u_pal[3]);
    vec3 cool=ink*mix(ink,body,0.13);
    vec3 shade=mix(cool,ink,0.337);
    vec3 bottom=card(stepNo-1.0,levels,1.41*base.x+0.421*grain,shade,body,white)*(1.0-lip);
    vec3 top=card(stepNo,levels,1.41*cover.x+0.421*grain,shade,body,white);
    vec3 c=mix(bottom,top,join);
    vec2 light=turn(-0.771+0.311*tilt)*p;
    float sunlight=bell((light.x-0.371*pan)*2.931);
    float reflection=bell((light.y+0.273*glint-0.33)*5.13);
    float cloud=0.183+0.591*sunlight+0.231*reflection+0.193*water;
    float soft=0.683+0.267*smoothstep(-0.711,0.491,light.y)+0.137*glint;
    c*=0.397*soft+2.631*cloud*shadow;
    // A few levels are gilded. The foil stops at the knife cut and
    // only catches the moving light when facing the lamp.
    float width=u_p.z*0.000493;
    float w=length(vec2(width,1.17*px));
    float strand=join*bell((d-0.941*width)/w)*width/w;
    float wet=smoothstep(0.317,0.991,projection);
    float leaf=mod(stepNo+1.0,4.0)<0.5?1.0:0.0;
    float breakage=exp2(0.713*grain+0.417*water+0.521*cover.x);
    float stroke=bell((light.x+0.33*light.y-0.571*tilt)*4.19);
    float glaze=leaf*(0.27+0.91*stroke)*(0.57+reflection)+wet*cloud*0.681;
    float spec=strand*breakage*(0.037+0.617*glaze)*(0.611+1.317*leaf)*shadow;
    float patina=mix(base.y,cover.y,join);
    float gleam=bell((light.x+0.397*pan-0.17*tilt)*5.791);
    spec*=limit;
    spec+=patina*shadow*(0.029+0.191*gleam+0.131*reflection);
    c+=mix(white,body,0.113)*spec*u_p.w*5.19;
    return printRelief(c,min(1.0,spec*1.73),fn);
  }
`;
