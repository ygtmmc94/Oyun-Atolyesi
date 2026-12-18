'use strict'
const T=THREE,V=(...a)=>new T.Vector3(...a),$=id=>document.getElementById(id),{sin,cos,abs,min,max,PI}=Math,clamp=T.MathUtils.clamp
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.07,1250),renderer=new T.WebGLRenderer({antialias:false})
document.body.append(renderer.domElement)
// The scene stores painted colour, without film lighting. The second pass lays
// ink on high contrast edges, screens the midtones and adds paper tooth.
const buffer=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace,samples:2})
const screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
const pixel=new T.Vector2(),motion={value:0},cover={value:1}
screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:{picture:{value:buffer.texture},pixel:{value:pixel},motion,cover},
 vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 tex;uniform sampler2D picture;uniform vec2 pixel;uniform float motion,cover;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
 vec3 paint(vec2 uv){return pow(texture2D(picture,uv).rgb,vec3(.4545));}
 float value(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){
 vec3 c=paint(tex);
 float v=value(c);
 vec2 d=pixel*.94;
 float a=value(paint(tex+d.xy)),b=value(paint(tex-d.xy));
 float e=value(paint(tex+vec2(d.x,-d.y))),f=value(paint(tex-vec2(d.x,-d.y)));
 float edge=max(abs(v-a),max(abs(v-b),max(abs(v-e),abs(v-f))));
 vec3 ink=vec3(.022,.029,.059);
 vec2 pt=gl_FragCoord.xy;
 float grain=hash(pt);
 vec2 dots=fract(mat2(.85,-.53,.53,.85)*pt/3.95)-.5;
 float plate=1.-smoothstep(.14,.34,length(dots));
 float screen=4.*v*(1.-v);
 c=mix(c,ink,.26*plate*screen);
 c=mix(c,ink,smoothstep(.135,.46,edge)*.71*(1.-.66*v));
 vec2 q=tex-vec2(mix(.5,.68,cover),.5);q.x*=pixel.y/pixel.x;
 float r=length(q),theta=atan(q.y,q.x);
 float fline=hash(vec2(floor(theta*142.),13.));
 float taper=smoothstep(.36+fline*.36,.97,r)*motion;
 c=mix(c,mix(ink,vec3(1.,.98,.9),step(.46,fline)),taper*step(.76,fract(theta*142.))*.7);
 c*=vec3(1.,.994,.966);c+=(grain-.5)*.048;
 gl_FragColor=vec4(c,1.);
 }`
})))
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 let h=Math.round(min(innerHeight*devicePixelRatio,1200,2100/camera.aspect)),w=Math.round(h*camera.aspect)
 buffer.setSize(w,h);pixel.set(1/w,1/h);renderer.setSize(w,h,false)
}
onresize=resize;resize()
scene.fog=new T.FogExp2(0xaac3cc,.0029)
const ambient=new T.HemisphereLight(0xfff7e9,0x7290ac,2.1)
const sun=new T.DirectionalLight(0xfff8db,2.27);sun.position.set(-4,6,1)
scene.add(ambient,sun)
function mesh(g,m,parent=scene){let o=new T.Mesh(g,m);parent.add(o);return o}
const basic=color=>new T.MeshBasicMaterial({color}),solid=color=>new T.MeshLambertMaterial({color})
const sky=mesh(new T.SphereGeometry(980,40,28),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 d;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
void main(){
 vec3 v=normalize(d);float h=max(v.y,0.);
 vec2 q=v.xz*vec2(2.,5.)/(.18+h);
 float n=noise(q)*.6+noise(q*2.2)*.24+noise(q*5.)*.16;
 vec3 col=mix(vec3(.82,.855,.79),vec3(.102,.33,.59),smoothstep(.01,.63,h));
 col=mix(col,vec3(.55,.71,.76),smoothstep(.512,.516,n));
 col=mix(col,vec3(.999,.961,.84),smoothstep(.564,.569,n));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`}))
