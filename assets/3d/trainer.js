// 좌표는 cm 단위. 각 관절의 원점에 다음 신체 부위를 연결한다.
const T = THREE, V = (x,y,z) => new T.Vector3(x,y,z)
const sections=48
const sphere = new T.SphereGeometry(1,24,18)
function joint(parent,x=0,y=0,z=0) {
  const node = new T.Group()
  parent.add(node)
  node.position.set(x,y,z)
  return node
}
function part(parent, geo, color, x=0,y=0,z=0) {
  const obj = new T.Mesh(geo, new T.MeshStandardMaterial({color,roughness:.69,side:T.DoubleSide}))
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
function oval(p,c,x,y,z,a,b,d) {
  const obj=part(p,sphere,c,x,y,z)
  obj.scale.set(a,b,d)
  return obj
}
// 높이별 타원 단면을 이어 몸과 옷의 곡면을 만든다.
function shape(p,c,rows) {
  const pts=[], faces=[], N=sections
  rows.forEach(([y,w,d=w,z=0,x=0],i)=>{
    for(let j=0;j<N;j++){
      const a=j*2*Math.PI/N
      pts.push(x+w*Math.sin(a),y,z+d*Math.cos(a))
      const k=i*N+j,l=i*N+(j+1)%N
      if(i)faces.push(k-N,l-N,k,l-N,l,k)
    }
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return part(p,geo,c)
}
function arc(p,c,r,...points) {
  return part(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),18,r,8),c)
}
// 뼈의 초기 위치에서 표면을 묶고, 두 관절 사이의 영향력을 부드럽게 나눈다.
function bone(parent,name,x=0,y=0,z=0) {
  const b=new T.Bone()
  b.name=name
  b.position.set(x,y,z)
  parent.add(b)
  return b
}
function bindSurface(root,mesh,bones,weights) {
  const geo=mesh.geometry, index=[],weight=[]
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const [a,b,t]=weights(pos.getY(i),pos.getX(i))
    index.push(a,b,0,0)
    weight.push(1-t,t,0,0)
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4))
  root.updateMatrixWorld(true)
  geo.applyMatrix4(new T.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld))
  mesh.removeFromParent()
  const surface=new T.SkinnedMesh(geo,mesh.material)
  root.add(surface)
  surface.userData.influences=bones
  surface.frustumCulled=false
  return surface
}
const smooth=T.MathUtils.smoothstep

// 정면 원화의 눈·입 위치에 맞춘 단면. [화상 높이, 반폭, 앞면 깊이, 뒤통수 깊이]
const portrait=typeof document==='undefined'?new T.Texture():
  new T.TextureLoader().load(new URL('trainer-sport.png',document.currentScript.src).href)
