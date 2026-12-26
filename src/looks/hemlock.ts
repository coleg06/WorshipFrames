// SPDX-License-Identifier: Apache-2.0
import { glsl } from './shared.js';
import { MOVING_AIR } from './house-lights.js';
import { LOCATION } from './location.js';

// Build an inversion in camera space. The air moves towards the
// light at upper right. Warm air rises most quickly near the camera,
// while the more remote bank barely clears the tips of the needles.
export const VAPOUR = LOCATION + MOVING_AIR + glsl`
  vec3 renderLook(vec2 uv,vec2 fn) {
    vec2 p=metres(fn-0.5);
    vec2 up=vec2(0.497,-1.871);
    vec2 v=p*vec2(2.291,1.473)/u_p.z;
    float back=carry(v*0.613+u_seed.yx,0.419*up,0.329);
    float wake=carry(v*0.913+0.531*back+u_seed.wy,0.817*up,0.812);
    // Deflect each new stratum sideways around the one it overtakes.
    vec2 eddy=vec2(wake,-back);
    vec2 flow=v+eddy*1.091*u_p.y;
    float roll=carry(flow+u_seed.xy,up,0.137);
    vec2 streak=2.137*flow+0.691*roll+u_seed.zw;
    float fine=carry(streak,2.19*up,0.631);
    float curl=carry(streak*2.139-0.981*vec2(fine,roll),up*4.71,0.443);
    float detail=u_complexity*0.391+0.091;
    vec3 m=vec3(back+0.473*wake,roll+detail*(fine+detail*curl),wake+0.381*curl);
    m*=0.583;
    return 0.5+m*inversesqrt(1.0+4.0*m*m);
  }
`;

export const HEMLOCK = LOCATION + glsl`
  // Scatter the soft key separately in front of the tree line,
  // among the trunks and in the far steep stand of trees.
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float aperture=coverage(aspect);
    float halfView=0.5*aspect/(gate*aperture);
    float aim=clamp(0.247+halfView*0.407,halfView,1.0-halfView);
    float narrow=1.0-smoothstep(0.47,1.719,aspect);
    vec2 q=filmGate(fn,aperture,vec2(aim,0.5-0.053*(1.0-1.0/aperture)));
    float pixel=941.0*filmPixel()/aperture;
    vec3 plate=landscapeAt(q,pixel);
    vec3 avg=landscapeAt(q,pixel+13.17);
    float brightness=luma709(plate);
    float local=luma709(avg);
    float depth=smoothstep(0.0037,0.034,brightness);
    // Keep wet bark and the silhouettes of the foreground branches
    // opaque. Soft distant tree tops catch the diffuse mist light.
    float branch=1.0-smoothstep(0.343,0.971,brightness/(0.0031+local));
    branch*=1.0-smoothstep(0.317,0.463,q.x);
    float farPlane=mix(depth*(1.0-branch),0.41+0.59*depth,smoothstep(0.343,0.537,q.x));
    float gaps=0.53+0.47*smoothstep(0.0073,0.137,local);
    vec3 air=texture(u_lightField,q).rgb-0.5;
    vec3 ink=gel(u_pal[1]),ice=gel(u_pal[2]),sky=gel(u_pal[3]);
    vec3 fir=mix(vec3(0.051,0.291,0.319),ink,0.469);
    vec3 silver=mix(vec3(0.361,0.79,0.951),ice,0.391);
    vec3 sun=mix(vec3(0.759,0.839,1.0),sky,0.337);
    float light=u_p.x;
    vec2 p=metres(q-vec2(1.011-0.381*narrow,-0.033));
    float beam=exp(-1.417*length(p));
    float fill=exp(-0.941*abs(p.x+0.871*p.y));
    vec3 mist=mix(fir,silver,0.619*fill+0.331*beam);
    vec3 c=mix(plate,mist*brightness,0.333)*(0.391+0.513*light);
    float range=0.47+0.671*farPlane;
    float deep=exp2(4.671*air.r);
    float foreground=exp2(5.19*air.b);
    float haze=exp2(5.473*air.g);
    float middle=1.0-exp(-0.453*haze*range);
    float nearBank=1.0-exp(-0.19*foreground);
    vec3 glow=mix(silver,sun,0.69*beam);
    c+=mist*light*farPlane*(0.0023+0.031*fill)*gaps*deep;
    vec3 reflected=glow*light*(0.037+0.079*fill+0.397*beam)*gaps;
    c=mix(c,reflected,farPlane*middle);
    c=mix(c,mist*light*(0.021+0.153*beam),nearBank);
    c+=sun*light*0.451*beam*beam*beam*(1.0-0.43*middle)*farPlane;
    c+=vec3(0.0009,0.0013,0.0019)+0.331*u_pal[0];
    float border=length((fn-0.5)*vec2(0.919,0.773));
    float knee=0.117+0.421*smoothstep(0.233,0.579,border);
    return c*inversesqrt(1.0+pow(luma709(c)/knee,2.0));
  }
`;
