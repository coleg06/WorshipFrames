// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { LANTERN_LIGHT, RETURN_LIGHT } from './spectral-light.js';
import { glsl } from './shared.js';

// A Miura fold seen from above. The two sides of a panel have length
// a and b. Keep the dot product of adjacent edges constant along each
// hinge as the sheet opens. This also gives flat coordinates for the pulp.
export const MIURA = LANTERN_LIGHT + RETURN_LIGHT + FILM_PIXEL + glsl`
  struct Pleats {
    vec2 span;
    float shift;
    float rise;
    vec2 origin;
  };
  vec3 creaseAt(vec2 q,Pleats sheet){
    float v=q.y/sheet.span.y+sheet.origin.y;
    float walk=1.0-abs(mod(v,2.0)-1.0);
    float u=(q.x-sheet.shift*walk)/sheet.span.x+sheet.origin.x;
    float ramp=1.0-abs(mod(u,2.0)-1.0);
    return vec3(u,v,ramp*sheet.rise);
  }
  float paperShadow(vec2 q,vec3 cell,vec3 ray,Pleats sheet){
    // In each row the height along the light ray is a triangle wave.
    // Test the row boundary and the first peak. Later peaks in that
    // row are the same height and subtend a smaller angle.
    // Trace to the low edge of the source to keep the penumbra
    // continuous as the centre of the light drops behind a ridge.
    float reach=(sheet.rise-cell.z)/max(0.071,ray.z-0.087);
    float stride=sheet.span.y/max(0.0001,abs(ray.y));
    float fraction=fract(cell.y);
    float next=stride*(ray.y>0.0?1.0-fraction:fraction);
    float shade=-1.0,start=0.0,u=cell.x;
    // At the lowest lamp angle a ray can cross at most seven seams.
    for(int j=0;j<8;j++){
      float end=min(next,reach);
      vec3 back=creaseAt(q+end*ray.xy,sheet);
      float delta=back.x-u;
      float peak=mod(1.0-sign(delta)*u,2.0);
      if(peak<=abs(delta)){
        float hit=start+(end-start)*peak/max(0.000001,abs(delta));
        shade=max(shade,(sheet.rise-cell.z)/max(0.00001,hit));
      }
      shade=max(shade,(back.z-cell.z)/max(0.00001,end));
      if(end>=reach)break;
      start=end;
      u=back.x;
      next+=stride;
    }
    return 1.0-0.817*smoothstep(ray.z-0.087,ray.z+0.093,shade);
  }
  float pulp(vec2 st,float lod){
    float sampleInk=textureLod(u_material,st,lod).g;
    float base=textureLod(u_material,st,max(lod,4.13)).g;
    return log2((0.009+sampleInk)/(0.009+base));
  }
  // Overlap sheets by half a swatch at the cut edges. Reflecting
  // the scan there would print each fleck twice, or four times at a join.
  float paperGrain(vec2 source,float lod){
    vec2 st=fract(source);
    vec2 across=fract(st+0.5);
    vec2 join=1.0-smoothstep(vec2(0.013),vec2(0.103),min(st,1.0-st));
    float ink=pulp(st,lod);
    if(join.x>0.0)ink=mix(ink,pulp(vec2(across.x,st.y),lod),join.x);
    if(join.y>0.0){
      float other=pulp(vec2(st.x,across.y),lod);
      if(join.x>0.0)other=mix(other,pulp(across,lod),join.x);
      ink=mix(ink,other,join.y);
    }
    return exp2(0.451*ink);
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float fold=u_p.x,light=u_p.y;
    float phase=lightPhase(),travel=boundedTravel(0.917,1.013);
    vec2 m=lampOrbit(1.71+0.311*u_seed.z,phase,travel);
    vec2 n=lampOrbit(3.13+0.173*u_seed.w,returnPhase(phase),travel);
    vec2 seed=hash22(u_seed.zx);
    float angle=0.131+0.649*fold+(0.057+0.081*fold)*m.x;
    float skew=0.317+0.079*seed.x;
    float pitch=0.253/sqrt(wfDensity());
    float a=pitch*(0.831+0.371*seed.y);
    float b=pitch*1.431;
    float dx=a*cos(angle);
    float lift=a*sin(angle);
    float shift=b*skew/cos(angle);
    float dy=sqrt(b*b-shift*shift);
    Pleats sheet=Pleats(vec2(dx,dy),shift,lift,2.0*seed);
    vec2 p=framePoint(fn);
    vec2 q=turn(0.671+0.331*(seed.y-0.5))*p;
    vec3 cell=creaseAt(q,sheet);
    vec2 sides=1.0-2.0*mod(floor(cell.xy),2.0);
    vec2 ramp=1.0-abs(mod(cell.xy,2.0)-1.0);
    float lean=shift/dy;
    vec2 slope=lift/dx*vec2(sides.x,-lean*sides.y*sides.x);
    vec2 dist=(0.5-abs(fract(cell.xy)-0.5))*sheet.span;
    dist.x*=inversesqrt(1.0+lean*lean);
    float px=opticalPixel();
    vec2 bevel=smoothstep(vec2(0),vec2(0.00173+px),dist);
    vec2 face=slope*vec2(bevel.x,bevel.x*bevel.y);
    vec3 normal=normalize(vec3(-face,1.0));
    vec2 plate=vec2(textureSize(u_material,0));
    vec2 flatPoint=vec2(a*cell.x+skew*b*ramp.y,b*sqrt(1.0-skew*skew)*cell.y);
    vec2 source=vec2(0.317,0.53)+flatPoint*vec2(1,-1)*plate.y/plate;
    float lod=log2(max(1.0,filmPixel()*plate.y*sqrt(1.0+dot(slope,slope))));
    float tooth=paperGrain(source,lod);
    vec3 lamp=normalize(vec3(-0.791+0.171*m.x,0.317+0.617*n.x,0.391+0.117*m.y));
    vec3 bounce=normalize(vec3(0.67,-0.411,0.739));
    float key=max(0.0,dot(normal,lamp));
    float fill=max(0.0,dot(normal,bounce));
    float sun=paperShadow(q,cell,lamp,sheet);
    float relief=smoothstep(0.037,0.451,fold);
    float ridge=relief*penumbra(dist.x,0.001571);
    float crossFold=relief*penumbra(dist.y,0.00113);
    float plaster=bell((0.631*q.y-0.913*q.x-0.531*n.y-0.211)*2.217);
    float fan=bell((0.691*q.x+0.53*q.y+0.671*m.y)*3.17);
    float crevice=exp(-dist.x*34.19)*(1.0-ramp.x);
    float occlusion=1.0-0.67*crevice*fold-0.21*(1.0-ramp.x)*fold;
    float direct=sun*key*(0.047+0.391*light)*(0.33+0.831*plaster);
    vec3 rose=gel(u_pal[1]),blush=gel(u_pal[2]),shell=gel(u_pal[3]);
    vec3 gold=dispersed(u_pal[2],0.79);
    float tone=0.393+(ramp.x-0.47)*(0.131+0.341*relief)+0.17*fill;
    vec3 tint=mix(rose,blush,tone);
    vec3 c=tint*(0.023+0.091*fill+0.061*fan)*occlusion;
    c+=mix(blush,shell,0.193+0.291*plaster)*direct;
    c*=tooth*(1.0-0.331*crossFold-0.471*ridge);
    // The horizontal fold alternates between a valley and a ridge
    // across a zigzag. Catch light only at a convex lip.
    float crest=max(0.0,sides.x*(1.0-2.0*ramp.y));
    float glint=(ridge*ramp.x+0.591*crossFold*crest*bevel.x)*smoothstep(0.0,0.43,key);
    vec3 fibre=mix(gold,shell,0.71)*glint*sun*(0.051+0.319*plaster+0.217*fan)*(0.53+light);
    return lanternExposure(c,fibre,fn,1.129);
  }
`;