portrait.colorSpace=T.SRGBColorSpace
function sculptHead(head,male,skin,hair,eyes) {
  const rows=male?
    [[204,1,7,-6],[202,12,8,-4],[195,23,8.5,1],[183,35,8.6,5],[160,46,8.7,8],[145,50,9,10],[126,54,8.9,10.8],[107,66,9.8,11.3],[89,72,10.8,11.4],[69,69,10.4,11],[50,59,9.5,10],[36,45,7,8],[27,26,4,4],[23,1,0,0]]:
    [[288,1,6,-5],[286,10,7,-4],[277,24,8,1],[263,40,8.5,5],[246,48,9,8],[231,52,9.4,9],[213,55,9.1,10],[198,64,9.8,10.8],[177,69,10.4,11],[152,62,10,10],[130,46,8,8],[116,25,5,4],[111,1,0,0]]
  const px=male?.136:.139, cx=male?709:330, bottom=rows[0][0], eyeY=male?127:214
  const height=y=>(male?2:-.15)+(bottom-y)*px
  const vertices=[],uv=[],tint=[],faces=[],N=112
  const bump=(x,y,w,h)=>Math.exp(-((x/w)**2+(y/h)**2))
  for(let i=0;i<=100;i++){
    const y=T.MathUtils.lerp(bottom,rows.at(-1)[0],i/100)
    const j=Math.max(1,rows.findIndex(r=>r[0]<=y))
    const a=rows[j-1],b=rows[j],t=(y-a[0])/(b[0]-a[0])
    const [,width,front,back]=a.map((v,k)=>T.MathUtils.lerp(v,b[k],t))
    for(let u=0;u<=N;u++){
      const theta=(u/N-.5)*2*Math.PI, sin=Math.sin(theta),cos=Math.cos(theta)
      const x=sin*width, abs=Math.abs(x), center=(front-back)/2
      let z=center+(front+back)/2*(cos>0?Math.sqrt(1-Math.abs(sin)**2.7):cos)
      if(cos>0){
        const nose=male?155:243, lip=male?174:260
        z+=cos*(1.38*bump(x,y-nose,9,8)+1.04*bump(x,y-nose+12,7,21)
          +.4*bump(abs-8,y-nose-2,5,5)+.42*bump(x,y-lip,18,6)
          -.42*bump(abs-25,y-eyeY,14,9)+.4*bump(abs-29,y-eyeY-15,16,14))
      }
      vertices.push(x*px,height(y),z)
      const rear=smooth(-cos,0,.54)
      const shade=1-.86*smooth(-cos,-.13,.36)
      tint.push(shade,shade,shade)
      // 원화에서 기울어진 눈선을 펴서 목의 회전축과 맞춘다.
      const slope=male?.103:.043
      const tx=T.MathUtils.lerp(cx+x+slope*(y-eyeY),cx+sin*52,rear)
      const ty=T.MathUtils.lerp(y-slope*x,male?60+cos*20:152+cos*29,rear)
      uv.push(tx/1122,1-ty/1402)
      const k=i*(N+1)+u
      if(i&&u)faces.push(k-N-2,k-N-1,k-1,k-N-1,k,k-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces);geo.computeVertexNormals()
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  const face=part(head,geo,0xece6e3)
  face.material.vertexColors=true
  face.material.map=portrait
  face.material.roughness=.9
  face.material.emissiveMap=portrait
  face.material.emissive.setHex(0x838383)
  oval(head,hair,0,14,-3.1,8.45,10.6,7.8)
  if(!male){
    const bun=oval(head,0xffffff,-.55,25.15,-3,7.1,5.1,6.6)
    bun.geometry=sphere.clone()
    const {position,uv}=bun.geometry.attributes
    for(let i=0;i<position.count;i++)uv.setXY(i,(323+position.getX(i)*46)/1122,1-(104-position.getY(i)*30)/1402)
    bun.material.map=portrait
  }
  for(const s of [-1,1]){
    oval(head,skin,s*7.33,male?10.6:9.1,.5,1.06,2.32,1.12).rotation.z=-s*.2
    if(!male){
      arc(head,0x59352a,.16,[8*s,14,5.5],[8.4*s,10,6],[9.2*s,6,5],[8.4*s,2,4],[7.4*s,-.8,4])
      arc(head,0x825441,.065,[8*s,12,5],[9.5*s,7,4.8],[9*s,3,4],[8*s,1.5,4])
    }
    const lid=joint(head,s*(male?24:26)*px,height(eyeY),male?8.7:8.98)
    lid.rotation.y=s*.42
    const cover=oval(lid,skin,0,0,0,2.58,male?.94:1.29,.53)
    cover.material=new T.MeshBasicMaterial({color:male?0xc58568:0xe9a689})
    arc(lid,hair,.095,[-2.2,0,.31],[0,-.44,.61],[2.2,0,.31])
    eyes.push(lid)
  }
}

// 단면마다 원화의 중심과 폭을 지정해 옷감 무늬가 관절을 따라 움직이게 한다.
function fabric(mesh,locate) {
  const g=mesh.geometry,p=g.attributes.position,uv=[]
  for(let i=0;i<p.count;i++){
    const [x,y]=locate(p.getX(i),p.getY(i),p.getZ(i),Math.floor(i/sections))
    uv.push(x/1122,1-y/1402)
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const m=mesh.material
  m.map=m.emissiveMap=portrait
  m.color.setHex(0xdedede)
  m.emissive.setHex(0x8a8a8a)
  return mesh
}

// 각 단면은 높이, 가로 반경, 깊이, 다리 중심선 순서다.
function trousers(leg,male,yoga,s,color) {
  const hem=yoga?[[6,3.4,4,7],[10,3.8,4,7],[11,4.5,5,7],[16,5.1,5.5,7],[29,6.3,7,7.4],[42,5.5,6,7.8],[48,5.8,6.6,7.8],[57,7,8,8.2],[68,8,9,8.4]]:
    male?[[68,9.25,10.6,10.45],[69.5,9.45,10.75,10.4],[75,9.25,10.8,10],[80,9.2,11,9.65]]:
    [[18,2.7,3,5.1],[19,2.75,3.1,5.1],[24,3,3.5,5.5],[32,4.2,4.8,6.4],[40,5.25,6,7],[45,5.35,6.1,7.1],[50,4.7,5.25,6.9],[54,4.55,5.1,6.4],[59,5,5.8,6.1],[63,5.3,6.2,6.2],[70,6.3,7.6,6.9],[77,7.55,8.7,7.95],[83,8.25,9.6,8.55]]
  const hip=male?[[83,9.1,11.25,9.2],[87,9.05,11.65,9.05],[93,8.65,11.5,8.65],[100,7.8,10.9,7.8],[103,7.7,10.7,7.7]]:
    [[86,8.5,10,8.5],[90,8.65,10.65,8.65],[95,8.35,10.8,8.35],[101,7.65,10.4,7.65],[104,7.25,10.2,7.25],[109,6,9.6,6],[112,5.3,9,5.3]]
  if(yoga){
    hip.splice(0,1,[78,8.8,10.5,8.9],[84,8.95,11,8.95])
    if(!male)hip.splice(-2,2,[107,6.4,9.9,6.4],[111,5.75,9.6,5.75],[111.3,5.25,8.5,5.25])
  }
  const rows=[...hem,...hip]
  const mesh=shape(leg,color,rows.map(([y,r,d,c])=>[y,r,d,y<50?-1:0,s*(c-9)]))
  const g=mesh.geometry,p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),x=s*p.getX(i)+9
    const [,,,c]=rows[Math.floor(i/sections)]
    const blend=smooth(y,male?82:85,93)
    p.setX(i,s*(T.MathUtils.lerp(x,Math.max(0,2*(x-c)),blend)-9))
  }
  g.computeVertexNormals()
  const n=g.attributes.normal
  for(let i=0;i<p.count;i++){
    if(p.getY(i)>=93 && Math.abs(p.getX(i)+s*9)<.01)n.setXYZ(i,0,0,Math.sign(p.getZ(i)))
  }
  if(!yoga)fabric(mesh,(x,y,z,i)=>{
    const [,r,,c]=rows[i]
    const ratio=T.MathUtils.clamp((s*x+9-c)/r,-1,1)
    const axis=T.MathUtils.lerp(329,326,smooth(85-y,0,60))
    const u=male?730+Math.max(13,(c+ratio*(r-1.15))*7.45):axis+Math.max(7,(c+ratio*(r-1.1))*7.04)
    return [Math.min(u,male?871:445),male?Math.min(825,1350-7.45*y):Math.min(1222,1352-6.98*y)]
  })
}

function trainer(scene,male,outfit,old=false) {
  const yoga=outfit==='yoga'
  // 새 캐릭터(woman.js, man.js)를 쓴다. old는 그림을 읽지 못했을 때 쓰는 이전 3D
  if(!old && !male && typeof Woman!=='undefined')return Woman.build(scene,outfit)
  if(!old && male && typeof Man!=='undefined')return Man.build(scene,outfit)
  const root=joint(scene)
  const hips=bone(root,'Hips',0,94), waist=bone(hips,'Spine',0,7)
  const chest=bone(waist,'Chest',0,23),neckBone=bone(chest,'Neck',0,23)
  const head=bone(neckBone,'Head',0,5)
  const skin=male?0xdf9c77:0xf2b899, hair=male?0x241b20:0x492a25
  const top=yoga?0x9b728f:male?0x162144:0x00afb2, pants=yoga?0x22212c:0x152143
  const w=male?18.4:15, arms=[],eyes=[]
  const throat=shape(waist,skin,[[41,9,6],[44,7,5.6],[47,male?5.4:4.65,5],[51,male?5.15:4.05,4.65],[58,4.25,4.6]])
  fabric(throat,(x,y)=>[(male?725:333)+x*4.3,(male?257:329)-(y-43)*(male?3.4:3.1)])
  bindSurface(root,throat,[chest,neckBone,head],y=>y<50?[0,1,smooth(y,45,50)]:[1,2,smooth(y,50,56)])
  // 상의 단면의 마지막 값은 원화의 세로 좌표다.
  const rows=male?
    [[-4,16.55,11.8,0,626],[-2,16.6,11.85,0,612],[4,15.25,10.9,0,566],[6,15.5,11,0,546],[10,14.5,10.4,0,521],[15,14.35,10.5,0,482],[22,15.6,11.1,0,430],[27,16.6,12.1,.45,392],[33,17.2,13,1,348],[37,17.4,12.6,.7,318],[41,17.6,10.8,0,283],[44,16,9.5,0,255],[46,11.5,7.7,0,240],[48,5.2,5,0,225]]:
    [[5,11,8.8,0,577],[10,10.4,8.8,0,561],[14,9.4,8.25,0,533],[15,9.65,8.55,0,528],[18,9.8,8.7,0,507],[22,10.85,9.4,.45,477],[26,12.25,11.7,1.6,451],[30,13,12.15,1.75,423],[33,12.85,11.4,1.45,400],[36,12.35,10,.65,378],[40,13.3,8.8,0,352],[42,14.25,8,0,337],[43,11.6,7.5,0,333],[44,7.25,6,0,328],[46,4.1,4.55,0,316]]
  if(!male&&yoga)rows.splice(0,3,[6,10,8,0],[9,10.9,9.1,0],[14,10.35,9.15,0])
  const torso=shape(waist,top,rows.map(([y,r,d,z])=>[y,r,d,z]))
  if(!yoga)fabric(torso,(x,y,z,i)=>{
    const [,r,,,v]=rows[i]
    const width=male?Math.min(y<25?93:y<35?98:107,r*6.48):Math.min(81,r*6.34)
    return [(male?727:333)+x/r*width,v]
  })
  else shape(chest,0x805976,[[21,8.3,7],[22,7.7,6.7],[23,6.1,5.8],[23.2,5,4.7]])
  sculptHead(head,male,skin,hair,eyes)
  for(const s of [-1,1]){
    // 하체
    const side=s>0?'Left':'Right'
    const thigh=bone(hips,'Thigh'+side,s*9,-4)
    const shin=bone(thigh,'Shin'+side,0,-45)
    const ankle=bone(shin,'Foot'+side,0,-40)
    const leg=joint(thigh,0,-90)
    const stance=yoga?7:male?13:5.1
    const calf=shape(leg,skin,[[3,2.6,3],[13,2.7,3.3],[20,3.15,3.8],[28,4.45,5,-1],[36,5.9,6.6,-1.6],[42,6,6.5,-1.4],[47,5.3,5.8,-.8],[51,4.65,5],[56,5.3,5.7,1],[59,5.3,5.8,1],[66,6.6,7],[72,7.5,8]].filter(([y])=>y<=(yoga?13:male?72:20)).map(([y,r,d,z])=>[y,r,d,z,s*(stance-9-(!yoga&&male?3.2*smooth(y,40,70):0))]))
    if(male&&!yoga)fabric(calf,(x,y)=>{
      const drift=smooth(y,40,70)
      return [821-14*drift+(s*x-4+3.2*drift)*5.7,T.MathUtils.clamp(1352-y*7.45,857,1224)]
    })
    trousers(leg,male,yoga,s,pants)
    for(const mesh of [...leg.children])bindSurface(root,mesh,[thigh,shin,ankle,hips,waist],y=>
      y>=90?[3,4,.38*smooth(y,96,107)]:y>=76?[0,3,smooth(y,76,90)]:
      y<15?[1,2,1-smooth(y,4,15)]:[0,1,1-smooth(y,39,52)])
    leg.removeFromParent()
    const shoe=joint(ankle,s*(stance-9),-5)
    shoe.rotation.y=s*(male?.22:.055)
    const foot=yoga?skin:0xf0f5ff
    if(!yoga){
      shape(shoe,0x119e9e,[[0,4.7,10,4],[.7,5.3,11.3,4],[1.5,5.45,11.5,4]])
      shape(shoe,foot,[[1.45,5.45,11.5,4],[2.8,5.55,11.6,4],[3.5,5.3,11.5,4],[5.2,5,10.6,3.4],[7,4.65,8,1.1],[10,4.1,5.7,-.6],[12,3.8,5,-.9],[12.1,2.5,3,0]])
      oval(shoe,foot,0,11,3.8,3.2,3.55,1.6)
      arc(shoe,0x11b4b3,.32,[-1.6,12.9,5],[-.7,12.5,5.3],[1.45,13.2,5])
      for(let j=0;j<5;j++){
        const y=11-j*1.08,z=5.5+j*1.64
        arc(shoe,0xd7d9e5,.29,[-3,y-.3,z-1],[0,y,z],[3,y+.3,z-1])
      }
    }else{
      oval(shoe,foot,0,4,3,4.2,4,8.6)
      oval(shoe,foot,0,2.5,9,4.8,2.45,6)
      for(let j=0;j<5;j++)oval(shoe,skin,s*(j*1.75-3.5),1.45,14-j*.46,1.05,1.26,2)
    }
    const collar=bone(chest,'Clavicle'+side,s*5,16.4)
    const shoulder=bone(collar,'UpperArm'+side,s*(w-5),0)
    const elbow=bone(shoulder,'Forearm'+side,0,-30)
    const hinge=bone(shoulder,'ElbowBend'+side,0,-30)
    const hand=bone(elbow,'Hand'+side,0,-26)
    const b=male?5.45:4.1, long=yoga&&!male
    const sleeve=long?top:skin
    const arm=shape(shoulder,sleeve,[
      [-58,2],[-56,2.25],[-53,2.38],[-49,2.75],[-44,b*.72],[-39,b*.83],
      [-36,b*.82],[-34,b*.76],[-32,b*.71],[-31,b*.7],[-30,b*.73],[-29,b*.74],
      [-28,b*.75],[-26,3.8],[-23,b*.8],[-19,b*.95,b*1.04],[-15,b,b*1.11],
      [-11,b*.97],[-7,b*1.08],[-3,b*1.19],[0,b*1.16],[2,b*1.05],[4,b*.81],[5,b*.55],[6,0]])
    if(!long)fabric(arm,(x,y,z)=>{
      // 팔의 중심선을 따라 어깨와 팔꿈치의 음영을 배치한다.
      const t=smooth(-y,0,30),u=smooth(-y,30,56)
      const axis=male?874+19*t+15*u:439+4*t+30*u
      const v=male?326-y*5.85:382-y*5.25
      const width=male?23-7*u:11-3*u
      return [axis+T.MathUtils.clamp(s*x*3.7,-width,width),v]
    })
    bindSurface(root,arm,[shoulder,hinge,elbow,hand],y=>{
      if(y < -51)return [2,3,smooth(-y,51,59)]
      if(y < -30)return [1,2,smooth(-y,30,36)]
      return [0,1,smooth(-y,24,30)]
    })
    if(yoga&&male)shape(shoulder,top,[[-12,6.65],[-11.5,6.85],[-5,7.7],[-1,7.85],[2,7.45],[4,6.35],[5.6,4.25],[6.5,0]])
    const cap=oval(collar,yoga?top:skin,s*(w-6),0,0,b*1.19,b*1.1,b*1.16)
    if(!yoga){
      cap.geometry=sphere.clone()
      fabric(cap,(x,y)=>[(male?874:439)+s*x*10,(male?313:367)-y*20])
    }
    if(long)oval(collar,skin,s*(w-7.8),3.9,3.75,3.8,1.6,3.55)
    oval(hand,skin,0,-3.2,0,3.33,4.55,2.05)
    const fingers=[]
    for(let j=0;j<4;j++){
      const finger=bone(hand,'Finger'+j+side,(j-1.5)*1.5,-5.6)
      const tip=bone(finger,'Tip'+j+side,0,-3.1)
      oval(finger,skin,0,-1.4,0,.85,2.45,1)
      oval(tip,skin,0,-1,0,.79,2.4-Math.abs(j-1.4)*.46,.9)
      fingers.push({finger,tip})
    }
    const thumb=bone(hand,'Thumb'+side,-s*2.6,-2,.6)
    oval(thumb,skin,0,-2,0,1.27,3,1.28)
    arms.push({s,collar,shoulder,elbow,hinge,hand,fingers,thumb})
  }
  bindSurface(root,torso,[hips,waist,chest,arms[0].collar,arms[1].collar],(y,x)=>{
    if(y<13)return [0,1,smooth(y,3,13)]
    if(y<34)return [1,2,smooth(y,13,33)]
    return [2,x<0?3:4,smooth(Math.abs(x),5,w)*smooth(y,34,43)]
  })
  // 모든 옷과 몸에 한 벌의 뼈대를 공유한다.
  const bones=[]
  root.traverse(node=>{if(node.isBone)bones.push(node)})
  root.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  for(const surface of root.children.filter(child=>child.isSkinnedMesh)){
    const map=surface.userData.influences.map(b=>bones.indexOf(b))
    const indices=surface.geometry.attributes.skinIndex.array
    for(let i=0;i<indices.length;i++)indices[i]=map[indices[i]]
    delete surface.userData.influences
    surface.bind(skeleton,new T.Matrix4())
  }
  root.scale.setScalar(male?1:.965)
  return {root,hips,waist,chest,neckBone,head,arms,eyes,male}
}

function pose(name,phase=0) {
  const p={name, circle:name.startsWith('shoulder')?Number(name.slice(-1))-1:null,grip:name==='wrist'?1:0,tilt:0,turn:0,nod:0,bend:0,arms:[]}
  const sign=name.startsWith('-')?-1:1
  name=name.replace(/^-/,'')
  if(name==='tilt')p.tilt=sign*.43
  if(name==='down')p.nod=.55
  if(name==='turn'){p.turn=sign*.66;p.nod=.19}
  if(name==='side')p.bend=sign*.34
  for(const s of [-1,1]){
    const axis=(x,y,z)=>V(s*x,y,z).normalize()
    let upper=axis(.195,-1,-.045),lower=axis(.085,-1,.18),palm=lower
    if(name.startsWith('shoulder')){
      const a=phase || p.circle*Math.PI/2
      const x=.26-.55*Math.sin(a),y=-.68*Math.cos(a)
      upper=axis(x,y,Math.sqrt(1-x*x-y*y))
      // 팔꿈치의 방향과 직각인 축을 따라 팔을 접어 손끝이 어깨 표면을 따라가게 한다.
      const guide=V(s*.55,.1,1).projectOnPlane(upper).normalize()
      lower=upper.clone().multiplyScalar(-Math.cos(.48)).addScaledVector(guide,Math.sin(.48))
      palm=upper.clone().multiplyScalar(-Math.cos(.81)).addScaledVector(guide,-Math.sin(.81))
    }else if(name==='reach'||name==='side'){
      upper=axis(-.055,1,.155)
      lower=axis(-.33,1,.08)
      palm=axis(-.41,1,.16)
    }else if(name==='forward'){
      upper=lower=palm=axis(.12,0,1)
    }else if(name==='wide'){
      upper=lower=palm=axis(1,0,.04)
    }else if(name==='behind'){
      palm=axis(-1,0,0)
    }else if(name==='cross'){
      if(s===sign){
        upper=axis(-.84,-.09,.65);lower=palm=axis(-1,.02,.04)
      }else{
        palm=axis(-.1,1,-.15)
      }
    }else if(name==='wrist'){
      upper=axis(.04,-1,.13);lower=axis(-.1,.34,1)
      palm=axis(.54*Math.sin(phase),.34+.63*Math.cos(phase),1)
    }
    p.arms.push([upper,lower,palm])
  }
  return p
}

// 어깨 기준 손목 목표와 팔꿈치가 향할 방향으로 두 뼈의 회전을 구한다.
function fitArm(p,arm) {
  const {s,collar,shoulder,elbow,hand}=arm
  const [upper,lower,palm]=p.arms[s<0?0:1]
  const width=Math.abs(collar.position.x+shoulder.position.x)
  if(['reach','side','-side'].includes(p.name)){
    const offset=(width-15)/elbow.position.length()
    return [upper.clone().setX(upper.x-s*offset).normalize(),lower,palm]
  }
  const support=p.name===(s<0?'cross':'-cross')
  if(!support && p.name!=='behind')return [upper,lower,palm]
  const target=support ? V(s*(25.5-2*width),-4.4,25.2) : V(s*(12-width),19,-16)
  const pole=support ? V(s*.58,-1,.6) : V(s,.65,0)
  const a=elbow.position.length(), b=hand.position.length(), d=target.length()
  const along=(a*a+d*d-b*b)/(2*d)
  const bend=pole.projectOnPlane(target).normalize()
  const joint=target.clone().multiplyScalar(along/d).addScaledVector(bend,Math.sqrt(a*a-along*along))
  return [joint.clone().normalize(),target.sub(joint).normalize(),palm]
}

function animateTrainer(model,from,to,mix,time) {
  const {waist,chest,neckBone,head,arms,eyes}=model
  // 팔꿈치가 원의 네 지점마다 멈추지 않게 각도를 연속으로 진행한다.
  if(from.circle!==null && to.circle!==null){
    const delta=(to.circle-from.circle+6)%4-2
    const phase=(from.circle+delta*mix)*Math.PI/2
    from=to=pose('shoulder1',phase)
  }
  const k=smooth(mix,0,1)
  const aroundHead=to.name==='behind' && from.name!=='behind'
  const lift=from.name==='reach' && to.name==='rest'
  const rise=to.name==='reach' && ['rest','wrist'].includes(from.name)
  // 목을 숙인 가운데 지점에서 속도가 끊기지 않도록 반원으로 잇는다.
  const roll=['-tilt','turn','down','-turn','tilt']
  const u=roll.indexOf(from.name),v=roll.indexOf(to.name)
  if(u>=0 && v>=0 && Math.abs(u-v)===1){
    const angle=(u+(v-u)*mix)*Math.PI/4
    from=to={...from,tilt:-.43*Math.cos(angle),nod:.46*Math.sin(angle),turn:.36*Math.sin(2*angle)}
  }
  const value=key=>T.MathUtils.lerp(from[key],to[key],k)
  const breath=Math.sin(time*Math.PI*.4)
  waist.rotation.z=.56*value('bend')+.009*Math.sin(time*Math.PI/3)
  chest.rotation.x=.014*breath
  chest.rotation.y=.023*Math.sin(time*Math.PI/3)
  chest.rotation.z=.5*value('bend')
  chest.scale.y=1+.012*breath
  const tilt=value('tilt')-.22*value('bend')
  neckBone.rotation.set(value('nod')*.42,value('turn')*.4,tilt*.4,'ZXY')
  head.rotation.set(value('nod')*.58,value('turn')*.6,tilt*.6,'ZXY')
  const blink=smooth(.115-Math.abs((time+(model.male?.65:0))%3.9-3.5),0,.1)
  for(const eye of eyes)eye.scale.setScalar(.001+.999*blink)
  arms.forEach(arm=>{
    const {s,collar,shoulder,elbow,hinge,hand,fingers,thumb}=arm
    const next=fitArm(to,arm)
    const [upper,lower,palm]=fitArm(from,arm).map((v,j)=>{
      // 팔꿈치와 손목은 어깨보다 조금 늦게 이동한다.
      const ease=smooth(mix,.055*j,1)
      if(from.name==='rest' && to.circle===0 && j>0){
        const end=next[j]
        const control=V(s*.1,j===2?1.2:.45,1)
        const path=v.clone().lerp(end,ease).addScaledVector(control,3*ease*(1-ease))
        return path.normalize()
      }
      if(lift || rise || aroundHead){
        const through=aroundHead ? (j===0?V(s*.85,.2,-.13):V(s*.1,1,.08)).normalize() : V(s*(.39-.06*j),0,1).normalize()
        const t=ease*2
        const start=t<1?v:through, end=t<1?through:next[j]
        return start.clone().applyQuaternion(new T.Quaternion().slerp(
          new T.Quaternion().setFromUnitVectors(start,end),t<1?t:t-1))
      }
      const target=next[j]
      const delta=new T.Quaternion().setFromUnitVectors(v,target)
      return v.clone().applyQuaternion(new T.Quaternion().slerp(delta,ease))
    })
    collar.rotation.z=s*(.28*smooth(upper.y,-.45,1)+.015*breath)
    collar.rotation.y=-s*.2*smooth(upper.z,0,.8)
    // 몸 앞 경로로 팔을 접고, 팔꿈치가 완전히 뒤집히기 전에 제한한다.
    const circle=(from.circle!==null?1-k:0)+(to.circle!==null?k:0)
    const maxElbow=2.58+.09*circle, maxWrist=1.05+.25*circle
    const opening=upper.angleTo(lower)
    if(opening>maxElbow)lower.applyAxisAngle(lower.clone().cross(upper).normalize(),opening-maxElbow)
    const a=new T.Quaternion().setFromUnitVectors(V(0,0,1),upper).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2))
    const b=new T.Quaternion().setFromUnitVectors(upper,lower).multiply(a)
    const flex=lower.angleTo(palm)
    if(flex>maxWrist)palm.applyAxisAngle(palm.clone().cross(lower).normalize(),flex-maxWrist)
    const c=new T.Quaternion().setFromUnitVectors(lower,palm).multiply(b)
    const relax=smooth(-upper.y,.58,1)*smooth(-lower.y,.2,.95)
    c.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),s*.95*relax))
    const supporting=p=>p.name===(s<0?'cross':'-cross')
    const support=(supporting(from)?1-k:0)+(supporting(to)?k:0)
    if(support){
      const inward=new T.Quaternion().setFromUnitVectors(V(0,1,0),palm)
      c.slerp(inward.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI)),support)
    }
    shoulder.quaternion.copy(collar.quaternion).invert().multiply(a)
    elbow.quaternion.copy(a).invert().multiply(b)
    hinge.quaternion.identity().slerp(elbow.quaternion,.5)
    hand.quaternion.copy(b).invert().multiply(c)
    const grip=value('grip')+.33*support
    for(const {finger,tip} of fingers){
      finger.rotation.x=.13+.11*relax+1.29*grip
      tip.rotation.x=.13+.12*relax+1.47*grip
    }
    thumb.rotation.set(.4+grip,0,s*(.52*grip-.31))
  })
}

