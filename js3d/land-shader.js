/* =====================================================================
 * Myths Fight 3D — land-shader.js  (docs/07 « Terrain »)
 * Ground, road, court and river painted PER PIXEL: no texture, sharp at any zoom, no large flat triangles.
 * Each half of the map takes the palette and the patterns of its people; the river is the border.
 * Used by js3d/land3d.js. Peoples: 0 olympe · 1 khemet · 2 asgard · 3 svarga.
 * ===================================================================== */
const LAND_PAL = {
  //         ground: base, light, dark  | shore, rock a, rock b      | road a, road b, rut        | slabs x3, joint                          | accents x2           | flowers x2          | water shallow, deep
  olympe: ['#b0aa5b', '#cfbb69', '#8c9b50', '#cdb888', '#d3c8b0', '#b5a78c', '#c9ab7a', '#bd9d6c', '#a58557', '#e6decb', '#d8cdb6', '#efe9dc', '#a39470', '#3f7cb0', '#d6a640', '#d2513c', '#9a7cc0', '#58b3b4', '#1f6f8e'],
  khemet: ['#dcbd84', '#e7cd98', '#cfab70', '#6b563c', '#cf9f68', '#b58450', '#c79c66', '#ba8d58', '#a37848', '#e3c996', '#d6b780', '#ecd7ac', '#a5814f', '#2f9f9a', '#c4523a', '#e8c65a', '#6f94d0', '#5aa79a', '#24697a'],
  asgard: ['#7f8f6a', '#93a078', '#697b5f', '#77787a', '#8a939e', '#69727f', '#84796a', '#776c5e', '#625849', '#a0a8ae', '#8d969e', '#b2b9bd', '#59595a', '#69b8dc', '#c49a4a', '#e9eef2', '#a08cc8', '#4f8ca0', '#1c4a66'],
  svarga: ['#6a9a48', '#86ad52', '#4b7f40', '#a8623f', '#93806a', '#75655a', '#b9694a', '#ab5b3e', '#8f4830', '#d8a878', '#c99464', '#e4bd8f', '#7e4a34', '#d9822b', '#b23a4e', '#e88aa6', '#f2c14e', '#4fa896', '#1f6a6c'],
};
const LAND_KINDS = ['olympe', 'khemet', 'asgard', 'svarga'];

const LAND_NOISE = `
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return .55*vn(p)+.3*vn(p*2.1+7.)+.15*vn(p*4.3+13.); }
uniform vec3 uP[114]; uniform float uK[6]; uniform vec4 uR[3]; uniform int uN, uM; uniform float uMid[2]; uniform float uHalfW, uTime, uLite, uBend;
float riverX(float z){ return (1.6*sin(z*.07)+.8*sin(z*.17+1.)-.67)*(.45+.55*smoothstep(16.,32.,abs(z)))*(1.-uBend*smoothstep(8.,25.,-z)); }
vec3 P(int s,int i){ return uP[s*19+i]; }
/* map -> coordinates along the nearest road; its number in r */
vec2 onRoad(vec2 g,int i){ if(uN==1) return g; vec2 d=g-uR[i].xy; return vec2(d.x*uR[i].z-d.y*uR[i].w,d.y*uR[i].z+d.x*uR[i].w); }
vec2 local(vec2 g,out int r){ r=0; if(uN==1) return g; vec2 best=g; float bd=1e9;
  for(int i=0;i<3;i++){ if(i>=uN) break; vec2 l=onRoad(g,i); float e=max(0.,abs(l.x)-uHalfW),k=e*e+l.y*l.y; if(k<bd){bd=k;best=l;r=i;} } return best; }
float between(vec2 g){ float m=1e3,w=.7*sin(g.x*.09)+.4*sin(g.x*.21+2.); for(int i=0;i<2;i++) if(i<uM) m=min(m,abs(g.y-uMid[i]-w)); return m; }
/* small lakes where rivers meet (x, z, half width, half depth): how far inside the water, negative on land ; same outline as lakeAt in land3d.js */
uniform vec4 uL[2]; uniform int uNL;
float lake(vec2 g){ float m=-1e3; for(int i=0;i<2;i++) if(i<uNL){ vec2 d=(g-uL[i].xy)*vec2(uL[i].w/uL[i].z,1.); float a=atan(d.y,d.x); m=max(m,uL[i].w*(1.+.07*sin(a*3.+uL[i].y)+.05*sin(a*5.+1.))-length(d)); } return m; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
/* irregular slabs: x = cell hash, y = distance to the joint */
vec2 slabs(vec2 p){ vec2 n=floor(p),f=fract(p),mr,mg; float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),o=.18+.64*vec2(hh(n+g),hh(n+g+57.)),r=g+o-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  md=8.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),o=.18+.64*vec2(hh(n+g),hh(n+g+57.)),r=g+o-f; if(dot(mr-r,mr-r)>.0001) md=min(md,dot(.5*(mr+r),normalize(r-mr))); }
  return vec2(hh(n+mg+3.),md); }
/* running bond of rectangles of size s */
vec2 ashlar(vec2 p, vec2 s){ p/=s; float r=floor(p.y); p.x+=.5*mod(r,2.)+.13*hh(vec2(r,4.)); vec2 c=vec2(floor(p.x),r),f=fract(p); vec2 e=min(f,1.-f)*s; return vec2(hh(c+9.),min(e.x,e.y)); }
`;

