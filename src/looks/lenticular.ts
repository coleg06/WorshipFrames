// SPDX-License-Identifier: Apache-2.0
import { OPTICAL_BENCH, STAND } from './light-table.js';
import { glsl } from './shared.js';

// An illuminated arch behind a radially fluted lens. The inside of
// the arch is unlit. Both diffusers follow their own hanging point.
export const HALO_BOX = STAND + glsl`
  vec3 renderLook(vec2 uv,vec2 fn){
    vec2 p=(fn-0.5)*roomSize();
    float t=lightPhase(),travel=sweepDistance();
    float sway=swingAt(0.51,t,travel);
    float lift=swingAt(1.91,t,travel);
    float tilt=swingAt(5.317,2.0*t,travel);
    vec2 pos=p-vec2(0.141+0.313*sway,-0.43+0.211*lift);
    vec2 q=turn(0.23+0.123*tilt)*pos;
    vec3 ink=gel(u_pal[1]),body=gel(u_pal[2]),light=gel(u_pal[3]);
    float arc=length(q*vec2(0.749,1.0));
    float band=arc-0.737;
    float cut=smoothstep(-0.117,0.173,band);
    float side=0.691+0.31*tanh(1.71*q.x);
    float field=bell(band*2.77)*cut;
    float radiance=bell(band*8.117)*side;
    vec3 tint=mix(ink,body,smoothstep(-0.179,0.47,q.x));
    vec3 c=ink*0.011+tint*(0.31*field+0.57*radiance);
    float tube=bell(21.5*(band-0.063))+0.771*bell(51.1*(band+0.037));
    c+=mix(body,light,0.57)*tube*side*1.819;
    vec2 r=turn(-0.53-0.137*tilt)*p;
    float flag=r.x+0.31*r.y-0.11*lift;
    c*=0.129+0.871*smoothstep(-0.139,0.351,abs(flag-0.13)-0.271);
    float beam=r.y+0.17*sway-0.36;
    c+=ink*bell(beam*3.17)*bell((r.x+0.429)*1.73)*0.419;
    c+=light*bell((beam-0.039)*16.31)*bell((r.x+0.671)*2.77)*1.313;
    float ribbon=length((p-vec2(-0.649+0.117*tilt,0.107*lift+0.31))*vec2(0.861,1.271))-0.751;
    c+=body*bell(ribbon*4.09)*0.197;
    c+=mix(body,light,0.41)*bell(ribbon*47.1)*0.913;
    float wing=bell((p.x-1.419+0.037*sway)*3.23);
    float wide=smoothstep(2.1,4.79,u_outputRes.x/u_outputRes.y);
    c+=body*0.117*wide*wing*bell((p.y-0.17*lift)*4.31);
    // The whole light box is visible to rays transmitted through the
    // cylinders. Place an opal strip behind the flags, in the same
    // space as the lamps, so each flute captures a different part.
    vec2 at=vec2(0.513,0.547)+vec2(0.331,-0.613)*(r-vec2(0.27*sway,0.09*lift));
    vec2 margin=min(at,1.0-at);
    float fade=smoothstep(0.01,0.123,min(margin.x,margin.y));
    vec3 sheet=texture(u_material,at).rgb;
    float gold=smoothstep(0.039,0.651,sheet.r);
    vec3 warm=mix(light,vec3(1.0,0.613,0.287),0.683);
    vec3 rim=mix(body,warm,gold);
    c*=0.371+0.413*smoothstep(0.17,0.413,abs(flag));
    c+=fade*(rim*(0.71*sheet.r+0.53*sheet.b)+sheet*0.271)*(0.137+2.419*side);
    return wfPackRadiance(c);
  }
`;