function studio(canvas,pair=false) {
  // 맥 그래픽의 가장자리 다듬기(antialias)가 몸 안쪽에 빈 점을 남겨서, 수업 화면은 크게 그려 줄인다(startTrainer의 density).
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:pair,preserveDrawingBuffer:pair})
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-100,100,220,-5,.1,2000)
  scene.add(new T.HemisphereLight(0xfff7f3,0xb5c2db,1.8))
  for(const [x,y,z,intensity,color] of [[-4,6,5,2.15,0xffe7d8],[5,3,-4,3,0xfff4f0],[2,1,4,.65,0xe2efff]]){
    const light=new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z);scene.add(light)
  }
  function size(w,h) {
    renderer.setSize(w,h,false)
    const height=Math.max(228,180*h/w)
    camera.left=-height*w/h/2;camera.right=-camera.left
    camera.top=height-4;camera.bottom=-4
    camera.updateProjectionMatrix()
  }
  camera.position.z=480
  return {scene,size,draw:()=>renderer.render(scene,camera)}
}

// 수업의 대사와 타이머는 그대로 두고, 각 자세 사이의 관절 회전을 매 화면마다 계산한다.
function startTrainer(stage,gender,outfit) {
  const canvas=document.createElement('canvas')
  const view=studio(canvas)
  let model=trainer(view.scene,gender==='m',outfit)
  // 새 캐릭터의 그림을 읽지 못하면 이전 3D로 수업을 이어 간다. 흰색은 이전 3D가 없어 초록으로 나온다.
  model.ready?.catch(error=>{
    console.warn('새 캐릭터 준비 실패',error)
    model.root.removeFromParent()
    model=trainer(view.scene,gender==='m',outfit,true)
  })
  stage.append(canvas)
  function resize(){
    const density=Math.max(2,Math.min(devicePixelRatio,2)*1.5)
    view.size(Math.round(stage.clientWidth*density),Math.round(stage.clientHeight*density))
  }
  resize()
  window.addEventListener('resize',resize)
  const origin=performance.now()
  let previous='rest',current='rest',start=origin,duration=1,spin=0
  function draw(now){
    const elapsed=now-start
    const blend=Math.min(1,Math.max(0,elapsed/duration))
    const progress=T.MathUtils.clamp(elapsed/9000,0,1)
    const phase=spin*6*Math.PI*(progress-Math.sin(progress*2*Math.PI)/(2*Math.PI))
    const time=(now-origin)/1000
    const {pose:shape,animate}=model.motion || {pose,animate:animateTrainer}
    const a=shape(previous,previous===current?phase:0), b=shape(current,phase)
    animate(model,a,b,blend,time)
    model.root.rotation.y=.045
    view.draw()
    requestAnimationFrame(draw)
  }
  draw(origin)
  return (name,ms,dir=0)=>{
    if(name==='-reach')name='reach'
    if(name===current && spin===dir)return
    previous=current
    current=name
    spin=dir
    start=performance.now()
    // 새 남자는 팔 당기기에서 팔을 한 번 내렸다가 간다
    if(model.male && model.motion && /cross/.test(previous) && name!=='rest'){duration=Math.min(ms,2800);return}
    if(model.male && previous==='wide' && name==='wrist'){duration=1700;return}
    duration=previous.startsWith('shoulder') && name.startsWith('shoulder') ? ms : Math.min(ms,name==='reach'||previous==='reach'?2600:1850)
  }
}

// 영상과 편집용 모델이 함께 쓰는 30초 시범 동작
const routine=[[0,'rest'],[.6,'rest'],[2,'tilt'],[2.65,'tilt'],[4.5,'-tilt'],
  [5.5,'turn'],[6.5,'down'],[7.5,'-turn'],[8.5,'tilt'],[9.45,'rest'],
  [10.85,'shoulder1'],[12,'shoulder2'],[13.15,'shoulder3'],[14.3,'shoulder4'],
  [15.45,'shoulder1'],[16.65,'wrist'],[20.65,'wrist'],[22.75,'reach'],
  [24.35,'side'],[25.65,'reach'],[27.25,'-side'],[28.25,'reach'],[30,'rest']]
function demoMotion(model,t){
  const i=routine.findIndex(([end])=>end>t)
  const [a,start]=routine[i<0?routine.length-2:i-1], [b,end]=routine[i<0?routine.length-1:i]
  const phase=Math.PI*(1-Math.cos(Math.PI*T.MathUtils.clamp(t-16.65,0,4)/2))
  const frame=name=>pose(name,name==='wrist'?phase:0)
  animateTrainer(model,frame(start),frame(end),(t-a)/(b-a),t)
}