const LAND_FRAG = `
varying vec3 vW; varying vec3 vN;
uniform vec4 uZ[4], uC[6]; uniform vec2 uSanc; uniform float uRoad, uEnd;
${LAND_NOISE}
float greekKey(vec2 q){ q=vec2(fract(q.x)*7.,q.y*7.); vec2 c=floor(q); if(c.y<0.||c.y>6.) return 0.;
  if(c.y==0.||c.y==6.) return 1.; if(c.y==1.) return c.x==0.?1.:0.; if(c.y==5.) return (c.x==0.||c.x==5.)?1.:0.; if(c.y==4.) return (c.x!=1.&&c.x!=6.&&c.x!=4.)?1.:(c.x==4.?0.:0.);
  if(c.y==3.) return (c.x==0.||c.x==2.||c.x==5.)?1.:0.; return (c.x==0.||(c.x>=2.&&c.x<=5.))?1.:0.; }
vec3 land(){
  vec2 g=vW.xz; float px=max(length(dFdx(g)),length(dFdy(g))); int rn; vec2 p=local(g,rn);
  float off=p.x-riverX(p.y), ad=abs(off), mid=between(g); int sd=off>0.?1:0, s=rn*2+sd; float K=uK[s], aw=min(ad,3.25-lake(g));   // aw: from the middle of the nearest water
  float n1=fb(g*.085+K*17.), n2=fb(g*.36+3.), n3=vn(g*2.6), fine=1.-smoothstep(.05,.22,px);
  /* --- open ground: three tones with drawn edges, then the character of each land --- */
  float w=.012+px*.12, t=n1+.24*(n2-.5);
  vec3 c=P(s,0); c=mix(c,P(s,1),.75*smoothstep(.53-w,.53+w,t)); c=mix(c,P(s,2),.7*(1.-smoothstep(.40-w,.40+w,t)));
  c=mix(c,P(s,2),.28*(1.-smoothstep(.30-w,.30+w,t)));
  float blade=vn(vec2(p.x*7.+p.y*2.,p.y*2.6)); if(K!=1.) c*=1.+(smoothstep(.55,.75,blade)-.35)*.13*fine;
  float slope=clamp(vN.y,0.,1.), out1=max(0.,abs(p.y)-20.);
  if(K==1.){                                                   /* red land: wind ripples; black land: silt and fields along the river */
    float rp=sin((p.x*.42+p.y*.9+n2*2.6)*4.6); c*=1.+.05*smoothstep(.55,.95,rp)*fine-.035*smoothstep(.5,.95,-rp)*fine;
    float bank=aw+(n2-.5)*5.; float field=(1.-smoothstep(9.4-px,9.4+px,bank))*step(abs(vW.y),3.);
    vec2 q=vec2(p.x-riverX(p.y),p.y); vec2 cell=floor(q/vec2(3.1,4.2)); vec2 f=abs(fract(q/vec2(3.1,4.2))-.5)*vec2(3.1,4.2); float dyke=min(1.55-f.x,2.1-f.y);
    float hc=hh(cell+5.); vec3 crop=hc<.4?vec3(.42,.55,.24):hc<.72?vec3(.62,.62,.27):vec3(.36,.27,.18);
    crop*=1.+.12*sin(q.x*16.)*fine; crop=mix(vec3(.46,.36,.24),crop,smoothstep(.12,.12+px+.02,dyke)); c=mix(c,crop,field*.92);
  } else if(K==2.){                                            /* moss and heath under melting snow */
    c=mix(c,vec3(.47,.38,.36),.45*smoothstep(.6,.6+w,fb(g*.2+40.)));
    float sn=t+.02*min(out1,14.)+.05*max(vW.y,0.)+.10*(1.-smoothstep(6.,30.,abs(abs(p.x)-52.)))-.09*(1.-smoothstep(3.,12.,aw));
    c=mix(c,P(s,2)*.8,.55*smoothstep(.565-w,.565+w,sn)); float k=smoothstep(.60-w,.60+w,sn)*smoothstep(.45,.62,slope);
    vec3 snow=mix(vec3(.80,.87,.95),vec3(.93,.95,.98),smoothstep(.645,.675,sn+.1*(n3-.5))); c=mix(c,snow*.98,k);
  } else if(K==0.){                                            /* dry meadow, limestone showing through */
    float sf=fb(g*.24+60.)+.16*(vn(g*1.5)-.5),st=smoothstep(.735,.735+w,sf); c=mix(c,P(s,7),.35*smoothstep(.66,.70,sf)); c=mix(c,P(s,4)*(.86+.2*n3),st*.85);
  } else { c=mix(c,P(s,3),.6*smoothstep(.62,.62+w,fb(g*.17+80.))); }
  /* flowers: tiny round dabs, in drifts */
  if(fine>0.&&K!=1.&&K!=2.){ vec2 q=p*2.3,i=floor(q); float h=hh(i+11.); vec2 o=fract(q)-.5-(vec2(hh(i+2.),hh(i+5.))-.5)*.55; float drift=smoothstep(.57,.70,fb(g*.16+K*9.+25.));
    if(h<.62*drift){ vec3 fl=hh(i+31.)<.6?P(s,15):P(s,16); c=mix(c,fl,fine*(1.-smoothstep(.13,.13+px*2.3,length(o)))); } }
  /* steep faces: layered rock */
  float rk=1.-smoothstep(.70,.86,slope); if(rk>0.&&vW.y>.15){ if(K==1.) rk*=.0; float ly=vn(vec2(vW.y*2.6+n2*1.6,(p.x+p.y)*.16)); c=mix(c,mix(P(s,4),P(s,5),smoothstep(.4,.6,ly)),rk); }
  /* building ground: slightly calmer, thin dotted border ; laid out along its own road, which is not always the nearest one near a corner of the triangle */
  float rim=0.;
  for(int r=0;r<3;r++){ if(r>=uN) break; vec2 o=onRoad(g,r); for(int i=0;i<4;i++){ vec4 z=uZ[i]; vec2 d=min(o-z.xz,z.yw-o); float e=min(d.x,d.y); if(e>-.1){ float in1=smoothstep(-px,px,e); c=mix(c,mix(P(s,1),P(s,9),.35),.20*in1); float along=d.x<d.y?o.y:o.x; rim=max(rim,(1.-smoothstep(.05,.05+px,abs(e-.1)))*step(.45,fract(along*.8))); } } }

  /* banks */
  float wet=smoothstep(-.05,-.42,vW.y); c=mix(c,P(s,3),smoothstep(-.03,-.14,vW.y+(n2-.5)*.10)); c=mix(c,P(s,3)*.55,wet);
  /* --- road: beaten earth, then the paving of the sacred way, worn out towards the front --- */
  float rough=(fb(vec2(p.x*.55,sign(p.y)*9.))-.5)*1.1, rd=abs(p.y)-(uRoad+rough), base=abs(p.x-(sd==1?uSanc.y:uSanc.x)), inEnd=uEnd-abs(p.x);
  c=mix(c,mix(P(s,6),P(s,7),.5),.55*(1.-smoothstep(0.,1.5,rd))*step(0.,inEnd)*(vW.y>-.2?1.:0.));
  if(rd<px&&inEnd>0.){
    vec3 r=mix(P(s,6),P(s,7),smoothstep(.47,.53,fb(vec2(p.x*.35,p.y*.9)))); float az=abs(p.y+.35*(n2-.5))/uRoad; r=mix(r,P(s,8),.5*smoothstep(.20,.27,az)*(1.-smoothstep(.45,.53,az)));
    r*=1.+.10*(n3-.5); float pb=hh(floor(p*3.7)); if(pb>.93) r=mix(r,P(s,5),.7*fine*(1.-smoothstep(.16,.24,length(fract(p*3.7)-.5))));
    if(K==2.) r=mix(r,vec3(.82,.88,.94),.8*smoothstep(.60,.62,n2+.5*(az-.72)));
    vec2 q=K==0.?slabs(p*vec2(.78,.92)):K==1.?ashlar(p,vec2(1.75,1.02)):K==2.?slabs(p*vec2(1.05,1.15)):ashlar(p.yx,vec2(1.08,.54));
    float un=K==0.?1.15:K==2.?.9:1.; float jw=(K==3.?.035:.05)*un, wear=1.-smoothstep(6.,34.,base), keep=step(q.x*.82+.22*n1,wear*1.08);
    vec3 sl=q.x<.3?P(s,9):q.x<.68?P(s,10):P(s,11); sl*=.94+.10*n3; sl=mix(sl*.86,sl,smoothstep(jw,jw+.09,q.y));
    vec3 st=mix(mix(P(s,12),r,.35),sl,smoothstep(jw-px*.7,jw+px*.7,q.y)); r=mix(r,st,keep*(1.-smoothstep(-.35-px,-.35+px,abs(p.y)-uRoad+.1)));
    float kb=abs(abs(p.y)-uRoad+.18); float ks=fract(p.x/1.25+.5*step(0.,p.y)); float kj=min(ks,1.-ks)*1.25; if(kb<.24&&hh(vec2(floor(p.x/1.25+.5*step(0.,p.y)),sign(p.y)))<wear*1.25+.12&&ad>4.2) r=mix(r,P(s,10)*(.84+.18*(1.-smoothstep(.0,.2,kb)))*(.62+.38*smoothstep(.02,.05+px,kj)),1.-smoothstep(.23-px,.24,kb));
    c=mix(c,r,smoothstep(px,-px,rd)); }
  /* --- court of the Sanctuary: one pattern per people --- */
  vec2 uc=g-uC[s].xy, u=vec2(uc.x*uC[s].z-uc.y*uC[s].w,uc.y*uC[s].z+uc.x*uC[s].w); float r0=length(u),an=atan(u.y,u.x);
  if(r0<13.){
    vec3 A=P(s,13),B=P(s,14),pv; float edge=0.; vec3 d1=P(s,9),d2=P(s,10),d3=P(s,11),jo=P(s,12);
    if(K==1.){ vec2 h=vec2(8.4,7.1); vec2 e2=h-abs(u); float e=min(e2.x,e2.y); edge=e; vec2 q=ashlar(u,vec2(1.5,1.1)); pv=mix(jo,q.x<.4?d1:q.x<.75?d2:d3,smoothstep(.03-px,.03+px,q.y));
      float al=e2.x<e2.y?u.y:u.x; if(e<1.55){ pv=d3; if(e>.30&&e<1.25){ float g=fract(al/.62)-.5; float pet=length(vec2(g*.62,(e-.42)))-.27; pv=pet<0.?(mod(floor(al/.62),2.)==0.?A:B):d1; if(e>.95) pv=A*.75; } if(abs(e-.27)<.05||abs(e-1.28)<.05) pv=jo*.8; } }
    else if(K==3.){ float R=7.3+.55*abs(cos(an*8.)); edge=R-r0; vec2 q=ashlar(vec2(an*5.2,r0),vec2(1.02,.62)); pv=mix(jo,q.x<.4?d1:q.x<.75?d2:d3,smoothstep(.03-px,.03+px,q.y));
      float p1=5.55+.95*pow(abs(cos(an*8.)),.7), p2=5.35+.55*pow(abs(sin(an*8.)),.7); if(r0>5.0){ pv=mix(d1,d3,.5); if(r0<p1) pv=B; if(r0<p1-.16) pv=mix(d3,vec3(.95,.72,.62),.6); if(r0<p2) pv=A; if(r0<p2-.13) pv=mix(d3,A,.35); }
      if(abs(r0-5.)<.09||abs(edge-.32)<.06) pv=A; float bd=abs(fract(an/6.2832*48.)-.5); if(abs(r0-6.95)<.09&&bd<.16&&r0>p1) pv=B; }
    else if(K==2.){ edge=7.5-r0+.5*(n2-.5); vec2 q=slabs(u*1.0+3.); pv=mix(jo,q.x<.35?d1:q.x<.7?d2:d3,smoothstep(.05-px,.05+px,q.y)); pv*=.94+.12*n3;
      if(r0>5.35&&r0<6.55){ vec2 a2=ashlar(vec2(an*6.,r0-5.35),vec2(1.571,1.2)); pv=mix(jo,mix(d2,d1,a2.x)*.86,smoothstep(.04-px,.04+px,a2.y)); vec2 g=vec2(fract(an*6./1.571+.5*mod(floor((r0-5.35)/1.2),2.)+.13*hh(vec2(0.,4.)))-.5,(r0-5.95)); g.x*=1.571; float hr=hh(vec2(floor(an*6./1.571),7.));
        float ru=min(abs(g.x)+step(.36,abs(g.y))*9.,min(abs(g.y-.5*g.x*(hr>.5?1.:-1.)-.1)+step(.24,abs(g.x-.1))*9.,abs(g.y+.9*g.x+.1)+step(.2,abs(g.x-.12))*9.+step(hr,.4)*9.)); pv=mix(pv,A,.85*(1.-smoothstep(.045,.045+px,ru))); }
      if(abs(r0-5.3)<.07||abs(r0-6.6)<.07) pv=jo*.8; pv=mix(pv,vec3(.84,.9,.95),.85*smoothstep(.62,.64,n2+.12*(r0-6.))); }
    else { edge=7.7-r0; vec2 q=ashlar(vec2(an*5.,r0),vec2(1.12,.86)); pv=mix(jo,q.x<.35?d1:q.x<.7?d2:d3,smoothstep(.03-px,.03+px,q.y));
      if(r0>5.75&&r0<6.95){ pv=mix(d3,vec3(1),.2); float g=greekKey(vec2(an/6.2832*46.,(r0-5.95)/.8)); if(px<.16) pv=mix(pv,A,g); else pv=mix(pv,A,.5); }
      if(abs(r0-5.72)<.07||abs(r0-6.98)<.07) pv=B; }
    float worn=smoothstep(.70,.72,fb(u*.5+20.)+.02); pv=mix(pv,P(s,7),worn*.8); pv*=.95+.08*n3;
    c=mix(c,c*.72,1.-smoothstep(0.,.55,-edge)); c=mix(c,jo*.85,smoothstep(-px,px,edge+.12)); c=mix(c,pv,smoothstep(-px,px,edge));
  }
  c=mix(c,mix(P(s,9),vec3(1.),.25),.62*rim);   /* the border of the building grounds, above bank, road and court: always whole */
  /* deck of the bridge: cross laid slabs, joint in the middle where the two peoples meet */
  if(ad<4.1&&abs(p.y)<uRoad+.35&&vW.y>-.02){ vec2 q=ashlar(vec2(p.y,off),vec2(K==2.?9.:1.9,K==2.?.42:.72)); vec3 a=K==2.?mix(vec3(.45,.34,.24),vec3(.56,.44,.31),q.x):mix(P(s,10),P(s,11),q.x); a*=.9+.12*n3; c=mix(P(s,12)*.8,a,smoothstep(.03-px,.03+px,q.y)); c=mix(c,P(s,14),(1.-smoothstep(.07,.07+px,abs(ad-.10)))); }
  /* slow cloud shadows + large scale variation */
  float cl=(1.-uLite)*smoothstep(.45,.70,vn(g*.034+vec2(uTime*.012,uTime*.005))); c*=mix(vec3(1.),vec3(.86,.89,.94),cl); c*=.96+.08*vn(g*.05+90.);
  return c*.66;
}
`;