let seed=347
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function texture(n,draw){let c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const glow=texture(128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'white');g.addColorStop(.25,'#ffffff55');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,128,128)})
function flare(parent,color,size){let o=new T.Sprite(new T.SpriteMaterial({map:glow,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));parent.add(o);o.scale.setScalar(size);return o}
const box=new T.BoxGeometry(),batches=[],blocks=[]
function batch(mat,count,geo=box){let o=new T.InstancedMesh(geo,mat,count);scene.add(o);o.frustumCulled=false;batches.push(o);return o}
const roofs=batch(solid(0x88959c),6000),trim=batch(basic(0xffce7a),4000),blue=batch(basic(0x344452),3000),road=batch(basic(0x526375),2000),pavement=batch(basic(0xaab1ad),2700)
const walls=['#bfc9c7','#a2b9c1','#e3d8c4','#90b4c5','#c4cecc','#93a8b3'].map((color,i)=>{
 const map=texture(1024,c=>{
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const pen='#172632'
 rect(0,0,1024,1024,color)
 const pitch=[64,32,64,64,32,64][i]
 for(let y=0;y<1024;y+=32){
 rect(0,y,1024,2,pen)
 if(i%2===0)rect(0,y+2,1024,2,'#f7f0d9')
 for(let x=0;x<1024;x+=pitch){
 let a=x+(i%2?2:7),w=pitch-(i%2?4:15),h=i===2?19:24
 rect(a,y+4,w,h,pen)
 rect(a+3,y+8,w-5,h-6,rand()<.042?'#ffd098':['#3d5365','#29404f','#718c9a','#344a5d'][Math.floor(rand()*4)])
 rect(a+3,y+8,w-5,3,'#182738aa')
 if(rand()<.55){
 c.fillStyle='#bbcfd5aa';c.beginPath();c.moveTo(a+4,y+9);c.lineTo(a+w*.69,y+9);c.lineTo(a+4,y+h);c.fill()
 }
 if(i!==4)rect(a+w*.52,y+5,2,h,pen)
 if(i===2||i===3)rect(a,y+13,w,1.5,pen)
 if(i%2===0)rect(a-1,y+4+h,w+3,2,'#fff8ea')
 }}
 for(let x=0;x<1024;x+=i%2?256:128){
 rect(x,0,12,1024,pen);rect(x+3,0,7,1024,color);rect(x+3,0,2,1024,'#faf6de')
 }
 for(let y=0;y<1024;y+=i%2?256:128){
 rect(0,y,1024,9,pen);rect(0,y,1024,4,'#edebd9')
 }
 // Uneven pen hatching marks the returns of the concrete bays.
 for(let x=0;x<1024;x+=128)for(let y=0;y<1024;y+=6){
 c.strokeStyle='#14263799';c.lineWidth=1.1;c.beginPath();c.moveTo(x+12,y);c.lineTo(x+17+rand()*7,y-6);c.stroke()
 }
 })
 map.anisotropy=4;map.wrapT=T.RepeatWrapping
 const m=new T.MeshBasicMaterial({map})
 m.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 wp;varying vec3 sideN;varying vec2 corner;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
 wp=(instanceMatrix*vec4(position,1.)).xyz;
 sideN=normal;corner=uv;vMapUv.y=uv.y*instanceMatrix[1][1]/113.+fract(instanceMatrix[3].x*.053+instanceMatrix[3].z*.127);`)
 shader.fragmentShader='varying vec3 wp;varying vec3 sideN;varying vec2 corner;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float facing=dot(sideN,normalize(vec3(-.73,.3,.42)));
 vec2 edge=min(corner,1.-corner)/max(fwidth(corner),vec2(.00001));
 float shade=facing<0.?.49:1.;
 vec3 lit=diffuseColor.rgb*shade;
 lit+=vec3(.001,.022,.042)*(1.-shade);
 if(facing<0.&&fract((gl_FragCoord.x+gl_FragCoord.y*.58)/5.)<.17)lit*=.58;
 if(min(edge.x,edge.y)<1.08)lit=vec3(.006,.013,.024);
 diffuseColor.rgb=lit;
 `)
 }
 return batch(m,1200)
})
const beams=batch(basic(0x263441),11000),rail=batch(solid(0xece6cb),6000)
const red=batch(basic(0xbd3432),2000),vents=batch(solid(0xc4c6bf),11000),fins=batch(solid(0x405869),9000),crown=batch(solid(0x86959b),2000,new T.CylinderGeometry(.46,.68,1,8))
const tar=batch(basic(0x354958),3500),chalk=batch(basic(0xf6e8c2),14000)
let matrix=new T.Matrix4()
function put(o,x,y,z,w,h,d){o.setMatrixAt(o.count++,matrix.makeScale(w,h,d).setPosition(x,y,z))}
let cx,cz
function city(p){
 let a=Math.round(p.x/60),b=Math.round(p.z/60)
 if(cx!=null&&abs(a-cx)<2&&abs(b-cz)<2)return
 cx=a;cz=b;blocks.length=0;batches.forEach(o=>o.count=0)
 for(let i=a-14;i<=a+14;i++){
 put(road,i*60,-.3,b*60,60,.5,1800)
 put(trim,i*60,.01,b*60,.15,.02,1800);put(trim,a*60,.01,i*60+(b-a)*60,1800,.02,.15)
 for(let j=b-14;j<=b+14;j++){
 seed=(Math.imul(i,7919)^Math.imul(j,36791)^5890137)>>>0;rand();rand()
 let x=i*60+30,z=j*60+30,w=29+rand()*13,d=28+rand()*14,h=24+rand()**1.6*145
 if((i+j)%3===0)h=146+rand()*65
 if(j===-1&&(i===0||i===-1))h=73
 if(j===-2&&i===0)h=188
 const style=Math.floor(rand()*6),light=style%2?blue:trim
 put(pavement,x,.2,z,48,.5,48)
 if(Math.abs(i-a)<=10&&Math.abs(j-b)<=10){
 for(let k=-4;k<=4;k++){
 put(chalk,x-30+k,.06,z-22,.49,.02,2.9)
 put(chalk,x-22,.06,z-30+k,2.9,.02,.49)
 }
 for(let k=-2;k<=2;k++){
 put(chalk,x-33,.03,z+k*9,.1,.02,4.2);put(chalk,x+k*9,.03,z-33,4.2,.02,.1)
 }
 }
 function tower(w,d,y,height){
 put(walls[style],x,y+height/2,z,w,height,d)
 put(roofs,x,y+height,z,w+.6,1,d+.6)
 put(tar,x,y+height+.52,z,w-1,.06,d-1)
 put(pavement,x,y+height+.59,z,w-2,.1,d-2)
 put(style===1||style===2?light:beams,x,y+height-.9,z,w+.7,.16,d+.7)
 blocks.push({x,z,w:w/2+.6,d:d/2+.6,h:y+height+.6,base:y})
 }
 tower(w,d,0,h)
 if(rand()<.44){tower(w*.68,d*.68,h,13);h+=13}
 put(tar,x+1.6,h+.68,z-1.4,13,.075,12)
 put(roofs,x,h+1.6,z,10,3,9)
 for(let k of [-1,1]){
 put(vents,x+3*k,h+3.3,z,3,.7,6)
 put(beams,x+3*k,h+3.67,z,2.3,.09,5.4)
 }
 if(style===2||style===5){
 put(crown,x,h+4,z,14,8,14)
 for(let k of [-1,1])put(rail,x+4*k,h+9,z,.34,14,.34)
 }
 for(let k of [-1,1]){
 for(let m=0;m<3;m++)put(fins,x+k*(w*.5-1.3-m*.54),h*.5,z-d*.5,.25,h,.28)
 put(beams,x+k*(w*.5-1.2),h*.5,z-d*.5,2,h,.2)
 }
 if(style===4)for(let k=1;k<=3;k++)put(rail,x,h-2*k,z,w+.22,.16,d+.22)
 for(let k of [-1,1]){
 put(rail,x+k*(w/2-.75),h*.5,z+d/2,.95,h,.95)
 put(beams,x+w/2,h*.5,z+k*(d/2-.75),.95,h,.95)
 }
 if(style%2===1)for(let k=-2;k<=2;k++)put(vents,x+k*3,h+1.35,z-8,2.45,1.67,3.2)
 if(rand()<.45){
 put(roofs,x,h+10,z,.45,20,.45);put(red,x,h+20,z,.8,.94,.8)
 for(let s of [-1,1])put(red,x+s*w*.445,h+.77,z-d*.435,.55,.52,.55)
 }
 if(style===1||style===4)for(let s of [-1,1])put(fins,x+s*w*.49,h*.5,z+d*.5,.56,h,.42)
 }}
 batches.forEach(o=>o.instanceMatrix.needsUpdate=true)
}
const pad=new T.Group();scene.add(pad);pad.position.set(0,132,0)
function slab(parent,mat,x,y,z,w,h,d){
 const piece=mesh(box,mat,parent);piece.position.set(x,y,z);piece.scale.set(w,h,d);return piece
}
const concrete=solid(0x8c9b9b),iron=solid(0x364656)
slab(pad,iron,0,-66.22,0,11.9,131.9,11.9)
slab(pad,concrete,0,-.17,0,12,.32,12)
const traffic=[]
for(let i=0;i<120;i++){
 let car=new T.Group();scene.add(car);traffic.push(car)
 let body=mesh(box,basic([0xffac3f,0xa02d2e,0xe4e7de,0x26384e][i%4]),car);body.scale.set(1.9,1.1,4.4)
 slab(car,basic(0x1d2e3b),0,.66,0,1.78,.42,2.7)
 slab(car,body.material,0,.91,.05,1.69,.1,1.48)
 for(let s of [-1,1]){
 let lamp=mesh(box,basic(s>0?0xffedbb:0xff4325),car);lamp.position.z=s*2;lamp.scale.set(1.72,.33,.08)
 }
}
const hero=new T.Group();scene.add(hero)
const black=basic(0x080b16),paper=basic(0xfffae7),mint=basic(0xe2fffc),orb=new T.SphereGeometry(1,24,16)
function part(group,m,x,y,z,w,h,d){let o=mesh(orb,m,group);o.position.set(x,y,z);o.scale.set(w,h,d);return o}
function cord(group,m,pts,r=.006){
 return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),18,r,7,false),m,group)
}
// Model the big dark shapes of a comic page first. A small, bright reflected
// strip defines the opposite edge. Pencil strokes break up the shadow boundary.
function pigment(base,shadow,highlight,bounce){
 const uniforms={}
 for(let [name,col] of Object.entries({base,shadow,highlight,bounce}))uniforms[name]={value:new T.Color(col)}
 return new T.ShaderMaterial({uniforms,
 vertexShader:`varying vec3 normalV,eye;varying vec2 cloth;
 void main(){
 vec4 pt=modelViewMatrix*vec4(position,1.);
 normalV=normalMatrix*normal;eye=-pt.xyz;cloth=uv;
 gl_Position=projectionMatrix*pt;
 }`,
 fragmentShader:`uniform vec3 base,shadow,highlight,bounce;
 varying vec3 normalV,eye;varying vec2 cloth;
 void main(){
 vec3 N=normalize(normalV),V=normalize(eye);
 float edge=dot(N,V);
 vec3 L=normalize(vec3(-.65,.81,.43));
 float k=dot(N,L)+.052*sin(cloth.y*17.+cloth.x*12.);
 float shine=dot(N,normalize(L+V));
 vec3 ink=vec3(.001,.002,.006);
 vec3 c=mix(ink,shadow,smoothstep(-.28,-.235,k));
 c=mix(c,base*(.77+.29*k),smoothstep(.085,.112,k));
 c=mix(c,highlight,smoothstep(.915,.959,shine)*.84);
 if(edge<.42&&N.x>.05)c=mix(c,bounce,smoothstep(.42,.7,1.-edge));
 if(edge<.22)c=mix(c,highlight,.7);
 vec2 pos=gl_FragCoord.xy;
 float s=fract((pos.y+.62*pos.x+sin(cloth.x*12.)*2.)/3.3);
 if(k<.23&&k>-.29&&s<.28)c*=.23;
 if(edge<.135)c=ink;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
 })
}
const scarlet=pigment(0xe33732,0x811329,0xffc5a0,0xff7752)
const cobalt=pigment(0x205694,0x071633,0x9fe3ff,0x367cb8)
const ivory=pigment(0xfff6da,0xb0c9d3,0xffffff,0x87c3dd)
function shape(parent,m,rows,n=32){
 let xyz=[],uv=[],faces=[]
 for(let j=0;j<rows.length;j++){
 const [y,w,d,z=0,x=0]=rows[j]
 for(let i=0;i<=n;i++){
 const a=i*2*PI/n,k=j*(n+1)+i
 xyz.push(x+sin(a)*w,y,z+cos(a)*d)
 uv.push(i/n,j/(rows.length-1))
 if(j&&i)faces.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
 }}
 let last=(rows.length-1)*(n+1)
 for(let i=1;i<n-1;i++)faces.push(0,i+1,i,last,last+i,last+i+1)
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals()
 // Smooth the seam at the spine.
 const N=g.attributes.normal
 for(let j=0;j<rows.length;j++){
 const k=j*(n+1),a=V().fromBufferAttribute(N,k).add(V().fromBufferAttribute(N,k+n)).normalize()
 N.setXYZ(k,a.x,a.y,a.z);N.setXYZ(k+n,a.x,a.y,a.z)
 }
 return mesh(g,m,parent)
}
function patch(parent,m,points){
 let g=new T.BufferGeometry(),indices=[]
 for(let i=1;i+1<points.length;i++)indices.push(0,i,i+1)
 g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex(indices)
 m.side=T.DoubleSide;return mesh(g,m,parent)
}
const torso=new T.Group(),head=new T.Group(),limbs=[]
hero.add(torso);torso.add(head);head.position.set(0,.591,-.055)
shape(hero,cobalt,[[-.299,.135,.108],[-.247,.207,.148],[-.165,.213,.152],[-.051,.18,.124]])
shape(torso,scarlet,[[-.125,.189,.129],[-.041,.177,.118],[.058,.17,.125],[.144,.207,.136],[.29,.264,.153],[.402,.298,.164],[.454,.27,.144],[.529,.114,.10],[.64,.092,.1,-.027]])
shape(hero,black,[[-.154,.207,.153],[-.107,.203,.146]])
shape(hero,scarlet,[[-.138,.213,.158],[-.113,.207,.149]])
// Chin, jaw, brow, crown. Lens plates follow the curvature of the mask.
shape(head,scarlet,[[-.036,.044,.062,-.083],[-.008,.087,.108,-.065],[.053,.128,.137,-.04],[.135,.148,.164,-.014],[.211,.154,.169,.003],[.271,.137,.146,.014],[.319,.092,.107,.013],[.341,.029,.045,.013]])
for(let s of [-1,1]){
 let lens=(m,f,off)=>patch(head,m,[[.014,.081,-.187],[.067,.083,-.178],[.124,.142,-.135],[.16,.251,-.081],[.083,.21,-.166],[.022,.161,-.192]].map(([x,y,z])=>[s*(.078+(x-.078)*f),.153+(y-.153)*f,z-off]))
 lens(black,1.11,.005);lens(paper,.79,.019)
 cord(head,black,[[s*.146,.181,-.057],[s*.159,.187,.014],[s*.104,.185,.135],[s*.018,.156,.161]],.005)
 cord(head,black,[[s*.028,.327,-.057],[s*.074,.317,.069],[s*.11,.213,.126],[s*.071,.086,.127]],.003)
 part(torso,scarlet,s*.128,.339,-.092,.154,.114,.081).rotation.z=s*.1
 part(torso,cobalt,s*.18,.23,.007,.076,.133,.123).rotation.z=-s*.32
 for(let j=0;j<3;j++)part(torso,scarlet,s*.065,.171-j*.082,-.104+j*.007,.071,.05,.03)
 // Split ivory chevrons wrap continuously over the shoulders.
 for(let dir of [-1,1]){
 const points=pts=>pts.map(([x,y,z])=>[x*s,y,dir*z])
 patch(torso,black,points([[0,.144,.179],[.143,.275,.189],[.331,.43,.086],[.172,.379,.197],[0,.242,.196]]))
 patch(torso,paper,points([[0,.165,.185],[.134,.282,.197],[.305,.413,.118],[.168,.36,.198],[0,.225,.205]]))
 patch(torso,black,points([[0,.042,.145],[.093,.175,.173],[.04,.149,.183],[0,.17,.192]]))
 }
 for(let arm of [true,false]){
 const root=new T.Group(),end=new T.Group();(arm?torso:hero).add(root);root.add(end)
 root.position.set(s*(arm?.294:.11),arm?.395:-.203,0);end.position.y=arm?-.406:-.498
 if(arm){
 shape(root,cobalt,[[-.442,.054,.062],[-.39,.071,.069],[-.326,.069,.075],[-.242,.098,.099],[-.183,.105,.102],[-.117,.088,.087],[-.049,.106,.109],[.045,.085,.092],[.08,.03,.05]])
 part(root,scarlet,-s*.014,-.043,0,.119,.134,.119)
 part(root,cobalt,-s*.008,-.22,-.041,.081,.13,.068)
 part(root,cobalt,s*.019,-.216,.044,.073,.129,.058)
 part(root,cobalt,0,-.402,.017,.073,.078,.067)
 shape(end,cobalt,[[-.368,.056,.052],[-.268,.068,.066],[-.165,.084,.089],[-.084,.091,.102],[-.026,.082,.088],[.021,.059,.064]])
 shape(end,scarlet,[[-.368,.062,.059],[-.247,.076,.077],[-.17,.088,.093],[-.102,.097,.109]])
 shape(end,black,[[-.155,.093,.101],[-.143,.095,.102]])
 shape(end,ivory,[[-.145,.095,.102],[-.12,.097,.108]])
 part(end,scarlet,0,-.406,-.001,.061,.087,.074)
 part(end,scarlet,-s*.056,-.428,-.057,.024,.061,.03).rotation.z=-s*.49
 for(let k=0;k<4;k++){
 const z=-.053+k*.034
 let finger=part(end,scarlet,.003,-.501,z,.023,.066-k*.004,.019)
 finger.rotation.x=(k-1.5)*.12
 }
 }else{
 shape(root,cobalt,[[-.526,.056,.07],[-.469,.078,.087],[-.399,.081,.089],[-.339,.094,.112],[-.187,.117,.132],[-.088,.12,.135],[.006,.109,.127],[.08,.075,.072]])
 part(root,cobalt,s*.029,-.233,-.034,.092,.187,.108).rotation.z=-s*.074
 part(root,cobalt,0,-.162,.058,.109,.198,.081)
 part(root,cobalt,0,-.48,-.014,.082,.099,.087)
 shape(end,cobalt,[[-.461,.058,.071],[-.356,.056,.068],[-.229,.077,.094,.02],[-.154,.091,.098,.023],[-.064,.079,.091],[.028,.071,.072]])
 shape(end,scarlet,[[-.474,.061,.082],[-.404,.063,.074],[-.337,.065,.08],[-.235,.085,.099,.019],[-.162,.096,.105,.021]])
 shape(end,ivory,[[-.213,.091,.108,.021],[-.187,.096,.108,.021]])
 shape(end,scarlet,[[-.559,.083,.169,-.09],[-.503,.088,.168,-.088],[-.453,.074,.117,-.042],[-.399,.061,.071]])
 shape(end,black,[[-.578,.081,.164,-.091],[-.551,.086,.176,-.09]])
 shape(end,pigment(0x92554b,0x40212d,0xe8af88,0xde9977),[[-.581,.076,.157,-.092],[-.578,.076,.157,-.092]])
 for(let j=0;j<5;j++)slab(end,black,0,-.583,-.186+j*.048,.09,.003,.007)
 }
 limbs.push({s,arm,root,end})
 }}
// Silhouette ink uses an inverted hull. Its width scales with the camera distance.
const outline=new T.ShaderMaterial({side:T.BackSide,
 vertexShader:`void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);p.xyz+=n*max(.004,-p.z*.00225);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`void main(){gl_FragColor=vec4(.017,.02,.042,1.);}`})
