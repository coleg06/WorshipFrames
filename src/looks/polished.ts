// SPDX-License-Identifier: Apache-2.0
import { OPTICAL_BENCH, STAND } from './light-table.js';
import { glsl } from './shared.js';

// A pair of long diffusers, a broken horizon and a narrow strip on the
// back of the set. Keep them in world space on both sides of the glass.
export const CABINET_LIGHT = STAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=(fn-0.5)*roomSize();
    float phase=lightPhase(),travel=sweepDistance();
    float slide=swingAt(0.791,phase,travel);
    float lift=swingAt(3.11,phase,travel);
    float sway=swingAt(1.53,2.0*phase,travel);
    vec3 ink=gel(u_pal[1]),glass=gel(u_pal[2]),light=gel(u_pal[3]);
    vec2 key=turn(0.871+0.079*slide)*(p-vec2(-0.619+0.311*lift,0.29+0.151*slide));
    vec2 bounce=turn(-0.471+0.113*sway)*(p-vec2(0.731+0.161*slide,-0.311+0.173*lift));
    float blur=length(vec2(0.011,2.493/u_resolution.y));
    float blade=bell((key.x+0.279+0.097*sway)/(0.006+0.713*blur));
    float door=1.0-smoothstep(0.091,0.133,abs(key.x));
    float gap=1.0-smoothstep(0.023,0.071,abs(key.y-0.137*lift));
    float fold=bell((bounce.y-0.371+0.139*lift)/(0.043+blur));
    float beam=bell((bounce.y+0.053)/(0.013+blur));
    vec3 c=ink*(0.007+0.311*spot(key*vec2(1.77,1.19)));
    c+=(glass*door*(1.0-0.87*gap)+light*blade)*bell(key.y*2.41);
    c+=glass*0.081*spot(bounce*vec2(1.63,2.89));
    c+=light*(fold*0.331+beam*1.927)*bell(bounce.x*1.39);
    float horizon=p.y+0.129*slide-0.371*p.x;
    float broken=0.527+0.45*brush(p*4.13+u_seed.yw+0.33*lift);
    c+=broken*glass*0.593*bell(horizon*6.71)*bell((p.x+0.53*lift)*2.63);
    // A narrow sunlit slit, divided by the edge of the upper flag.
    float slit=horizon-0.179-0.043*lift-0.071*sway;
    float streak=bell(slit/(0.011+0.61*blur))*bell((p.x-0.317*lift)*1.417);
    float vein=bell((slit+0.039)/(0.0031+0.791*blur))*bell((p.x-0.571*lift)*2.31);
    float mist=brush(1.71*p+0.33*lift+u_seed.zx);
    c*=0.417*exp2(1.671*mist);
    c+=light*(streak*1.317+vein*0.931);
    float reflector=bell((bounce.y+0.277)/(0.031+blur))*bell(bounce.x*1.23);
    c+=glass*(reflector*0.91+0.073*spot(key*1.731));
    return wfPackRadiance(c);
  }
