// SPDX-License-Identifier: Apache-2.0

// The two panes have different legacy control ranges. Bind those
// expressions at assembly time so the existing window is unchanged.
export function rainLenses(
  density: string, focus: string, drainage = '',
): string {
  return `// Spread a finite water lens over the pupil. A defocused drop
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
  float coverage=smoothstep(0.531,0.791,life.y+0.321*${density}+0.309*dampPatch+0.237*wash-0.241*dry);
  // Reserve the full footprint of the defocus disc at the adhesion
  // site. A uniform jitter plus a square cell clip cuts flat chords
  // out of the brightest beads. Faint unresolved mist joins the fog.
  float focus=${focus};
  float coc=0.891*focus/pitch;
  float radius=0.89*size;
  float width=length(vec2(1.37*radius,1.17*coc));
  float freedom=clamp(0.489-width,0.019,0.373);
  coverage*=1.0-smoothstep(0.321,0.479,width);
  vec2 d=(fract(q)-0.5-(h-0.5)*(2.0*freedom))*pitch;
  d=turn(-0.317*k)*d;
  vec2 raw=d;
${drainage}  d.x+=(h.y-0.5)*0.371*d.y;
  d.x*=1.0+(h.x-0.457)*0.271;
  d.y*=0.891+0.213*life.x-0.147*cling;
  d.x*=1.0-0.143*cling*clamp(d.y/(size*pitch),-1.0,1.0);
  vec4 drop=cap(d,raw,pitch*size*0.89,coverage,aa);
  drop.z*=1.0-smoothstep(0.469,0.499,max(abs(fract(q.x)-0.5),abs(fract(q.y)-0.5)));
  return drop;
}
vec4 strongest(vec4 a,vec4 b) {return a.z>b.z?a:b;}
`;
}