const strokes=[]
hero.traverse(o=>{if(o.isMesh&&[scarlet,cobalt,ivory].includes(o.material))strokes.push(o)})
for(let o of strokes)mesh(o.geometry,outline,o)
const webCord=new T.Group();scene.add(webCord)
const coverLine=mesh(new T.CylinderGeometry(.006,.009,1,8),paper,webCord)
mesh(coverLine.geometry,outline,coverLine)
function coverPose(){
 const narrow=camera.aspect<1.02
 const drift=sin(time*.42)
 camera.position.set(4+drift*7,226+drift*4,-45+time%600*.001)
 camera.lookAt(-9,0,-114+drift*4);camera.rotateZ(.49+drift*.048)
 let dist=narrow?max(4.95,3.04/camera.aspect):3.34
 hero.position.copy(V(0,0,-dist).applyQuaternion(camera.quaternion)).add(camera.position)
 hero.quaternion.copy(camera.quaternion)
 hero.rotateZ(-.175+.035*drift);hero.rotateY(PI+.27)
 torso.rotation.set(-.19,.015,.105)
 head.rotation.set(.064,-.36+sin(time*.6)*.075,.142)
 const down=V(0,-1,0)
 for(let {s,root,end,arm} of limbs){
 let reach=s===-1
 let bone=arm?(reach?V(-.79,.59,-.15):V(.9,.17,.4)):(reach?V(-.26,-.85,-.34):V(.83,.34,-.68))
 let tip=arm?(reach?V(-.11,.97,-.22):V(.21,-.89,-.35)):(reach?V(.34,-.94,.13):V(.77,-.15,-.71))
 bone.y+=sin(time*1.36+s)*.042
 root.quaternion.setFromUnitVectors(down,bone.normalize())
 end.quaternion.setFromUnitVectors(down,tip.normalize().applyQuaternion(root.quaternion.clone().invert()))
 if(arm&&reach){
 let a=end.localToWorld(V(0,-.45,0)),delta=V(.68,1.6,-.3).applyQuaternion(camera.quaternion)
 coverLine.position.copy(a).addScaledVector(delta,.5);coverLine.scale.y=delta.length()
 coverLine.quaternion.setFromUnitVectors(up,delta.normalize())
 }
 }
}
const p=V(),v=V(),forward=V(),right=V(),keys=new Set(),balls=[],rings=[],cleared=[]
let yaw,time=0,mode='intro',anchor,length0,side=1,cool=0,hits=0,toast=0,air=0,audio,turn=0,shot=0
// Wind rises with airspeed.
let windGain,noiseTrack
function soundscape(){
 if(!audio||mode!=='play')return
 if(!windGain){
 const samples=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=samples.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 noiseTrack=(freq,type,vol,loop)=>{
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
 src.buffer=samples;src.loop=loop;filter.type=type;filter.frequency.value=freq
 src.connect(filter);filter.connect(gain);gain.connect(audio.destination)
 gain.gain.value=vol;src.start();return gain.gain
 }
 
 windGain=noiseTrack(385,'lowpass',0,true)
 }
 windGain.setTargetAtTime(.015+min(1,v.length()/60)**2*.17,audio.currentTime,.14)
}
function tone(hz,to,d=.16){
 if(!audio)return
 let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.connect(g);g.connect(audio.destination);o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.value=.07;g.gain.exponentialRampToValueAtTime(.001,t+d);o.start();o.stop(t+d)
}
function notice(msg,d=1.5){$('notice').textContent=msg;toast=d}
function basis(){forward.set(-sin(yaw),0,-cos(yaw));right.set(cos(yaw),0,-sin(yaw))}
const line=mesh(new T.CylinderGeometry(.024,.021,1,8),basic(0xfffdf0)),up=V(0,1,0)
mesh(line.geometry,outline,line)
const hoop=new T.TorusGeometry(4.2,.35,8,40),halo=new T.TorusGeometry(4.55,.08,5,32),arc=new T.TorusGeometry(4.86,.12,6,12,.62)
function ring(x,y,z){
 let o=new T.Group();scene.add(o);o.position.set(x,y,z);o.userData.mat=basic(0x00cfed)
 mesh(hoop,o.userData.mat,o);mesh(halo,basic(0x0b1d2b),o)
 for(let i=0;i<4;i++){let a=mesh(arc,basic(0xffffff),o);a.rotation.z=i*PI/2;let f=flare(o,0x94d8fa,5);f.position.set(4.2*cos(a.rotation.z),4.2*sin(a.rotation.z),0)}
 rings.push(o)
}
function remove(o,arr){arr.splice(arr.indexOf(o),1);scene.remove(o);o.traverse(c=>{if(c.material&&c.material!==mint)c.material.dispose()})}
const capacity=6,packs=[],spent=[]
let ammo=capacity,serial=0
function magazine(){
 $('stock').textContent=ammo+' / '+capacity
 $('cells').innerHTML=Array.from({length:capacity},(_,i)=>i<ammo?'<i class="full"></i>':'<i></i>').join('')
 $('supply').className=ammo<2?'low':''
}
const webTexture=texture(128,c=>{
 c.strokeStyle='#f5fff4';c.lineWidth=5;c.lineJoin='round'
 c.translate(64,64)
 for(let i=0;i<8;i++){
 c.beginPath();c.moveTo(0,0);c.lineTo(59,0);c.stroke()
 for(let r of [20,36,52]){c.beginPath();c.moveTo(r,0);c.quadraticCurveTo(r*.58,r*.22,r*.707,r*.707);c.stroke()}
 c.rotate(PI/4)
 }
})
function pack(q){
 let o=new T.Group();scene.add(o);o.position.copy(q)
 const tile=mesh(box,basic(0x164835),o);tile.rotation.z=PI/4;tile.scale.set(3.1,3.1,.18)
 const border=mesh(box,basic(0x76ff56),o);border.rotation.z=PI/4;border.scale.set(3.44,3.44,.12);border.position.z=-.1
 let web=mesh(new T.PlaneGeometry(3.66,3.66),new T.MeshBasicMaterial({map:webTexture,transparent:true}),o)
 web.position.z=.14
 flare(o,0x62ff48,7).position.z=.18
 packs.push(o)
}
function collect(dt){
 for(let o of [...packs]){
 const d=o.position.clone().sub(p),dist=d.length()
 if(dist>200){remove(o,packs);continue}
 if(ammo===capacity||dist>21)continue
 if(Math.hypot(d.x,d.z)>(ammo===0?13:10)&&!o.userData.pulling)continue
 if(obstruction(p,d.normalize(),dist)<dist-.2)continue
 o.userData.pulling=true
 if(dist>3){o.position.lerp(p,1-Math.exp(-dt*30));continue}
 burst(o.position,up,0x87ffa2,15,.92);spent.push(o.position.clone());remove(o,packs)
 let n=min(3,capacity-ammo);ammo+=n;magazine();tone(490,1500,.32);notice('+'+n+' AĞ TOPU',1.3)
 }
}
// Air routes and the linear challenge share the same flight and collision model.
const AIR_SPEED=142, EXIT_TIME=.68
let stagger=0,warning=0,crashFlash=0
const FINISH=1500,GLIDE=5,channels=[],bots=[],traps=[],bolts=[]
let race=false,health=3,kills=0,raceTime=0,immune=0,gliding=false,fuel=GLIDE,wingLock=false,jet=null,windExit=0,passes=0
const route=new T.Group();scene.add(route)
const teal=basic(0x0dc9df),lemon=basic(0xffcd35),crimson=basic(0xe82236)
const gateMesh=new T.TorusGeometry(6.5,.113,6,48),rotorMesh=new T.TorusGeometry(1.03,.105,5,20)
const wingSheets=[-1,1].map(s=>{
 const g=new T.BufferGeometry(),pts=[],tri=[]
 for(let i=0;i<=12;i++){
 const t=i/12
 pts.push(s*(.17+t*.99),.34-.09*t,.015,s*(.16+t),-.43+t*.68-.045*abs(sin(t*PI*3)),.062*sin(t*PI))
 if(i){let k=2*i;tri.push(k-2,k-1,k,k,k-1,k+1)}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(tri)
 const wing=mesh(g,new T.MeshBasicMaterial({color:0xe4fbff,side:T.DoubleSide,transparent:true,opacity:.85}),hero)
 for(let i=0;i<=3;i++){
 let t=i/3
 cord(wing,black,[[s*.16,.27,0],[s*(.16+t*.5),-.1+.28*t,.045],[s*(.16+t),-.43+t*.68,.062*sin(t*PI)]],.006)
 }
 wing.visible=false;return wing
})
function channel(x,y,z,len,uphill,axis='z',sign=-1){
 const group=new T.Group();route.add(group)
 group.position.set(x,y,z)
 const dir=V();dir[axis]=sign
 group.rotation.y=Math.atan2(-dir.x,-dir.z)
 const whorls=[]
 for(let j=0;j<=6;j++){
 let u=j/6
 let arc=new T.Group();group.add(arc)
 arc.position.set(0,uphill*u,-len*u)
 mesh(gateMesh,j%2?paper:teal,arc)
 if(j===0){
 let border=mesh(gateMesh,black,arc);border.scale.setScalar(1.04)
 }
 for(let i=0;i<4;i++){
 let chevron=new T.Group();arc.add(chevron);chevron.rotation.z=i*PI/2
 for(let s of [-1,1]){
 let bar=slab(chevron,j?teal:lemon,s*.54,5.62,0,1.47,.36,.17)
 bar.rotation.z=s*.56
 }
 }
 whorls.push(arc)
 }
 for(let i=0;i<8;i++){
 let a=i*PI/4,rail=slab(group,i%2?teal:paper,6.5*cos(a),6.5*sin(a)+uphill*.5,-len/2,.06,.06,Math.hypot(len,uphill))
 rail.rotation.x=Math.atan2(uphill,len)
 }
 channels.push({group,dir,whorls,len,uphill,used:false})
}
function windStep(dt){
 if(!jet){
 for(let c of channels){
 if(c.used&&!race&&p.clone().sub(c.group.position).dot(c.dir)< -10)c.used=false
 if(c.used||forward.dot(c.dir)<.22)continue
 // The entire sloping cylinder accepts entry, including a dive through its side.
 const offset=p.clone().sub(c.group.position),along=offset.dot(c.dir)
 if(along< -2||along>=c.len)continue
 const dist=max(0,along)
 offset.addScaledVector(c.dir,-along);offset.y-=c.uphill*dist/c.len
 if(offset.length()>7.15)continue
 c.used=true;jet={c,offset,entry:dist,dist};passes++
 anchor=swingState=null;grace=charge=0;gliding=false;launchAge=10
 yaw=Math.atan2(-c.dir.x,-c.dir.z);basis();turn=0;windExit=0
 burst(p,up,0x43ddff,24,1);tone(230,1190,.47);notice('HAVA KANALI!',.65)
 break
 }}
 if(!jet)return false
 const {c,offset,entry}=jet
 jet.dist=min(c.len,jet.dist+dt*AIR_SPEED)
 const u=jet.dist/c.len
 p.copy(c.group.position).addScaledVector(c.dir,jet.dist)
 p.y+=c.uphill*u
 p.addScaledVector(offset,Math.exp(-(jet.dist-entry)/12))
 v.copy(c.dir).multiplyScalar(AIR_SPEED);v.y=AIR_SPEED*c.uphill/c.len
 if(u>=1){
 jet=null;windExit=EXIT_TIME;v.copy(c.dir).multiplyScalar(99);v.y=3
 fuel=GLIDE;wingLock=false;cool=.1;burst(p,up,0xb5ffff,25,1);tone(740,185)
 }
 return true
}
function glideStep(dt,key){
 const held=key('ShiftLeft')||key('ShiftRight')
 if(!held&&fuel>1)wingLock=false
 if(!held||wingLock||fuel<=0){
 gliding=false
 if(anchor||grip)fuel=min(GLIDE,fuel+dt*2.1)
 return false
 }
 if(!gliding){
 gliding=true;anchor=swingState=null;charge=grace=0;launchAge=10;tone(245,530,.21)
 }
 fuel=max(0,fuel-dt)
 const speed=key('KeyS')?22:key('KeyW')?51:39
 v.addScaledVector(forward,(speed-v.dot(forward))*dt*3)
 v.addScaledVector(right,-v.dot(right)*dt*4.4)
 v.y+=(-3.15-v.y)*(1-Math.exp(-dt*9))
 p.addScaledVector(v,dt)
 if(fuel<=0){gliding=false;wingLock=true;notice('Süzülmek için ağla sallan',1.4)}
 return true
}
function hazard(z,x,y,kind){
 const g=new T.Group();route.add(g);g.position.set(x,y,-z)
 const half=kind===2?7.5:5.1
 slab(g,black,0,0,0,half*2,2.6,1.3)
 for(let i=-4;i<=4;i++){
 let piece=slab(g,i%2?lemon:crimson,i*half*.21,0,.69,half*.19,2.25,.1);piece.rotation.z=-.25
 }
 for(let s of [-1,1]){
 slab(g,black,s*(half-.28),0,0,.67,3.2,1.46)
 part(g,crimson,s*(half-.28),1.8,0,.39,.39,.39)
 }
 if(kind===3){g.rotation.z=PI/2;g.scale.x=2.75}
 traps.push({g,x,y,kind,half,spent:false})
}
function drone(z,x,y,hp){
 const bot=new T.Group();route.add(bot);bot.position.set(x,y,-z)
 part(bot,black,0,0,0,2.28,1.88,1.56)
 part(bot,scarlet,0,.05,.15,2.16,1.73,1.54)
 part(bot,black,0,.19,1.24,1.76,.93,.63)
 for(let s of [-1,1]){
 const eye=part(bot,lemon,s*.68,.21,1.83,.55,.195,.13);eye.rotation.z=s*.42
 slab(bot,black,s*2.34,.21,0,2.34,.34,.5)
 let rim=mesh(rotorMesh,black,bot);rim.position.set(s*3.1,.39,0);rim.rotation.x=PI*.36
 let blade=slab(rim,paper,0,0,0,2.02,.2,.18);blade.name='propeller'
 }
 slab(bot,black,0,2.77,0,5,.72,.25)
 const bar=slab(bot,crimson,0,2.77,.17,4.67,.47,.14)
 bot.userData={hp,maxHp:hp,bar,x,y,rounds:0,timer:0,blink:0,placed:false}
 bots.push(bot)
}
const orbShot=new T.SphereGeometry(.63,12,8)
function harm(reason,impact=false){
 if(mode!=='play'||(!impact&&immune>0))return
 health--;immune=impact?1.05:.85;crashFlash=.46
 burst(p,up,0xff381c,impact?42:22,impact?2.4:1.5);tone(270,58,.29)
 if(!health){die(reason);return}
 if(impact){
 anchor=grip=swingState=jet=null
 turn=windExit=charge=grace=jump=0;launchAge=10;gliding=false
 stagger=.43;cool=.39
 v.multiplyScalar(.38);v.y=-24
 }
 notice(reason+'  −1 CAN',1)
}
function barrierContact(h,from){
 // Project the swept body and extended arms onto the two axes of the moving beam.
 const g=h.g,rot=g.quaternion.clone().invert()
 const a=from.clone().sub(g.position).applyQuaternion(rot)
 const b=p.clone().sub(g.position).applyQuaternion(rot)
 const c=abs(cos(g.rotation.z)),s=abs(sin(g.rotation.z))
 const width=gliding||jet?1.24:.66,height=gliding||jet?.65:1.19
 const bounds=[h.half*g.scale.x+c*width+s*height,1.57+s*width+c*height,1.47]
 let enter=0,exit=1
 for(let i=0;i<3;i++){
 const start=a.getComponent(i),d=b.getComponent(i)-start,r=bounds[i]
 if(abs(d)<1e-8){if(abs(start)>r)return false;continue}
 const t1=(-r-start)/d,t2=(r-start)/d
 enter=max(enter,min(t1,t2));exit=min(exit,max(t1,t2))
 if(enter>exit)return false
 }
 return true
}
const previous=V()
function hitBot(o){
 let h=o.userData
 if(!h.hp)return
 h.hp--;h.blink=.17
 h.bar.scale.x=4.67*h.hp/h.maxHp;h.bar.position.x=(h.bar.scale.x-4.67)/2
 burst(o.position,up,0xffcf27,h.hp?12:45,h.hp?1.2:2.85)
 tone(460,h.hp?130:970,.19)
 if(h.hp)notice('İSABET!  '+h.hp+' CAN KALDI',.5)
 else{
 kills++;o.visible=false
 const restored=kills%4===0&&health<3
 if(restored)health++
 notice(restored?'4 DRON!  +1 CAN':ammo<capacity?'DRON DÜŞTÜ!  +1 AĞ':'DRON DÜŞTÜ!',.88)
 ammo=min(capacity,ammo+1);magazine()
 }
}
function challenge(dt){
 if(!race)return
 raceTime+=dt
 for(let h of traps){
 const dz=p.z-h.g.position.z
 h.g.visible=!h.spent&&dz<245&&dz> -22
 if(!h.g.visible||h.spent)continue
 if(h.kind===1)h.g.position.x=h.x+sin(raceTime*2.1)*5
 if(h.kind===2)h.g.rotation.z=raceTime*1.55
 if(barrierContact(h,previous)){
 h.spent=true;h.g.visible=false;harm('BARİYER',true)
 if(mode==='dead')return
 }}
 for(let o of bots){
 let h=o.userData,dz=p.z-o.position.z
 o.visible=h.hp>0&&dz<188&&dz> -20
 if(!o.visible)continue
 if(dz<143&&!h.placed){
 h.y=clamp(p.y+v.y*.42,12,211);h.placed=true
 }
 if(h.placed&&dz>42)h.y+=(p.y-h.y)*dt*.77
 o.position.x=h.x+sin(raceTime*1.9+o.position.z)*1.7
 o.position.y=h.y+sin(raceTime*3.1)*.83
 h.blink=max(0,h.blink-dt);o.scale.setScalar(1+h.blink*1.45)
 o.traverse(c=>{if(c.name==='propeller')c.rotation.z=raceTime*24})
 const level=min(2,Math.floor(-o.position.z/500))
 h.timer-=dt
 if(h.rounds<=level&&dz<72+level*11&&dz>14&&h.timer<=0&&!jet&&windExit<.24){
 const speed=54+level*6
 const lead=clamp(dz/(speed+max(0,-v.z)),.17,1.2)
 const aim=p.clone().addScaledVector(v,lead*.84).sub(o.position)
 aim.z=-lead*speed
 if(!gliding&&!anchor)aim.y-=min(7,10*lead*lead)
 let shot=mesh(orbShot,crimson,route);shot.position.copy(o.position)
 flare(shot,0xff7824,4.7)
 shot.userData={vel:aim.normalize().multiplyScalar(speed),life:2.6,speed,tracking:true}
 bolts.push(shot);tone(355,100,.2)
 h.rounds++;h.timer=.68-level*.075;warning=.6
 }
 if(o.position.distanceTo(p)<2.55){harm('DRON');if(mode==='dead')return}
 }
 for(let b of [...bolts]){
 // Track the approaching runner, then commit to a straight path so a late sidestep works.
 const data=b.userData
 if(data.tracking){
 const rel=p.clone().sub(b.position)
 const eta=rel.z/(data.speed+max(0,-v.z))
 if(eta<.34)data.tracking=false
 else{
 let aimed=rel.addScaledVector(v,eta*.84)
 if(!anchor&&!gliding&&!jet)aimed.y-=min(7,12*eta*eta)
 data.vel.lerp(aimed.normalize().multiplyScalar(data.speed),dt*14).setLength(data.speed)
 }
 }
 b.position.addScaledVector(data.vel,dt)
 let impact=b.position.distanceTo(p)<2.25
 if(impact||(b.userData.life-=dt)<=0){route.remove(b);bolts.splice(bolts.indexOf(b),1);b.children[0].material.dispose()}
 if(impact){harm('DRON ATIŞI');if(mode==='dead')return}
 }
 if(-p.z>=FINISH+5){
 mode='won';keys.clear();anchor=grip=null;v.set(0,0,0);tone(540,1500,.58)
 document.body.className='won';$('menu').hidden=false;$('result').textContent='BİTİŞ!'
 $('hint').textContent=raceTime.toFixed(1)+' sn  •  '+kills+' dron  •  '+passes+' kanal  •  '+hits+' halka'
 $('start').textContent='TEKRAR YARIŞ'
 if(windGain)windGain.setTargetAtTime(0,audio.currentTime,.04)
 }
}
const finishMap=texture(256,c=>{
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){c.fillStyle=(i+j)%2?'#101820':'#fff7e2';c.fillRect(i*32,j*32,32,32)}
})
const finishMat=new T.MeshBasicMaterial({map:finishMap})
function resetRoute(){
 for(let b of bolts)b.children[0].material.dispose()
 route.clear();channels.length=bots.length=bolts.length=traps.length=0
 jet=null;stagger=warning=crashFlash=windExit=immune=raceTime=kills=passes=0;health=3
 gliding=wingLock=false;fuel=GLIDE
 channel(0,128,-68,93,13)
 if(!race)return
 channel(3,109,-68,93,13)
 channel(-3,133,-384,99,20)
 channel(3,124,-733,105,18)
 channel(-2,182,-1114,106,15)
 // Keep the tubes clear. Early barriers leave a full escape lane, later ones
 // combine rotating sweeps and tall pylons across multiple flight heights.
 const layout=[
 [222,3,141,0],[222,3,122,0],[274,-4,118,3],[309,3,145,1],[351,-3,126,0],[351,4,176,0],
 [548,2,148,1],[535,-4,195,3],[581,-3,119,2],[623,4,173,3],
 [663,-3,133,1],[704,2,116,2],[704,-3,165,0],
 [903,2,138,2],[889,-4,186,3],[935,-3,161,3],[972,3,115,1],
 [1010,-3,194,2],[1050,2,136,2],[1090,-4,164,1],[1090,3,111,0],
 [1286,-3,140,1],[1270,3,188,3],[1311,3,122,2],[1350,0,163,2],
 [1391,-4,194,3],[1429,2,130,2],[1429,-3,167,1],[1470,-3,111,3]]
 for(let row of layout)hazard(...row)
 for(let row of [[270,-3,132,2],[361,4,145,2],[558,3,140,2],[646,-4,115,3],[722,3,154,2],
 [909,3,135,3],[993,-2,113,3],[1096,4,146,3],[1285,4,131,3],[1359,-4,124,3],[1434,3,151,4],[1496,-3,126,3]])drone(...row)
 for(let y=0;y<240;y+=24)for(let s of [-1,1])slab(route,finishMat,s*8.5,y+12,-1505,1.7,24,1)
}
function routeHUD(){
 route.visible=mode!=='intro'
 const label=$('channelHint')
 let closest=151,upcoming=null
 for(const c of channels){
 const toGate=c.group.position.clone().sub(p)
 const ahead=toGate.dot(c.dir)
 if(!c.used&&ahead>0&&Math.abs(c.group.position.y-p.y)<90&&ahead<=closest&&(!upcoming||ahead<closest||abs(c.group.position.y-p.y)<abs(upcoming.group.position.y-p.y))&&c.dir.dot(forward)>.22){
 closest=ahead;upcoming=c
 }
 }
 label.hidden=!upcoming||!!jet||!!grip||mode!=='play'
 if(!label.hidden){
 const dy=upcoming.group.position.y-p.y
 const dx=upcoming.group.position.clone().sub(p).dot(right)
 const arrow=(dy>4?'↑':dy< -4?'↓':'')+(dx>4?'→':dx< -4?'←':'')
 label.textContent='KANAL  '+Math.ceil(closest)+' m  '+(arrow||'◎')
 }
 if(race){
 $('stat').textContent='DRON'
 $('hits').textContent=String(kills).padStart(2,'0')
 $('goal').textContent='/ '+bots.length
 $('tally').textContent=hits+' HALKA'
 }
 $('race').hidden=false
 if(!race)$('race').textContent='♥'.repeat(health)
 if(race){
 $('race').textContent='ETAP '+min(3,1+Math.floor((-p.z-5)/500))+'/3   •   '+clamp(Math.floor(-p.z-5),0,1500)+' / 1500 m   •   '+'♥'.repeat(health)
 }
 $('wings').textContent='SÜZÜLME  '+fuel.toFixed(1)+' sn'
 if(jet||windExit>0)$('wings').textContent='RÜZGÂR  '+Math.round(v.length()*3.6)+' KM/SA'
 $('danger').hidden=mode!=='play'||(!jet&&stagger<=0&&warning<=0&&windExit<=0)
 $('danger').textContent=stagger>0?'DÜŞÜŞ!':jet||windExit>0?'» HIZLANDIN »':'DRON ATIŞI!  A / D'
 $('danger').className=jet||windExit>0?'boost':''
 $('hurt').style.opacity=String(crashFlash*1.7)
 for(let c of channels){
 let d=p.distanceTo(c.group.position)
 c.group.visible=d<255
 if(d<255)for(let a of c.whorls)a.rotation.z=time*.86
 }
}
function freeChannels(){
 if(race)return
 for(let c of [...channels])if(p.distanceTo(c.group.position)>375){
 route.remove(c.group);channels.splice(channels.indexOf(c),1)
 }
 if(channels.some(c=>c.group.position.distanceTo(p)<154)||grip||jet)return
 const axis=abs(forward.z)>.94?'z':abs(forward.x)>.94?'x':null
 if(!axis)return
 const other=axis==='x'?'z':'x',q=p.clone().addScaledVector(forward,115)
 q[other]=60*Math.round(q[other]/60)
 channel(q.x,clamp(p.y-9,12,190),q.z,88,13,axis,Math.sign(forward[axis]))
}
function reset(){
 resetRoute()
 pitch=-.42;swingState=null;grace=charge=0;launchAge=10;grip=lastWall=null;locked=false;jump=wallWait=0;for(let o of fx)o.visible=false
 cleared.length=spent.length=0;serial=0;ammo=capacity;magazine();hits=0;$('hits').textContent='00'
 p.set(0,133.3,-5);v.set(0,0,-28);yaw=turn=air=cool=shot=0;anchor=null;side=1;basis();city(p)
 for(let arr of [balls,rings,packs])for(let item of [...arr])remove(item,arr)
 ring(-10,116,-57);ring(9,131,-116);ring(-9,94,-178);ring(10,114,-178)
 camera.position.set(3,138,7)
}
function replenish(){
 freeChannels()
 for(let r of [...rings])if(r.position.distanceTo(p)>260)remove(r,rings)
 for(let list of [cleared,spent])while(list.length&&list[0].distanceTo(p)>340)list.shift()
 // Every intersection has two open cross streets. Move the ring into one of them.
 for(let i=1;i<=3&&rings.length<22;i++){
 let q=p.clone().addScaledVector(forward,60*i)
 q.x=Math.round(q.x/60)*60;q.z=Math.round(q.z/60)*60
 const close=c=>Math.hypot(c.x-q.x,c.z-q.z)<34
 if(q.distanceTo(p)<36||cleared.some(close)||rings.some(r=>close(r.position)))continue
 const lateral=[10,-8,7,-11,-9,8,-10,11][serial%8]
 if(abs(forward.z)>abs(forward.x))q.x+=lateral*Math.sign(right.x)
 else q.z+=lateral*Math.sign(right.z)
 q.y=clamp(p.y+v.y*.3+[5,-15,14,-6,-18,10,-12,2][serial++%8],12,191)
 ring(q.x,q.y,q.z)
 if(serial%3===0){
 let other=q.clone()
 const axis=abs(forward.z)>abs(forward.x)?'x':'z'
 other[axis]=120*Math.round(q[axis]/60)-q[axis]
 ring(other.x,q.y<100?q.y+15:q.y-15,other.z)
 }
 }
 // Place caches close enough to see while swinging. Follow the current street edge.
 let q=p.clone().addScaledVector(forward,clamp(v.dot(forward)*.88,28,49))
 const sideSign=(Math.floor((q.x+q.z)/68)%2===0?1:-1)
 const axis=abs(forward.z)>abs(forward.x)?'x':'z'
 q[axis]=60*Math.round(q[axis]/60)+sideSign*7.3
 q.y=clamp(p.y+clamp(v.y*.42,-11,9)-3,3,198)
 const close=c=>Math.hypot(c.x-q.x,c.z-q.z)<76
 if(!packs.some(o=>close(o.position))&&!spent.some(close)&&q.distanceTo(p)>21)pack(q)
}
const launch={x:0,z:0,w:6.1,d:6.1,h:132,base:0}
let near=[]
function nearby(){near=blocks.filter(b=>abs(b.x-p.x)<157&&abs(b.z-p.z)<157);near.push(launch)}
function obstruction(origin,dir,limit){
 let t=limit
 for(let b of near){
 let lo=0,hi=t
 for(let k of ['x','y','z']){
 let c=k==='y'?(b.h+b.base)/2:b[k],w=k==='x'?b.w:k==='z'?b.d:(b.h-b.base)/2
 let a=(c-w-origin[k])/(dir[k]||1e-8),d=(c+w-origin[k])/(dir[k]||1e-8)
 lo=max(lo,min(a,d));hi=min(hi,max(a,d))
 }
 if(hi>lo)t=lo
 }return t
}
function target(cursor){
 let best=null,cost=2
 for(let r of [...bots,...rings]){
 const foe=r.userData.hp!==undefined
 if(foe&&(!r.visible||r.userData.hp<=0))continue
 if(r.userData.hit)continue
 let d=r.position.clone().sub(p),dist=d.length();d.normalize()
 if(balls.filter(b=>b.userData.r===r).length>=(foe?r.userData.hp:1))continue
 let f=grip?d.dot(camera.getWorldDirection(V())):d.dot(forward),c=1-f+dist*.002
 let screenPoint=r.position.clone().project(camera)
 if(foe)c-=1
 if(cursor)c=Math.hypot((screenPoint.x-cursor.x)*camera.aspect,screenPoint.y-cursor.y)
 if(dist<(foe?112:140)&&f>.45&&c<cost&&abs(screenPoint.x)<1&&abs(screenPoint.y)<1&&obstruction(p,d,dist)>=dist-.1){cost=c;best=r}
 }return best
}
function fire(cursor){
 if(shot>0||mode!=='play')return
 if(ammo===0){notice('Ağ bitti! Yeşil ağ simgesine yaklaş.',1.6);tone(120,65);return}
 ammo--;magazine()
 let r=target(cursor),b=mesh(orb,basic(0xffffff));b.scale.setScalar(.39);b.position.copy(p).addScaledVector(forward,1)
 burst(b.position,forward,0x81fffb,9,.43);flare(b,0x59ffff,4)
 for(let i=0;i<6;i++)part(b,basic(0x83faff),0,0,i*1.3,1-i*.14,1-i*.14,1)
 let d=r?r.position.clone().sub(b.position).normalize():forward.clone()
 b.lookAt(b.position.clone().sub(d));b.userData={d,r,life:1.55};balls.push(b);shot=.24;tone(730,130)
}
function projectiles(dt){
 for(let b of [...balls]){
 let {d,r}=b.userData,step=dt*184,wall=obstruction(b.position,d,step)
 if(r&&r.userData.hp>0){
 d.copy(r.position).sub(b.position).normalize();wall=obstruction(b.position,d,step)
 if(b.position.distanceTo(r.position)<wall+1.78){
 hitBot(r);remove(b,balls);continue
 }}
 if(r&&rings.includes(r)&&!r.userData.hit){
 let n=r.getWorldDirection(V()),t=r.position.clone().sub(b.position).dot(n)/(d.dot(n)||1e-8)
 if(t>=0&&t<=wall&&b.position.clone().addScaledVector(d,t).distanceTo(r.position)<4){
 burst(r.position,up,0xffdf78,32,3.2);cleared.push(r.position.clone());r.userData.hit=.001;remove(b,balls);hits++;$('hits').textContent=String(hits%10||10).padStart(2,'0')
 notice(race||hits%10?'+1  •  Tam isabet!':'10 / 10  ✦  Tur tamam!  ·  Serbest uçuş sürüyor',hits%10?.85:3)
 tone(560,1240,.29);continue
 }}
 b.position.addScaledVector(d,step)
 if(wall<step||(b.userData.life-=dt)<0)remove(b,balls)
 }
 for(let r of [...rings])if(r.userData.hit){r.userData.hit+=dt;r.scale.setScalar(1+r.userData.hit*3);if(r.userData.hit>.24)remove(r,rings)}
}
// Release timing is measured along the outgoing arc, not against a fixed timer.
// The short grace period covers a key-up arriving just after the top of the arc.
let swingState=null,grace=0,launchAge=10,launchHeight=0,highPoint=0,charge=0
function attach(){
 let best=Infinity,q
 const reach=clamp(v.dot(forward)*1.06,32,58)
 for(let b of near){
 if(b.h<p.y+13||b===launch)continue
 const ahead=p.clone().addScaledVector(forward,reach)
 let a=V(clamp(ahead.x,b.x-b.w,b.x+b.w),min(b.h,p.y+49),clamp(ahead.z,b.z-b.d,b.z+b.d))
 let d=a.clone().sub(p),f=d.dot(forward),s=d.dot(right)
 if(f<16||f>94||abs(s)>34)continue
 let cost=abs(f-reach)+abs(s)*.78+abs(d.y-49)*.84+(s*side>0?6:0)
 if(cost>=best)continue
 let dist=d.length(),t=obstruction(p,d.normalize(),dist)
 if(t<dist-1.2)continue
 best=cost;q=a
 }
 if(!q){cool=.06;return}
 anchor=q
 let delta=q.clone().sub(p)
 side=Math.sign(delta.dot(right))||1
 burst(q,up,0xe6f5ff,10,.82);length0=delta.length();air=0;tone(155,490,.11)
 if(v.length()<8&&p.y>5){v.y=max(16,v.y);v.addScaledVector(forward,12)}
 swingState={bottom:p.y,fast:0,passed:false,rising:false,axis:forward.clone(),angle:0}
 charge=grace=0
}
function kick(){
 if(charge>.04){
 const gain=charge*charge*(3-2*charge)
 // Transfer part of the speed built at the bottom into the upward launch.
 const stored=clamp(swingState.fast,28,66)
 v.y=max(v.y,0)+(min(57,35+stored*.35)-max(v.y,0))*gain
 v.addScaledVector(forward,max(0,stored*.64-v.dot(forward))*gain)
 if(gain>.38){
 launchAge=0;launchHeight=highPoint=p.y
 burst(p,up.clone().negate(),0xd7f6ff,28,1.6)
 tone(130,810,.33)
 }
 }
 charge=grace=0;swingState=null
}
function release(manual,apex=false){
 if(manual)kick()
 else if(apex&&charge>.25)grace=.24
 else{grace=charge=0;swingState=null}
 anchor=null;cool=manual?.16:apex?.44:.16
}
function integrate(dt,key){
 const held=key('Space')
 launchAge+=dt;highPoint=max(highPoint,p.y)
 if(grace>0){
 if(!held)kick()
 else if(v.y<=0&&(grace-=dt)<=0){swingState=null;charge=0}
 }
 if(!held&&anchor)release(true)
 if(held&&!anchor&&cool<=0&&grace<=0&&v.y<12)attach()
 const drive=key('KeyW'),brake=key('KeyS'),speed=v.dot(forward)
 const thrust=brake?-max(0,speed-6)*3:anchor?0:clamp((drive?55:grace>0?36:28)-speed,0,14)*(drive?1.3:grace>0?1.24:.65)
 v.addScaledVector(forward,thrust*dt)
 v.addScaledVector(right,-v.dot(right)*dt*(1.65+abs(turn)*1.5))
 v.y=max(-68,v.y-(v.y>0&&!anchor?23:28)*dt)
 const onX=abs(forward.x)>.96,onZ=abs(forward.z)>.96
 if(onX||onZ){
 const axis=onX?'z':'x',offset=p[axis]-60*Math.round(p[axis]/60)
 if(abs(offset)<15&&abs(turn)<.14)v[axis]-=dt*offset*(abs(offset)>6?5.4:1.08)
 }
 if(anchor){
 const st=swingState
 let dir=anchor.clone().sub(p),dist=dir.length(),ahead=dir.dot(st.axis)
 dir.normalize()
 const blocked=obstruction(p,dir,dist)<dist-1.4
 if(dist<5||blocked||air>4.5||st.axis.dot(forward)<.25)release(false,st.rising)
 else{
 st.bottom=min(st.bottom,p.y)
 st.fast=max(st.fast,v.length())
 if(ahead<=0)st.passed=true
 // Reel on approach, then allow the rising body to sweep around a fixed radius.
 let reel=st.passed?0:clamp(5+(drive?3:0)+(78-p.y)*.08,2,16)
 length0=max(10,min(length0-reel*dt,dist+1.3))
 const tangent=forward.clone().addScaledVector(dir,-dir.dot(forward)).normalize()
 if(!brake&&speed<(drive?58:46))v.addScaledVector(tangent,dt*(st.passed?4:drive?24:17))
 const radial=v.dot(dir),required=(dist-length0)/dt
 if(radial<required)v.addScaledVector(dir,min(required-radial,dt*188))
 st.angle=Math.atan2(-ahead,max(0,anchor.y-p.y))
 if(st.passed&&v.y>4)st.rising=true
 if(st.rising){
 const rise=p.y-st.bottom
 const next=clamp((st.angle-.12)/.90,0,1)
 charge=max(charge,next,clamp(rise/22,0,1))
 if(v.y<3&&rise>3)charge=1
 if(st.angle>1.31||speed<7||v.y<=0||anchor.y<=p.y+1)release(false,true)
 }else if(st.passed&&speed<4)release(false)
 }}
 v.multiplyScalar(1-dt*(anchor?.036:.025));v.clampLength(0,71)
 p.addScaledVector(v,dt)
 if(anchor){
 const delta=anchor.clone().sub(p),dist=delta.length()
 if(dist>length0+.35)p.addScaledVector(delta,(dist-length0-.35)/dist)
 }
}
// Wall normals point into the street. The root stays outside the collision shell.
const HOLD=4
let grip=null,locked=false,jump=0,wallWait=0,lastWall=null
function chooseWall(){
 let best=Infinity,result=null
 for(let b of near){
 if(b===launch||p.y<b.base+1.5||p.y>b.h-1.1)continue
 for(let axis of ['x','z']){
 const other=axis==='x'?'z':'x',w=axis==='x'?b.w:b.d,d=axis==='x'?b.d:b.w
 let sign=Math.sign(p[axis]-b[axis]),dist=abs(p[axis]-b[axis])-w
 if(dist<-.08||dist>16||abs(p[other]-b[other])>d+6)continue
 let n=V();n[axis]=sign
 const at=p.clone()
 at[axis]=b[axis]+sign*(w+.035)
 at[other]=clamp(p[other]+v[other]*.13,b[other]-d+2,b[other]+d-2)
 at.y=clamp(p.y+v.y*.064,b.base+1.5,b.h-1.3)
 const delta=at.clone().sub(p),len=delta.length()
 if(len>18||obstruction(p,delta.normalize(),len)<len-.1)continue
 let score=len+n.dot(forward)*5
 if(score>=best)continue
 const tangent=forward.clone().addScaledVector(n,-n.dot(forward))
 if(tangent.length()<.2)tangent.copy(right).addScaledVector(n,-n.dot(right))
 tangent.normalize()
 best=score;result={n,at,tangent,from:p.clone(),initial:v.clone(),duration:clamp(len/46,.12,.34),age:0,held:0,landed:false,speed:v.length()}
 }}
 return result
}
function launchWall(expired){
 const g=grip
 g.exitMix=min(1,g.age/g.duration);lastWall=g;grip=null;jump=.54;wallWait=.55;locked=expired
 v.copy(g.tangent).multiplyScalar(clamp(g.speed*.68,18,34)).addScaledVector(g.n,expired?9:16)
 v.y=expired?6:19
 yaw=Math.atan2(-v.x,-v.z);basis();turn=0;cool=.14
 burst(p,g.n,0xfbc177,24,1.45);tone(210,expired?100:880,.22)
 if(expired)notice('Süre doldu · Ctrl tuşunu bırak',1.25)
}
function wallStep(dt,key){
 const held=key('ControlLeft')||key('ControlRight')
 jump=max(0,jump-dt);wallWait=max(0,wallWait-dt)
 if(!held)locked=false
 if(held&&!locked&&!grip&&wallWait<=0){
 grip=chooseWall()
 if(grip){anchor=swingState=null;grace=charge=0;launchAge=10;turn=0;tone(280,1240,grip.duration)}
 }
 if(!grip)return false
 const g=grip
 if(!held){if(!g.landed&&g.age<.06){grip=null;wallWait=.15;v.copy(g.initial)}else launchWall(false);return true}
 g.age+=dt
 let a=clamp(g.age/g.duration,0,1)
 p.lerpVectors(g.from,g.at,a*(2-a));v.set(0,0,0)
 if(a>=1){
 if(!g.landed){
 $('notice').textContent='';g.landed=true;tone(164,48,.25);burst(p,g.n,0xceeaff,38,1.62)
 }
 g.held+=dt
 if(g.held>=HOLD)launchWall(true)
 }
 return true
}
const marks=new T.Group();scene.add(marks)
const net=texture(512,c=>{
 c.translate(256,256);c.lineWidth=2.2;c.strokeStyle='#c7d6ec'
 for(let i=0;i<12;i++){
 c.rotate(PI/6)
 let r=170+sin(i*21)*41
 c.beginPath();c.moveTo(0,0);c.lineTo(r,0);c.stroke()
 for(let j of [38,94,159]){
 c.beginPath();c.moveTo(j,0);c.quadraticCurveTo(j*.76,.21*j,j*.866,j*.5);c.stroke()
 }
 c.beginPath();c.arc(0,0,213,.08,.31);c.lineWidth=5;c.stroke();c.lineWidth=2.2
 }
})
const seal=mesh(new T.PlaneGeometry(3.9,3.9),new T.MeshBasicMaterial({map:net,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),marks)
const pulse=mesh(new T.RingGeometry(.97,1,64),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0x78ffff}),marks)
for(let l of limbs){
 l.light=flare(marks,0xd3e9ff,.82)
 l.pad=mesh(new T.RingGeometry(.103,.116,20),basic(0xcfdeea),marks)
}
// Two-bone reach with an outward elbow or knee pole.
function plant(l,blend){
 let {root,end,s,arm}=l,goal=V(s*(arm?.57:.44),arm?.54+s*.19:-.64+s*.16,-.523)
 l.light.position.copy(goal);l.pad.position.copy(goal);l.pad.position.z-=.04
 let local=root.parent.worldToLocal(hero.localToWorld(goal.clone())).sub(root.position)
 let axis=local.clone().normalize(),len=local.length(),a=-end.position.y,b=arm?.46:.52
 let pole=V(s,arm?-.52:.86,.74)
 pole.addScaledVector(axis,-axis.dot(pole)).normalize()
 let x=clamp((a*a+len*len-b*b)/(2*len),-a,a)
 let joint=axis.multiplyScalar(x).addScaledVector(pole,Math.sqrt(max(0,a*a-x*x)))
 let down=V(0,-1,0)
 let q=new T.Quaternion().setFromUnitVectors(down,joint.clone().normalize())
 let hand=local.sub(joint).normalize().applyQuaternion(q.clone().invert())
 root.quaternion.slerp(q,blend)
 end.quaternion.slerp(new T.Quaternion().setFromUnitVectors(down,hand),blend)
}
const fx=[],sparkGeo=new T.OctahedronGeometry(1)
function burst(where,normal,color,count,size){
 for(let i=0;i<count;i++){
 let particle=fx.find(o=>!o.visible)
 if(!particle){
 if(fx.length>=144)break
 particle=mesh(sparkGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 fx.push(particle)
 }
 particle.visible=true;particle.position.copy(where)
 let dir=V(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize()
 if(dir.dot(normal)<0)dir.reflect(normal)
 dir.addScaledVector(normal,.18).multiplyScalar(size*(2+Math.random()*6))
 particle.material.color.set(i%4?color:0xffffff)
 particle.userData={born:time,life:.24+Math.random()*.48,dir,size}
 particle.quaternion.setFromUnitVectors(up,dir.clone().normalize())
 }}
// World-space wrist ribbons taper with distance. No screen overlay at rest.
const trails=limbs.filter(l=>l.arm).map(l=>{
 let g=new T.PlaneGeometry(1,1,1,18)
 let mat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 uniforms:{strength:{value:0},hue:{value:new T.Color(0x9cb6c5)}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform vec3 hue;uniform float strength;
 void main(){gl_FragColor=vec4(hue,strength*v.y*(1.-abs(v.x-.5)*2.));
 #include <colorspace_fragment>
 }`
 })
 let ribbon=mesh(g,mat);ribbon.frustumCulled=false
 return {l,ribbon,path:[]}
})
function streaks(dt){
 for(let {l,ribbon,path} of trails){
 const point=l.end.localToWorld(V(0,-.31,0))
 if(mode==='intro'||!dt||path.length&&path[0].distanceTo(point)>9)path.length=0
 path.unshift(point)
 while(path.length>1&&(path.length>19||point.distanceTo(path[path.length-1])>4.1))path.pop()
 const arr=ribbon.geometry.attributes.position
 const across=V(1,0,0).applyQuaternion(camera.quaternion)
 for(let i=0;i<=18;i++){
 const at=i*(path.length-1)/18,first=Math.floor(at)
 let q=path[first].clone().lerp(path[Math.ceil(at)],at-first)
 for(let j=0;j<2;j++){
 const offset=(j-.5)*.119*(1-i/19)
 arr.setXYZ(2*i+j,q.x+across.x*offset,q.y+across.y*offset,q.z+across.z*offset)
 }}
 arr.needsUpdate=true
 ribbon.material.uniforms.strength.value=grip&&!grip.landed?.95:clamp((v.length()-42)/68,0,.24)
 ribbon.visible=mode==='play'&&path.length>2&&!(grip&&grip.landed)
 }
}
const gusts=new T.BufferGeometry()
const gustPos=new T.BufferAttribute(new Float32Array(36*6),3)
gusts.setAttribute('position',gustPos)
const wind=new T.LineSegments(gusts,new T.LineBasicMaterial({transparent:true,color:0xbeeaff,depthWrite:false,blending:T.AdditiveBlending}))
wind.frustumCulled=false;scene.add(wind)
function speedLines(){
 let k=clamp((v.length()-35)/24,0,1)
 wind.visible=k>0&&mode==='play';if(!wind.visible)return
 wind.material.opacity=k*(jet?.99:.51)
 for(let i=0;i<36;i++){
 let a=i*2.39996,r=3.6+2.9*(i*.598%1),z=(i*.738+time*(1.42+(i%4)*.31))%1
 for(let j=0;j<2;j++){
 let pt=V(r*cos(a),r*sin(a),-13+z*11+j*(.32+1.23*k)).applyQuaternion(camera.quaternion).add(camera.position)
 gustPos.setXYZ(i*2+j,pt.x,pt.y,pt.z)
 }}
 gustPos.needsUpdate=true
}
function effects(){
 for(let o of fx)if(o.visible){
 const {born,life,dir,size}=o.userData,t=(time-born)/life
 if(t>=1){o.visible=false;continue}
 if(!o.userData.origin)o.userData.origin=o.position.clone()
 o.position.copy(o.userData.origin).addScaledVector(dir,life*t*(1-.52*t))
 o.position.y-=t*t*.68*size
 o.scale.set(.024,.16*(1-t)+.025,.024).multiplyScalar(size)
 o.material.opacity=1-t*t
 }
 marks.visible=!!grip&&grip.landed
 if(marks.visible){
 const {n,held}=grip
 marks.position.copy(p);marks.rotation.y=Math.atan2(n.x,n.z)
 seal.position.z=-.574;seal.material.opacity=.36+.18*sin(held*6)+.44*max(0,1-held*2)
 seal.scale.setScalar(min(1,.22+held*4));seal.rotation.z=.04*sin(held*3)
 pulse.position.z=-.562;pulse.scale.setScalar(.5+min(1,held*2.4)*2.35);pulse.material.opacity=max(0,1-held*2.4)
 for(let l of limbs)l.light.scale.setScalar(.63+.18*sin(time*11+l.s))
 }
 let held=grip?.held||0
 $('grip').hidden=!grip
 $('remaining').textContent=(HOLD-held).toFixed(1)+' sn'
 $('bar').style.transform='scaleX('+(1-held/HOLD)+')'
 $('grip').className=held>3?'urgent':''
 $('seek').hidden=!!grip||!(keys.has('ControlLeft')||keys.has('ControlRight'))||locked
}
function die(reason='Yere düştün'){
 mode='dead';anchor=grip=swingState=null;grace=charge=jump=0;v.set(0,0,0)
 keys.clear();hero.visible=false
 $('notice').textContent='';$('menu').hidden=false
 $('result').textContent='ÖLDÜN!'
 $('hint').textContent=reason+'  •  '+hits+' halka'+(race?'  •  '+kills+' dron':'')
 $('start').textContent='YENİDEN DENE'
 document.body.className='dead'
 if(windGain)windGain.setTargetAtTime(0,audio.currentTime,.04)
 tone(170,28,.48)
}
function step(dt){
 if(mode!=='play')return
 time+=dt;shot-=dt;cool-=dt;air+=dt
 if((toast-=dt)<0)$('notice').textContent=''
 let key=k=>+keys.has(k)
 previous.copy(p)
 immune=max(0,immune-dt);crashFlash=max(0,crashFlash-dt);warning=max(0,warning-dt)
 stagger=max(0,stagger-dt);windExit=max(0,windExit-dt)
 if(!grip&&stagger<=0&&windStep(dt)){projectiles(dt);challenge(dt);return}
 if(stagger<=0&&wallStep(dt,key)){gliding=false;fuel=min(GLIDE,fuel+dt*2.1);projectiles(dt);challenge(dt);return}
 let steer=key('KeyA')+key('ArrowLeft')-key('KeyD')-key('ArrowRight')
 turn+=(steer-turn)*dt*7
 if(race){yaw=0;v.x+=(-turn*22-v.x)*dt*14}
 else yaw+=turn*1.85*dt
 basis()
 let old=p.clone()
 if(stagger>0){
 v.y-=dt*28;p.addScaledVector(v,dt)
 }else if(windExit>0){
 const speed=41+58*(windExit/EXIT_TIME)**2
 v.addScaledVector(forward,speed-v.dot(forward));v.y-=dt*8
 p.addScaledVector(v,dt)
 }else if(!glideStep(dt,key))integrate(dt,key)
 if(race){
 p.x=clamp(p.x,-8,8)
 if(abs(p.x)>=8&&p.x*v.x>0)v.x=0
 }
 // The street is lethal, including the raised footpaths. Roof contacts below
 // remain ordinary landings. Test the feet, not the centre of the rig.
 let sidewalk=abs(p.x-60*Math.round(p.x/60))>=6&&abs(p.z-60*Math.round(p.z/60))>=6
 let ground=sidewalk?1.73:1.28
 if(p.y<=ground){p.y=ground;die();return}
 for(let b of near){
 let dx=abs(p.x-b.x),dz=abs(p.z-b.z)
 if(dx>b.w||dz>b.d||p.y>=b.h+1.28||p.y<b.base-1)continue
 if(old.y>=b.h+1.27){p.y=b.h+1.28;v.y=max(0,v.y)}
 else{
 const axis=abs(old.x-b.x)>=b.w?'x':'z'
 const hard=abs(v[axis])>14
 p[axis]=b[axis]+Math.sign(old[axis]-b[axis])*((axis==='x'?b.w:b.d)+.01)
 v[axis]=0
 if(hard&&stagger<=0){
 harm('DUVAR',true)
 if(mode==='dead')return
 }
 if(anchor&&air>.25)release(false)
 }}
 collect(dt);projectiles(dt);challenge(dt)
}
var pitch=0
function flightHUD(){
 const lift=$('lift'),flying=launchAge<2.9
 const prompted=charge>=.88
 lift.hidden=!!grip||(!anchor&&grace<=0&&!flying)||keys.has('ControlLeft')||keys.has('ControlRight')
 lift.className=prompted?'ready':''
 $('power').style.transform='scaleX('+(flying?clamp((highPoint-launchHeight)/65,0,1):charge)+')'
 $('cue').textContent=flying?'FIRLAYIŞ   +'+Math.round(highPoint-launchHeight)+' M':prompted?'ŞİMDİ BIRAK  ↑':charge>.05?'YÜKSELİŞ':'BASILI TUT'
}
function draw(dt){
 let intro=mode==='intro',dive=clamp(-v.y/44,-.6,1),swing=!!anchor
 let phase=anchor?clamp(.44+swingState.angle*.49,0,1):0
 hero.position.copy(p)
 pad.visible=!intro;webCord.visible=intro
 for(let r of rings)r.visible=!intro
 hero.rotation.set(intro?-.035:swing?-.54+phase*.93:-.36-dive*.93,yaw+(intro?-.7:0),turn*.35+(swing?side*.17:0),'YXZ')
 torso.rotation.set(intro?-.09+sin(time*2)*.018:-.065,intro?.28:swing?side*.32:turn*.24,0)
 head.rotation.set(intro?-.035:swing?-.21:.46+dive*.45,intro?.37+sin(time*.8)*.12:-turn*.36,0)
 const soar=gliding||!!jet||windExit>0
 for(let o of wingSheets)o.visible=soar&&!intro&&mode==='play'
 if(soar){
 hero.rotation.set(-1.16+.045*sin(time*3),yaw,turn*.55,'YXZ')
 torso.rotation.set(-.08,0,0);head.rotation.set(.87,0,0)
 }
 const liftPose=launchAge<1.65?sin(launchAge*PI/1.65):0
 if(!intro&&!grip&&!swing){
 hero.rotation.x+=liftPose*.38
 torso.rotation.y+=liftPose*.55
 }
 if(stagger>0){hero.rotation.x-=.85;hero.rotation.z+=sin(stagger*12)*1.1}
 let stick=grip?min(1,grip.age/grip.duration):0
 if(grip){
 let facing=Math.atan2(grip.n.x,grip.n.z)
 hero.rotation.set(0,yaw+Math.atan2(sin(facing-yaw),cos(facing-yaw))*stick,0,'YXZ')
 torso.rotation.set(-.18-.19*Math.exp(-grip.held*10)+.025*sin(5*time),0,0)
 head.rotation.set(.2,.34*sin(time*2),0)
 }else if(jump>0)hero.rotation.x-=.55*sin(jump*PI/.54)
 line.visible=swing
 for(let limb of limbs){
 let {s,root,end,arm}=limb
 const previousRoot=root.quaternion.clone(),previousEnd=end.quaternion.clone()
 end.rotation.set(0,0,0)
 let hold=swing&&arm&&side===s,lead=s===side
 let reach=shot>.065
 if(arm){
 root.rotation.set(intro?-.24+s*.11:reach?1.35:swing?-.71:.13-dive*.6,0,s*(intro?.24:reach?.17:swing?.93:1.27))
 end.rotation.x=intro?.34+s*.083:reach?.18:swing?.54:.29
 }else{
 root.rotation.set(intro?.14+s*.13:swing?(lead?.89+phase*.46:-.36):.16+s*.48-dive*.45+max(0,1-abs(v.y)/16)*.38,0,s*(intro?.18:swing?.22:.32))
 end.rotation.x=intro?-.28-s*.128:swing?(lead?-1.48:-.69):-.73+.22*s
 }
 if(liftPose&&!grip&&!swing){
 root.rotation.x+=liftPose*(arm?(lead?2.91:-.54):lead?-.44:1.12)
 root.rotation.z*=1-liftPose*.68
 end.rotation.x-=liftPose*(arm?.13:.42)
 }
 if(soar){
 root.rotation.set(arm?-.03:-.11,0,s*(arm?1.49:.14))
 end.rotation.x=arm?.06:-.22
 }
 if(grip)plant(limb,stick)
 if(!grip&&jump>0&&!swing){
 root.rotation.z=s*(arm?1.81:.58);root.rotation.x+=s*.58
 end.rotation.x=arm?.26:-1.19
 }
 if(!hold&&!grip&&!intro&&dt>0){
 const amount=Math.exp(-dt*19)
 root.quaternion.slerp(previousRoot,amount);end.quaternion.slerp(previousEnd,amount)
 }
 if(hold){
 let d=torso.worldToLocal(anchor.clone()).sub(root.position).normalize()
 root.quaternion.setFromUnitVectors(V(0,-1,0),d);end.rotation.x=0
 let hand=end.localToWorld(V(0,-.42,0)),delta=anchor.clone().sub(hand)
 line.position.lerpVectors(hand,anchor,.5);line.scale.y=delta.length();line.quaternion.setFromUnitVectors(up,delta.normalize())
 }}

 if(mode==='dead'){
 camera.position.copy(p).add(V(0,16,4));camera.lookAt(p);camera.rotateZ(-.24)
 }else if(intro){
 coverPose()
 let narrow=camera.aspect<1.02
 camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.19,narrow?-innerHeight*.015:innerHeight*.065,innerWidth,innerHeight)
 }else{
 if(camera.view?.enabled)camera.clearViewOffset()
 let desired=soar?-.12:clamp(v.y*.0135,-.68,.66)
 if(launchAge>1.45&&launchAge<3.7)desired-=.37*sin(PI*(launchAge-1.45)/2.25)
 pitch+=(desired-pitch)*(1-Math.exp(-dt*5.8))
 let back=forward.clone().multiplyScalar(-5.69*cos(pitch));back.y=2.18-5.35*sin(pitch)
 let len=back.length();back.normalize()
 camera.position.copy(p).addScaledVector(back,max(.55,obstruction(p,back,len)-.35))
 camera.lookAt(p.clone().addScaledVector(forward,5).add(V(0,.07+pitch*4.15,0)))
 camera.rotateZ(turn*.121+(swing?side*.046:0)+crashFlash*.17*sin(time*46))
 }
 camera.fov=intro?47:57+min(21,v.length()*.26)+8*Math.exp(-launchAge*2.3)+(jet?19:windExit*26);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 if(grip||jump>0){
 let g=grip||lastWall
 let a=grip?stick:jump/.54*g.exitMix
 const cam=p.clone().addScaledVector(g.n,4.23).addScaledVector(g.tangent,-3.33)
 cam.y+=1.18+.09*sin(time*2)
 const smooth=a*a*(3-2*a)
 camera.position.lerp(cam,smooth)
 const delta=camera.position.clone().sub(p),dist=delta.length()
 delta.normalize()
 camera.position.copy(p).addScaledVector(delta,max(.5,obstruction(p,delta,dist)-.16))
 let focus=p.clone().addScaledVector(forward,5*(1-smooth)).addScaledVector(g.tangent,.37*smooth)
 focus.y+=1.05-.95*a
 camera.lookAt(focus);camera.fov+=(51-camera.fov)*a;camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 streaks(dt);speedLines();effects()
 cover.value=intro?1:0;motion.value=intro?.87:jet?1.45:clamp((v.length()-21)/45,0,.84);soundscape();sky.position.copy(camera.position)
 for(let o of packs){o.lookAt(camera.position);o.scale.setScalar(1+.085*sin(5*time))}
 let lock=ammo?target():null
 for(let o of bots)if(o.visible)o.userData.bar.material=o===lock?lemon:crimson
 for(let i=0;i<traffic.length;i++){
 let car=traffic[i],s=i%2?1:-1
 let x=60*(cx+(i%7)-3)+s*(i%4<2?1.7:4),z=cz*60+((time*16*s+i*71+360000)%420)-210
 car.position.set(x,.8,z);car.rotation.y=s===1?0:PI
 }
 for(let r of rings){
 if(!r.userData.hit){r.lookAt(p);r.rotateZ(time*.75);r.userData.mat.color.set(r===lock?0xffac00:0x00b7d9)}
 }
 flightHUD();routeHUD()
 $('speed').innerHTML=intro?'':Math.round(v.length()*3.6)+' <small>KM/SA　 '+Math.round(p.y)+' M</small>'

 renderer.setRenderTarget(buffer);renderer.render(scene,camera)
 renderer.setRenderTarget(null);renderer.render(screen,lens)
}
function restart(){
 document.body.className='';mode='play';hero.visible=true;keys.clear()
 reset();nearby();$('menu').hidden=true;audio?.resume();notice('Sallanmak için Boşluk tuşunu basılı tut',1.7)
}
function toggle(){
 if(mode==='dead'||mode==='won'){restart();return}
 if(mode==='intro'){keys.clear();$('cut').animate([{opacity:1},{opacity:0}],{duration:500,easing:'ease-out'});reset();nearby()}
 document.body.classList.remove('intro')
 if(mode==='play'){document.body.className='paused';mode='pause';audio?.suspend();keys.clear();$('menu').hidden=false;$('start').textContent='DEVAM ET';$('hint').textContent=race?'A / D ile kaçın. F ile dronları vur. Süzülme için ağla sallan.':'Yeşil ağlar +3 top verir. Sallanarak süzülme süreni doldur.'}
 else{document.body.className='';if(!audio&&window.AudioContext)audio=new AudioContext();audio?.resume();mode='play';$('menu').hidden=true;notice(race?'Shift ile süzül  •  F ile dronları vur':'Sarı uyarıda Boşluk tuşunu bırak',2.3)}
}
function press(k){
 if(mode==='dead'||mode==='won'){
 if(['KeyR','Space','Enter'].includes(k)){restart();if(k==='Space')keys.add(k)}
 return
 }
 if(mode==='intro'&&(k==='Space'||k==='Enter'))race=true
 if((mode!=='intro'&&(k==='KeyP'||k==='Escape'))||(mode!=='play'&&(k==='Space'||k==='Enter')))toggle()
 if(k==='KeyR'&&mode==='play'){restart();notice('Yeni tur')}
 if(k==='KeyF')fire()
 keys.add(k)
}
$('free').onclick=()=>{race=false;toggle();$('free').blur()}
$('home').onclick=()=>location.reload()
$('start').onclick=()=>{if(mode==='intro')race=true;toggle();$('start').blur()}
onkeydown=e=>{if(e.code==='Space'||e.code.startsWith('Arrow')||e.code.startsWith('Control')||(e.ctrlKey&&['KeyA','KeyD','KeyW','KeyS','KeyF','KeyP','KeyR'].includes(e.code)))e.preventDefault();if(!e.repeat)press(e.code)}
onkeyup=e=>{keys.delete(e.code);if(e.code.startsWith('Control')&&!keys.has('ControlLeft')&&!keys.has('ControlRight'))locked=false}
onblur=()=>{keys.clear();if(mode==='play')toggle()}
renderer.domElement.oncontextmenu=e=>e.preventDefault()
renderer.domElement.onpointerdown=e=>{if(e.button===0||e.ctrlKey)fire({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2})}
for(let btn of document.querySelectorAll('[data-k]')){
 btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);press(btn.dataset.k)}
 btn.onlostpointercapture=()=>keys.delete(btn.dataset.k)
}
reset();nearby()
let last=performance.now(),acc=0
function frame(now){
 let dt=clamp((now-last)/1000,0,.08);last=now
 if(mode==='play'){
 city(p);nearby();acc+=dt
 while(acc>=1/120&&mode==='play'){step(1/120);acc-=1/120}
 if(mode==='dead'||mode==='won'){acc=0;draw(0);requestAnimationFrame(frame);return}
 replenish()
 }else if(mode==='intro')time+=dt
 if(mode!=='pause'&&mode!=='won'&&mode!=='dead')draw(dt)
 requestAnimationFrame(frame)
}
frame(last)