const WATER_FRAG = `
varying vec3 vW;
${LAND_NOISE}
vec3 river(){
  vec2 g=vW.xz; float px=max(length(dFdx(g)),length(dFdy(g))); int rn; vec2 p=local(g,rn); float off=p.x-riverX(p.y),ad=abs(off),mid=between(g); int s=rn*2+(off>0.?1:0),a0=rn*2,b0=rn*2+1; float bank=off,ad0=ad,lk=lake(g),k1=smoothstep(-1.5,1.5,lk);
  float e=3.25+.22*max(0.,abs(p.y)-22.)-ad; if(uM>0&&2.35-mid>e){ e=2.35-mid; p=g.yx; off=mid; ad=9.; } if(uNL>0) e=smax(e,lk,2.5); if(uM>0) bank=mix(bank,g.x-uL[0].x,k1); float mw=1.6+2.4*k1,m=smoothstep(-mw,mw,bank+(fb(g*.5)-.5)*2.); vec3 sh=mix(P(a0,17),P(b0,17),m), dp=mix(P(a0,18),P(b0,18),m);
  if(uM>0){ int o=uN==2?1-rn:rn==1?(abs(g.y-uMid[0])<abs(g.y-uMid[1])?0:2):1; float k=.5*(1.-smoothstep(.5,6.,mid)); sh=mix(sh,mix(P(o*2,17),P(o*2+1,17),m),k); dp=mix(dp,mix(P(o*2,18),P(o*2+1,18),m),k); }   // both roads share the water between them
  if(uN==3&&uM==0){ float k=1.-smoothstep(1.,8.,length(g-uL[0].xy)); sh=mix(sh,(P(0,17)+P(2,17)+P(4,17))/3.,k); dp=mix(dp,(P(0,18)+P(2,18)+P(4,18))/3.,k); }   // three lands around one lake
  float n=fb(vec2(off*.55,p.y*.22-uTime*.16)); n=mix(n,fb(g*.3+vec2(uTime*.03,uTime*.02)),k1); float t=clamp(e/(2.6+2.2*k1)+(n-.5)*.5,0.,1.);   // a lake is calmer, and deepens slowly
  vec3 c=mix(sh,mix(sh,dp,.62),smoothstep(.30,.34,t)); c=mix(c,dp,smoothstep(.62,.66,t));
  float fine=1.-smoothstep(.07,.26,px); float l=vn(vec2(off*2.4+.5*sin(p.y*.6),p.y*.42-uTime*.55)); c=mix(c,vec3(.80,.92,.94),.30*fine*(1.-k1)*smoothstep(.83,.87,l)); c=mix(c,vec3(.80,.92,.94),.24*fine*k1*smoothstep(.84,.88,vn(vec2(g.x*.55+.4*sin(g.y),g.y*2.1+uTime*.16))));
  float f=e-.16-.16*mix(sin(uTime*.9+p.y*.8),sin(uTime*.7+g.x*.5+g.y*.4),k1)-.22*(vn(vec2(p.y*1.7,uTime*.35))-.5); c=mix(c,vec3(.90,.95,.94),.75*(1.-smoothstep(.10,.10+px,abs(f))));
  c=mix(c,sh*1.12,.5*(1.-smoothstep(.2,.55,e)));
  float gl=hh(floor(p*4.)+floor(uTime*1.6+hh(floor(p*4.))*8.)); c+=.30*fine*step(.991,gl)*(1.-smoothstep(.10,.2,length(fract(p*4.)-.5)));
  bool inl=uNL>0&&lk>0.; if(uK[s]==2.&&ad0>1.&&(inl||ad<8.)){ vec2 h=inl?g:p,q=slabs(h*.8+vec2(0.,inl?0.:-uTime*.02)); float ed=min(q.y,ad0-1.05-.7*vn(h*1.1)); if(uNL>0) ed=min(ed,abs(lk)-.1); if(inl) ed=min(ed,min(2.7+1.2*vn(h*.6)-lk,mid-1.)); if(q.x>.62&&ed>.07) c=mix(c,ed>.13?vec3(.86,.92,.96):vec3(.62,.78,.86),.92); }
  return c*.70;
}
`;