// Each tapering cylinder spans a fixed angle on the mounting plate.
// It presents different slices of the overhead arch as the light moves.
// Keep the pitch independent of the artist's curvature control.
export const LENTICULAR = OPTICAL_BENCH + glsl`
  float lineAt(float x,float width,float aa) {
    float footprint=length(vec2(width,aa));
    return bell(x/footprint)*(width/footprint);
  }
  vec3 cylinder(vec2 p,vec2 dir,float x,float radius,float u,float phase,float slide,float aa){
    float curvature=0.377+0.579*u_p.x;
    float s=x*curvature;
    float grade=0.5+0.5*cos(2.731*u+0.71*phase);
    float z=sqrt(max(0.01,1.0-s*s));
    vec2 longEdge=vec2(-dir.y,dir.x);
    vec3 n=normalize(vec3(dir*s+longEdge*(0.037*z-0.031),z));
    vec3 view=normalize(vec3(p*0.247,-1.0));
    vec3 rod=refract(view,n,0.651);
    vec3 outer=refract(rod,vec3(0,0,1),1.537);
    vec2 slope=outer.xy/max(0.379,-outer.z)-0.247*p;
    vec2 lens=p+0.071*rod.xy+0.37*slope;
    // A second narrow return from the mirrored base of the mounting.
    vec2 shift=vec2(0.031*slide,0.119*sin(4.16*u+phase));
    vec2 dispersion=slope*(0.023/max(1.0,length(slope)));
    vec3 transmitted=prismAt(lens+shift,dispersion);
    // The ray may never leave the back surface. Compute that return
    // from its direction inside the glass, even beyond the critical angle.
    vec3 secondary=fieldAt((p+0.47*rod.xy)*vec2(-0.831,0.791)+0.129*dir);
    float back=reflectionAt(-outer.z);
    float shade=reflectionAt(-dot(view,n));
    vec3 rays=mix(transmitted,secondary,max(back,0.039+0.371*shade));
    rays*=0.717+0.281*grade;
    vec3 r=reflect(view,n);
    vec3 sheen=fieldAt(r.xy*0.937+0.27*p);
    // Reflection from a high strip in front of the lens. A broader
    // return follows the taper, perpendicular to the cylinder face.
    vec2 image=0.5+vec2(0.271,-0.271)*(r.xy+0.23*p+vec2(0.11*slide,0.13*phase));
    float mip=log2(max(1.0,aa*float(textureSize(u_material,0).y)*0.577));
    vec3 fire=textureLod(u_material,image,mip).rgb;
    vec3 amber=mix(gel(u_pal[3]),vec3(1.0,0.491,0.213),0.737);
    vec3 ink=gel(u_pal[1]),body=gel(u_pal[2]),white=gel(u_pal[3]);
    float falloff=bell((radius-0.91+0.19*slide)*3.19);
    float joint=x-0.573+0.137*sin(2.63*u+phase);
    float glow=lineAt(joint,0.05583,aa);
    float join=min(1.0,length(vec2(0.083,aa)));
    float seam=1.0-(0.083/join)*smoothstep(1.0-join,1.0,abs(x));
    vec3 textureColor=mix(ink,body,0.573+0.417*x);
    vec3 c=rays*(0.231+0.617*z)+textureColor*(0.011+0.031*falloff);
    float flare=bell((0.713*slide-0.57*radius+0.731+0.391*u)/0.239);
    float imageLight=0.113+0.391*grade+0.971*smoothstep(0.119,0.711,fire.r+fire.b);
    c*=0.711+0.239*grade;
    c+=(amber*fire.r+body*fire.b)*imageLight*(0.179+1.313*flare)*(0.47+0.837*shade);
    c+=sheen*(shade+0.093);
    float hot=glow*falloff;
    // A second, grazingly incident strip reflects close to the lip
    // and separates into a fine doublet across the prism.
    vec2 q=vec2(0.571*slide-0.217+0.41*p.x,0.373*phase+0.037);
    float focus=bell((q.x+p.y+0.093*cos(8.63*u))*6.91);
    float strip=lineAt(x+0.849+0.071*q.y-0.091*slide,0.093,aa);
    float edge=lineAt(x+0.91-0.011*sin(radius*6.3+phase),0.045,aa);
    vec3 cold=mix(body,white,0.33);
    sheen*=0.341+0.659*focus;
    c+=cold*(0.61*sheen+0.537*focus)*strip;
    c+=mix(body,white,0.731)*edge*(0.131*sheen+1.071*focus);
    c+=mix(body,white,0.79)*(0.147*focus+0.733*sheen)*hot;
    c+=cold*lineAt(joint+0.139,0.0597,aa)*falloff*(0.107*focus+0.479*sheen);
    float ledge=lineAt(x-0.91,0.023,aa);
    float trace=lineAt(x+0.783,0.029,aa);
    float band=lineAt(x-0.53-0.177*sin(0.71*phase+3.317*u),0.057,aa);
    c+=amber*(0.11+0.419*falloff+1.971*flare)*ledge;
    c+=mix(amber,body,0.271)*band*imageLight*(0.093+0.719*glow+0.231*flare);
    c+=cold*trace*(0.119+1.17*focus+0.719*sheen);
    c*=1.0-0.671*lineAt(x-0.837,0.079,aa);
    c=mix(0.012*ink,c,seam);
    return c;
  }
  vec3 renderLook(vec2 uv,vec2 fn){
    float ratio=u_resolution.x/u_resolution.y;
    float scale=clamp(pow(ratio/1.777,0.479),0.597,1.711);
    vec2 p=framePoint(fn)/scale;
    vec2 pivot=vec2(-0.359*ratio/scale,-0.97-0.13/scale);
    vec2 v=p-pivot;
    float radial=length(v);
    float pitch=mix(0.237,0.059,u_complexity);
    float angle=atan(v.x,v.y);
    float pos=angle/pitch+fract(u_seed.x);
    float phi=angle-(fract(pos)-0.5)*pitch;
    vec2 dir=vec2(cos(phi),-sin(phi));
    float x=fract(pos)*2.0-1.0;
    float t=lightPhase(),travel=sweepDistance();
    float slide=swingAt(0.39,t,travel);
    float phase=0.63*swingAt(1.741,t,travel);
    float aa=2.0*opticalPixel()/(scale*pitch*radial);
    vec3 c=cylinder(p,dir,x,radial,angle,phase,slide,aa);
    if(aa>0.014){
      float a=fract(pos-0.173*aa)*2.0-1.0;
      float b=fract(pos+0.173*aa)*2.0-1.0;
      vec2 leftDir=a>x?turn(pitch)*dir:dir;
      vec2 rightDir=b<x?turn(-pitch)*dir:dir;
      vec3 left=cylinder(p,leftDir,a,radial,angle,phase,slide,aa);
      vec3 right=cylinder(p,rightDir,b,radial,angle,phase,slide,aa);
      c=mix(c,(left+right+c)/3.0,smoothstep(0.014,0.061,aa));
    }
    float key=0.123+1.271*u_p.y;
    float y=abs(fn.y-0.5);
    float outside=smoothstep(0.137,0.491,y);
    float wings=smoothstep(0.19,0.519,abs(fn.x-0.5));
    float lift=smoothstep(0.257,0.471,y);
    vec3 photo=balanceGel(c*key,gel(u_pal[2]),fn)*(0.391+0.719*outside+0.379*wings);
    float capacity=0.141+0.527*lift*lift+0.023*wings;
    float metered=luma709(photo)/capacity;
    return photo*inversesqrt(1.0+metered*metered)+0.091*u_pal[0];
  }
`;
