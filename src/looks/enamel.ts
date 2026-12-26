// SPDX-License-Identifier: Apache-2.0
import { FILM_PIXEL } from './film-gate.js';
import { glsl } from './shared.js';
import { RADIANCE } from './radiance.js';
import { LEADING } from './leading.js';
import { MOVING_AIR } from './house-lights.js';

// Each lobe has a painted vine. The surrounding quarries use the
// blue, unpainted part of the same sheet. A single lamp shines
// through the whole window and catches the silvered foliage.
export const ROSETTE = RADIANCE + FILM_PIXEL + LEADING + MOVING_AIR + glsl`
  struct Cut {
    float edge;
    vec2 normal;
  };
  void score(inout Cut foil,float distance,vec2 axis) {
    if(abs(distance)<foil.edge) {
      foil.edge=abs(distance);
      foil.normal=sign(distance)*axis;
    }
  }
  vec3 renderLook(vec2 uv,vec2 fn) {
    float aspect=u_resolution.x/u_resolution.y;
    float size=0.51+0.49*smoothstep(0.5,1.24,aspect);
    vec2 p=framePoint(fn)/size;
    float t=TAU*drift();
    float n=floor(u_p.x+0.5);
    float arc=TAU/n;
    vec2 q=p+0.0021*vec2(brush(p*11.1+u_seed.xy),brush(p*9.71+u_seed.wz));
    float r=length(q);
    vec2 normal=q/max(0.0001,r);
    vec2 tangent=vec2(-normal.y,normal.x);
    float angle=r>0.001?atan(q.y,q.x):0.0;
    float a=(angle-PI*0.5)/arc;
    float sector=mod(floor(a+0.5),n);
    float turnIn=fract(a+0.5)-0.5;
    float theta=turnIn*arc;
    float wire=u_p.y*0.391+0.00091;
    float border=0.461;
    float hub=0.097;
    Cut foil=Cut(abs(r-border),sign(r-border)*normal);
    vec2 seed=hash22(vec2(sector,11.371)+u_seed.wz);
    vec2 st=vec2(0.5);
    float footprint=1.0;
    float red=0.0;
    float gold=0.0;
    float enamel=0.0;
    float thickness=1.0;
    float boss=0.0;
    if(r>border) {
      float pitch=0.211-0.073*u_complexity;
      vec2 grid=turn(0.7854)*q/pitch;
      vec2 cell=fract(grid)-0.5;
      vec2 edge=(0.5-abs(cell))*pitch;
      score(foil,edge.x,turn(-0.7854)*vec2(-sign(cell.x),0));
      score(foil,edge.y,turn(-0.7854)*vec2(0,-sign(cell.y)));
      seed=hash22(floor(grid)+u_seed.xy);
      // Leave most quarries clear. Pick grain from several different
      // regions using an independent cut angle for each piece.
      vec2 stock=turn(seed.y*TAU)*cell;
      vec2 field=vec2(0.137,0.081)+stock*vec2(0.127,0.093);
      if(seed.x>0.337) field=vec2(0.389,0.263)+stock*vec2(0.129,0.231);
      if(seed.y>0.793) field=vec2(0.231,0.673)+stock*vec2(0.249,0.317);
      st=field;
      footprint=0.237/pitch;
      enamel=0.537*u_p.w;
      red=0.871*smoothstep(0.623,0.931,seed.x);
      thickness=0.081+0.33*seed.y;
    } else if(r>0.403) {
      score(foil,r-0.403,normal);
      float cut=(fract(a*2.0)-0.5)*arc*0.5;
      float x=(cut<0.0?-0.25:0.25)*arc-cut;
      score(foil,r*sin(x),sin(x)*normal-cos(x)*tangent);
      seed=hash22(vec2(mod(floor(a*2.0),n*2.0),13.0)+u_seed.yw);
      st=0.5+0.53*(seed-0.5)+vec2(cut/arc,(r-0.431)*3.64)*0.71;
      footprint=3.17;
      enamel=0.413*u_p.w;
      red=step(0.5,seed.x);
      gold=1.0-step(0.5,seed.x);
      thickness=0.731+0.671*seed.y;
    } else if(r>hub) {
      score(foil,r-0.403,normal);
      score(foil,r-hub,normal);
      float width=0.421*arc;
      vec2 leaf=vec2((r-0.251)/0.137,theta/width);
      float span=length(leaf);
      vec2 gradient=normal*leaf.x/0.137+tangent*leaf.y/(r*width);
      float speed=max(0.01,length(gradient));
      float edge=(span-1.0)*span/speed;
      // The gradient vanishes at the middle of a petal.
      if(span>0.31) score(foil,edge,gradient/speed);
      if(span<1.0) {
        vec2 paint=turn(-0.47+0.39*(seed.x-0.5))*leaf;
        st=vec2(0.503,0.491)+paint*vec2(0.373,0.351)+(seed-0.5)*0.217;
        footprint=0.657*max(7.31,1.0/(r*width));
        red=0.069*seed.x+0.931*mod(sector,2.0);
        enamel=0.191+0.793*u_p.w;
        thickness=0.431+0.913*seed.y;
      } else {
        // Long triangular remnants nest between the petals.
        float offset=fract(a)-0.5;
        float cut=theta;
        score(foil,r*sin(cut),sin(cut)*normal+cos(cut)*tangent);
        seed=hash22(vec2(mod(floor(a),n),3.91)+u_seed.wz);
        st=0.5+0.43*(seed-0.5)+vec2((r-0.251)*1.197,offset*0.431);
        footprint=2.183;
        gold=0.331+0.373*seed.x;
        red=0.731;
        thickness=0.413;
      }
    } else {
      score(foil,r-hub,normal);
      float bead=0.061+0.0091*cos(angle*n);
      float k=0.0091*n*sin(angle*n)/max(0.019,r);
      vec2 dir=normal+k*tangent;
      float slope=max(1.0,length(dir));
      score(foil,(r-bead)/slope,dir/slope);
      st=vec2(0.51,0.431)+q*vec2(1.37,2.321);
      footprint=2.579;
      seed=vec2(0.27,0.49);
      red=1.0;
      gold=step(r,bead);
      boss=gold;
      thickness=0.941+0.51*gold;
    }
    float lod=log2(max(1.0,941.0*footprint*filmPixel()/size));
    vec3 sampleColor=textureLod(u_material,st,lod).rgb;
    float painted=smoothstep(0.013,0.239,sampleColor.r);
    float intensity=luma709(sampleColor);
    vec3 cool=gel(u_pal[1]),warm=gel(u_pal[2]),honey=gel(u_pal[3]);
    vec3 tone=mix(mix(cool,warm,red),honey,gold);
    float base=min(1.31,0.019+1.41*sampleColor.b*sampleColor.b+0.217*intensity);
    vec3 pane=tone*base;
    float density=0.67+0.571*brush(21.3*p+seed*3.19);
    pane*=mix(1.0,clamp(density,0.167,1.0),0.693);
    vec3 leaf=mix(vec3(1,0.771,0.433),honey,0.71);
    pane=mix(pane,leaf*intensity*1.71,enamel*painted);
    float wind=carry(p*vec2(2.91,3.917)+u_seed.xz,vec2(1.97,-0.79),0.173);
    float light=p.x+0.419*p.y+0.573*sin(t+0.73)+0.137*sin(u_theta+1.91);
    float sun=bell(3.531*light)+0.37*bell(8.17*(light-0.71));
    float slag=brush(st*vec2(11.71,13.73)+u_seed.wx);
    float key=(0.247+1.893*sun)*exp2(2.31*wind+1.17*slag);
    float daylight=(0.19+0.973*u_p.z)*key;
    vec3 beam=normalize(vec3(cos(t+0.37),sin(t+0.37),0.67));
    float sheen=bell((dot(beam.xy,p)+0.137*sin(t+0.417))*13.3);
    vec3 c=pane*daylight*thickness;
    vec2 pupil=q*17.0+beam.xy*0.57;
    float glint=spot(pupil*5.31)+0.071*spot(pupil*1.73);
    c+=leaf*glint*2.71*boss;
    c+=leaf*bell((r-0.055)*173.0)*boss*daylight*0.211;
    float refractLight=dot(foil.normal,beam.xy);
    float bevel=bell((foil.edge-wire*1.93)/0.0031);
    float pearl=bell((0.71*slag+0.217*refractLight-0.63*sin(t+seed.y))*7.71);
    c+=leaf*(0.063+1.073*sheen+0.873*pearl)*enamel*painted*intensity*key;
    c+=mix(tone,leaf,0.49)*(0.033+0.091*pearl)*bevel*key;
    c=joint(c,p,foil.edge*size,foil.normal,size*(wire+0.00037*grainField(p,173.0)),beam,0.39+1.417*daylight);
    c+=u_pal[0]*0.39+cool*0.00171+honey*0.0063*key;
    float side=smoothstep(0.17,0.471,abs(fn.x-0.5));
    float knee=0.151+0.231*side+0.273*smoothstep(0.641,0.931,fn.y);
    float y=luma709(c)/knee;
    return c/mix(1.0+y,sqrt(1.0+y*y),0.433)+leaf*glint*boss*0.317;
  }
`;