/* Lambert material (keeps lights, shadows and fog of the scene) whose colour comes from `land()` or `river()` */
function landMaterial(kind, uniforms, opts) {
  const m = new THREE.MeshLambertMaterial(opts || {});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (kind === 'water' ? WATER_FRAG : LAND_FRAG))
      .replace('#include <color_fragment>', 'diffuseColor.rgb = ' + (kind === 'water' ? 'river()' : 'land()') + ';');
  };
  m.customProgramCacheKey = () => 'land-' + kind;
  return m;
}

/* Light scenery: `land()` is costly, so it is painted once, seen from above, into two pictures (the playable area, then the surroundings, coarser) that the ground only reads afterwards.
 * No drifting cloud shadows, the rest looks the same. boxes = [near, far], each [x0, z0, width, depth] ; meshes = what is painted. */
function bakeLand(uniforms, meshes, boxes) {
  const paint = new THREE.ShaderMaterial({ uniforms: uniforms, vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: LAND_FRAG + 'void main(){ gl_FragColor=vec4(land(),1.); }' });
  const sc = new THREE.Scene(), was = renderer.getRenderTarget(); for (const m of meshes) sc.add(new THREE.Mesh(m.geometry, paint));
  const maps = boxes.map((b, i) => {
    const rt = new THREE.WebGLRenderTarget(i ? 1024 : 3072, i ? 1024 : 1536, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: true }); rt.texture.anisotropy = 4;
    const cam = new THREE.OrthographicCamera(-b[2] / 2, b[2] / 2, b[3] / 2, -b[3] / 2, 1, 400); cam.position.set(b[0] + b[2] / 2, 200, b[1] + b[3] / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, 0, cam.position.z);
    renderer.setRenderTarget(rt); renderer.render(sc, cam); return rt;
  });
  renderer.setRenderTarget(was); paint.dispose();
  const m = new THREE.MeshLambertMaterial(), box = boxes.map((b) => new THREE.Vector4(b[0], b[1], b[2], b[3]));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNear: { value: maps[0].texture }, uFar: { value: maps[1].texture }, uBox: { value: box } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform sampler2D uNear, uFar; uniform vec4 uBox[2];')
      .replace('#include <color_fragment>', 'vec2 a=(vG-uBox[0].xy)/uBox[0].zw, b=(vG-uBox[1].xy)/uBox[1].zw, e=min(a,1.-a)*uBox[0].zw; diffuseColor.rgb=mix(texture2D(uFar,vec2(b.x,1.-b.y)).rgb,texture2D(uNear,vec2(a.x,1.-a.y)).rgb,smoothstep(0.,3.,min(e.x,e.y)));');
  };
  m.customProgramCacheKey = () => 'land-baked';
  return { material: m, maps: maps };
}