`;

// Polished bars, each bevelled on the long edges and mitred across
// its short end. The joints remain fixed as the lamps pass behind.
export const POLISHED = OPTICAL_BENCH + glsl`
  vec3 facetAt(vec2 p,float px,vec2 fn,mat2 mount,out vec2 stepAcross) {
    float pitch=u_p.x/(0.69+0.631*u_complexity);
    vec2 plate=mount*p;
    float coord=plate.x/pitch+fract(u_seed.x);
    float panel=floor(coord),face=fract(coord)-0.5;
    vec2 h=hash22(vec2(panel,u_seed.w));
    // The two banks are cut at a shallow angle and separated by a
    // narrow joint. Resolve both mitres at the corner of each facet.
    float m=-0.741;
    float end=plate.y-m*face*pitch+0.37*plate.x-0.531*sign(h.y-0.5)-(h.y-0.5)*0.291;
    vec2 crossCut=normalize(vec2(-m+0.37,1.0));
    vec2 distance=vec2((0.5-abs(face))*pitch,abs(end)*crossCut.y);
    float gap=min(distance.x,distance.y);
    float seam=0.0021;
    float cut=(0.079+0.161*h.x)*pitch;
    float polish=length(vec2(0.193*cut,1.841*px));
    float shoulder=1.0-smoothstep(cut-polish,cut+polish,gap);
    float roll=1.0-smoothstep(seam,cut+px,gap);
    float corner=smoothstep(-polish,polish,distance.x-distance.y);
    float span=max(seam,1.5*px);
    float across=2.0*smoothstep(-span,span,end)-1.0;
    vec2 slope=mix(vec2(sign(face),0.0),-across*crossCut,corner);
    vec2 facet=transpose(mount)*slope;
    // An edge refracts a long strip of the room into a narrow line.
    // Integrate across its steepest slope, including the mitred ends.
    vec2 path=distance.x<distance.y ? vec2(1.0,0.0) : crossCut;
    stepAcross=(gap<cut+1.231*polish?0.371:0.0)*px*(transpose(mount)*path);
    vec2 wedge=vec2(h.x-0.5,(h.y-0.5)*across);
    vec2 tilt=0.297*wedge+facet*(0.387*shoulder+0.561*roll);
    vec3 normal=normalize(vec3(tilt,1.0));
    vec3 back=normalize(vec3(-0.071*wedge,1.0));
    vec3 eye=normalize(vec3(p*0.277,-1.0));
    vec3 first=refract(eye,normal,1.0/1.517);
    vec3 last=refract(first,back,1.517);
    vec2 slopeIn=first.xy/(-first.z);
    vec2 slopeOut=last.xy/max(0.197,-last.z);
    float depth=0.31*pitch*(1.0-0.37*roll);
    vec2 start=p+depth*slopeIn;
    vec2 direct=eye.xy/(-eye.z);
    vec2 delta=(depth*(slopeIn-direct)+0.49*(slopeOut-direct))*u_p.y;
    float reflectance=reflectionAt(-last.z);
    // Past the critical angle the return stays inside the prism.
    // Use that ray for dispersion and the internal reflection as well.
    vec2 shift=mix(delta,(depth+0.49)*(slopeIn-direct)*u_p.y,reflectance);
    vec2 spread=shift*(0.019/max(1.0,length(shift)));
    vec3 refracted=prismAt(p+(0.49+depth)*direct+delta,spread);
    vec3 inner=prismAt(start+(0.261+2.0*depth)*slopeIn,spread*0.637);
    vec3 ray=reflect(eye,normal);
    vec3 front=fieldAt(vec2(-p.x,p.y)*0.61+0.757*ray.xy);
    vec3 tint=gel(u_pal[1]),blue=gel(u_pal[2]),white=gel(u_pal[3]);
    float view=reflectionAt(-dot(eye,normal));
    float spec=u_p.z;
    vec3 c=mix(refracted,inner,reflectance);
    c*=mix(vec3(1.0),tint,0.431+0.393*roll);
    vec3 ghost=prismAt((start+0.421*direct)-0.537*shift,-0.797*spread);
    c=mix(c,front*(0.471+3.791*spec),view)+blue*0.003;
    c+=ghost*(0.013+roll*0.31)+inner*(0.037+0.193*shoulder);
    // Return from the front face of the mitre and from the brighter
    // shoulder. The lamp is narrow enough to break across the corner.
    float t=lightPhase(),travel=sweepDistance();
    float sway=swingAt(1.87,t,travel),lift=swingAt(4.13,t,travel);
    float l=ray.x-0.671*ray.y-0.13*p.x-0.41*sway;
    float bar=bell(l*9.73)*bell((p.x+0.611*p.y+0.393*lift)*2.31);
    float key=bell((p.y+0.417*p.x+0.279*sway)*3.17);
    float w=length(vec2(0.0011,1.5*px));
    float aperture=smoothstep(seam-px,seam+px,gap);
    float fillet=bell((gap-cut)/w)*0.0011/w;
    float lip=bell((gap-0.004)/w)*0.0011/w*aperture;
    // Meter the shoulder on the flat face. Across the short roll
    // the refracted ray can traverse the entire lamp within one pixel.
    vec3 soft=fieldAt(p*(1.0+0.13*u_p.y)+wedge*0.091);
    float lamp=0.093+0.71*smoothstep(0.021,0.511,luma709(soft));
    float glint=fillet*key*(0.117+1.237*lamp)+lip*(0.031+0.73*key+0.37*lamp);
    float width=length(vec2(0.137,1.51*px/cut));
    float focus=bell((roll-0.517)/width)*(0.137/width)*shoulder*lamp;
    c+=mix(blue,white,0.713)*(bar*(0.067+0.179*shoulder)+glint+focus*2.317)*spec;
    // No surface reflection inside the open joint between prisms.
    c=mix(0.071*soft+0.003*tint,c,aperture);
    c*=exp2(0.113*grainField(plate,413.0));
    return printGlass(0.917*c,fn,min(1.0,spec*aperture*(glint*lamp+1.271*focus)));
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(aspect/1.777,0.419),0.63,1.79);
    vec2 p=framePoint(fn)/scale;
    float px=opticalPixel()/scale;
    mat2 mount=turn(0.431+0.139*sin(u_seed.z));
    vec2 stride,unused;
    vec3 c=facetAt(p,px,fn,mount,stride);
    if(dot(stride,stride)==0.0) return c;
    return (c+facetAt(p+stride,px,fn,mount,unused)+facetAt(p-stride,px,fn,mount,unused))/3.0;
  }
`;
