// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { LOCATION } from './location.js';

// Focus on the water on the outside of a window. The view through dry
// glass stays still. Only the small convex lenses change the ray direction.
export const WINDOW_RAIN = LOCATION + glsl`
  // Spread a finite water lens over the pupil. A defocused drop
  // gradually loses its own shape and takes that of the aperture.
  vec4 cap(vec2 d,vec2 raw,float radius,float light,float aa){
    float area=aa*aa/(radius*radius);
    float spread=sqrt(1.0+area);
    vec2 pupil=mix(d,raw,smoothstep(0.107,1.417,area));
    vec2 n=pupil/(radius*spread);
    float r=length(n);
    float blur=sqrt(0.0121+0.811*area);
    float edge=0.097+0.283*blur/(0.313+area);
    float body=1.0-smoothstep(1.0-edge,1.0+edge,r);
    body/=1.0+0.571*area;
    return vec4(n,body*light,min(1.0,blur));
  }
  // Condensed beads stay pinned to imperfections in the pane.
  vec4 beads(vec2 p,float pitch,float k,float aa){
    vec2 q=turn(0.317*k)*p/pitch+u_seed.zy+k;
    vec2 cell=floor(q);
    vec2 h=hash22(cell+7.13*k);
    vec2 life=hash22(cell.yx+u_seed.wx+3.19*k);
    // The larger drops hang on fewer high-adhesion sites. Their
    // contact patch widens and sags as the water collects.
    float cling=smoothstep(0.061,0.087,pitch);
    float size=0.049+0.099*life.x*life.x+cling*(0.023+0.022*h.y);
    // The same damp patches favor both large and small beads.
    // Density stays constant at each contact site.
    vec2 site=turn(-0.317*k)*(cell+0.5-u_seed.zy-k)*pitch;
    float dampPatch=brush(site*vec2(8.47,3.19)+u_seed.xy);
    float wash=brush(site*vec2(3.17,1.93)+u_seed.zw);
    float dry=bell(site.y*4.3)*bell(site.x*1.71);
    float coverage=smoothstep(0.531,0.791,life.y+0.321*u_complexity+0.309*dampPatch+0.237*wash-0.241*dry);
    // Reserve the full footprint of the defocus disc at the adhesion
    // site. A uniform jitter plus a square cell clip cuts flat chords
    // out of the brightest beads. Faint unresolved mist joins the fog.
    float focus=min(0.0121,0.0131*abs(site.x+0.177*site.y-0.311));
    float coc=0.891*focus/pitch;
    float radius=0.89*size;
    float width=length(vec2(1.37*radius,1.17*coc));
    float freedom=clamp(0.489-width,0.019,0.373);
    coverage*=1.0-smoothstep(0.321,0.479,width);
    vec2 d=(fract(q)-0.5-(h-0.5)*(2.0*freedom))*pitch;
    d=turn(-0.317*k)*d;
    vec2 raw=d;
    d.x+=(h.y-0.5)*0.371*d.y;
    d.x*=1.0+(h.x-0.457)*0.271;
    d.y*=0.891+0.213*life.x-0.147*cling;
    d.x*=1.0-0.143*cling*clamp(d.y/(size*pitch),-1.0,1.0);
    vec4 drop=cap(d,raw,pitch*size*0.89,coverage,aa);
    drop.z*=1.0-smoothstep(0.469,0.499,max(abs(fract(q.x)-0.5),abs(fract(q.y)-0.5)));
    return drop;
  }
  vec4 strongest(vec4 a,vec4 b) {return a.z>b.z?a:b;}
  // The contact point pins, accelerates, and catches again. Retire
  // each streak at a different time as it drains, keeping the rest of
  // the pane in motion. A wet trail stays put after the drop passes.
  vec4 streak(vec2 p,float pitch,float k,float aa,inout vec2 trail){
    float lane=floor(p.x/pitch+k);
    vec2 seed=hash22(vec2(lane,k)+u_seed.xz);
    float lengthScale=(3.171+1.731*seed.y)*pitch*u_p.y;
    float turns=max(1.0,max(u_wind,u_osc));
    float elapsed=u_loopSec*u_speed/turns;
    float origin=hash12(vec2(k,lane)+u_seed.zy);
    float age=fract(cycle()+origin);
    float supply=smoothstep(0.013,0.141,min(age,1.0-age));
    float speedY=0.127+0.301*seed.x;
    float turnCount=(age-origin)*elapsed*speedY+seed.y;
    float release=TAU*turnCount+3.71*seed.x;
    float slip=turnCount+0.139*sin(release);
    float row=p.y/lengthScale-slip;
    // Each lane empties before a fresh group of drops takes its place.
    float pass=mod(floor(cycle()+origin),turns);
    vec2 id=vec2(lane,floor(row))+u_seed.zy+vec2(13.71,27.73)*pass;
    vec2 h=hash22(id+8.47*k);
    vec2 wet=hash22(7.31*id.yx+k);
    float centre=0.678+0.121*wet.y;
    float x=fract(p.x/pitch+k)-0.5;
    float bend=31.7*p.y+TAU*seed.y;
    x-=0.263*(h.y-0.5)+0.069*sin(bend+1.29*sin(0.47*bend));
    x+=0.013*sin(113.7*p.y+9.18*h.x);
    float y=(fract(row)-centre)*lengthScale;
    float volume=supply*smoothstep(0.663,0.903,h.x+0.357*u_complexity);
    float radius=pitch*(0.053+0.057*wet.x);
    float speed=0.53+0.437*cos(release);
    vec2 raw=vec2(x*pitch,y);
    vec2 d=raw;
    // A moving drop is wider at its leading edge, narrowing behind.
    d.y/=0.82+0.55*speed+0.207*wet.y;
    d.x*=1.0-(0.071+0.136*wet.y)*clamp(d.y/radius,-1.1,0.57);
    vec4 drop=cap(d,raw,radius,volume,aa);
    float boundary=1.0-smoothstep(0.397,0.499,max(abs(fract(p.x/pitch+k)-0.5),abs(fract(row)-0.5)));
    drop.z*=boundary;
    float tail=clamp(-y/(centre*lengthScale),0.0,1.0);
    float path=(1.0-smoothstep(-0.7*radius,0.19*radius,y))*(1.0-smoothstep(0.23,0.931,tail));
    float thin=0.197+0.433*exp(-tail*11.7);
    float width=radius*thin;
    float line=bell(x*pitch/(width+aa))*width/(width+aa);
    float pane=bell(x*pitch/(radius*1.41+aa));
    float leading=bell(y/(radius*1.637+aa));
    trail=max(trail,vec2(pane*max(leading,0.61*path),line*path)*volume);
    return drop;
  }
  // Looking into a drop shows a small upside-down landscape. Rays
  // from the top of the sky fill the curved lower edge. The steep
  // part of the cap at the rim largely reflects the dark interior.
  vec3 beadLight(vec2 q,vec4 drop,vec3 background,vec3 lamp,vec3 glass) {
    vec2 n=drop.xy;
    float r=length(n);
    float tilt=0.973+0.281*r*r;
    vec2 sampleAt=vec2(0.217+0.521*q.x,0.481+0.131*(q.y-0.5))-n*vec2(0.291,0.457)*tilt;
    float coc=9.71+51.7*drop.w;
    vec3 behind=landscapeAt(sampleAt,coc);
    float foot=bell((r-0.539)/(0.213+0.271*drop.w))*smoothstep(0.019,0.341,n.y);
    float curve=1.0-smoothstep(0.69,1.037,r);
    vec3 color=(0.031*background+1.23*behind)*(0.169+0.771*curve);
    float fresnel=bell((r-0.857)/(0.071+0.337*drop.w));
    float gleam=smoothstep(0.014,0.517,behind.r);
    vec3 sky=mix(glass,vec3(1.0,0.691,0.369),0.771*bell(4.71*(q.x-0.251)));
    float openSky=smoothstep(0.009,0.097,luma709(background));
    float glare=(0.297+0.703*openSky)*(1.0-0.37*smoothstep(0.15,0.37,luma709(background)));
    color+=sky*(0.169+1.53*gleam)*foot*glare;
    color+=glass*glare*(0.026+0.213*behind.r)*fresnel*(0.531+0.47*n.y);
    // The low amber light and the cool sky are two separate sources.
    vec2 key=vec2(-0.39-0.111*q.x,-0.519+0.181*q.y);
    vec2 bulb=vec2(0.591,-0.213+0.229*q.y);
    float w=0.137+0.371*drop.w;
    float glint=spot((n-key)*vec2(0.741,1.83)/w);
    float spark=spot((n-bulb)*vec2(1.729,0.917)/w);
    color+=glass*(0.135+0.519*background.r)*glint*0.137/w;
    color+=lamp*(0.119+1.37*background.r)*spark*q.x*0.137/w;
    vec3 soft=0.517*background+sky*(0.143+0.381*gleam)*glare;
    soft*=0.94+0.156*foot+0.211*spot((n-vec2(0.08,0.317))*1.309);
    return mix(color,soft,smoothstep(0.273,1.0,drop.w));
  }

  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float lens=1.009*coverage(aspect);
    vec2 edge=0.5*vec2(aspect/gate,1.0)/lens;
    vec2 q=filmGate(fn,lens,clamp(vec2(0.711,0.421),edge,1.0-edge));
    // Focus and bead radius belong to the glass, even when the
    // camera crops the pane to a narrow portrait or a wide wall.
    vec2 p=metres(q-0.5);
    float t=TAU*cycle();
    float aa=filmPixel()/lens;
    // The pane is angled to the focal plane. Grazing rays spread into
    // a wider defocus disc where the drops are farther from the lens.
    float offset=p.x+0.177*p.y-0.311;
    float coc=min(0.0121,0.0131*abs(offset));
    float beadPixel=sqrt(0.467*aa*aa+0.791*coc*coc);
    vec3 plate=landscapeAt(q,941.0*aa);
    vec3 glass=mix(vec3(0.733,0.869,1.0),gel(u_pal[3]),0.149);
    vec3 lamp=mix(vec3(1.0,0.387,0.073),gel(u_pal[2]),0.091);
    float cloud=airAt(metres(q)*vec2(3.71,6.37),1.85);
    float light=exp2(0.319*cloud+0.117*sin(t+u_seed.x));
    float glow=smoothstep(0.071,0.681,plate.r-1.213*plate.b);
    float ripple=airAt(metres(q)*vec2(29.71,97.1),2.91);
    float shore=glow*smoothstep(0.523,0.611,q.y);
    vec3 c=skylight(plate,0.29)*mix(vec3(0.81,0.89,1.0),lamp,0.273*glow);
    c*=0.563+0.251*light+shore*(0.237+0.671*ripple);
    // The wooden surround lies in front of the rain.
    float pane=smoothstep(0.081,0.099,q.x);
    vec2 trail=vec2(0);
    vec4 large=streak(p,u_p.x*1.61,3.417,beadPixel,trail);
    vec4 tiny=streak(p,u_p.x*0.733,9.721,beadPixel,trail);
    vec4 moving=strongest(large,tiny);
    vec4 near=beads(p,0.0583,8.11,beadPixel);
    vec4 fine=beads(p,0.0393,2.91,beadPixel);
    vec4 mist=beads(p,0.02137,7.73,beadPixel);
    mist.z*=0.51;
    vec4 hanging=beads(p,0.0937,4.91,beadPixel);
    hanging.z*=smoothstep(0.107,0.47,brush(9.1*p+u_seed.zx));
    vec4 stillDrop=strongest(hanging,strongest(near,strongest(fine,mist)));
    stillDrop.z*=1.0-0.991*trail.x;
    vec4 drop=strongest(moving,stillDrop);
    float relief=0.179+0.91*u_p.z;
    float fog=0.0063*exp2(0.731*brush(6.37*p+u_seed.xw)+0.313*cloud);
    c+=glass*relief*pane*fog*(1.0-0.511*trail.x);
    c*=1.0-0.097*trail.y*relief*pane;
    c+=glass*relief*pane*trail.y*(0.017+0.113*plate.r);
    if(drop.z>0.001){
      vec3 bead=beadLight(q,drop,c,lamp,glass);
      float hush=1.0-0.313*bell(3.41*p.y)*bell(1.97*p.x);
      c=mix(c,bead,pane*drop.z*min(1.0,relief)*hush);
    }
    c+=0.051*lamp*glow*plate.r;
    float y=luma709(c);
    float roll=0.197+0.533*wings(fn.x)+0.523*smoothstep(0.713,0.997,fn.y)+0.763*drop.z;
    return c/(1.0+y/roll);
  }
`;
