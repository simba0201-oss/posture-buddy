// 여자 캐릭터(초록·팥죽색·흰색 운동복). trainer.js 다음에 불러온다. 직접 고치지 말고 명세서 폴더의 trial/을 고친 뒤 tools/build-app.py woman으로 다시 만든다.
const Woman = (() => {
const HOME = new URL('woman/', document.currentScript.src).href;

// ===== motion.js =====
// 새 캐릭터의 팔 동작. trainer.js의 pose·fitArm·animateTrainer 세 함수를 복사해 겹치는 곳만 고쳤다. 앱에 넣을 때 이 셋을 바꾼다.
// 겹침 없이 움직이도록 trial/overlap.js로 재며 맞춘 값
const MOVE={low:.085,fore:.18,twist:.95,touch:[-3.2,4.6],press:[.14,.14,.07,-.28,-.99,-.85,2.3,4,3.5,2.6,1,.14],side:[.25,1,.2],tip:[11,6.7],curl:.44,hip:.03,up:[.04,-.26,-.3],nape:15.5,ahead:[.62,.44,.44],long:.14,grab:25.5,pole:[.58,-1,.6],drop:-4.4,thumb:[.18,.27,.12,.3,.7,.5],cross:[-.72,0,.8],hold:28,overUp:[.23,.25,.95],over:[.36,.41,.76],under:[-.17,.07,1.27]}
function pose(name,phase=0) {
  const p={name, circle:name.startsWith('shoulder')?Number(name.slice(-1))-1:null,grip:name==='wrist'?1:name.startsWith('shoulder')?MOVE.curl:0,tilt:0,turn:0,nod:0,bend:0,arms:[]}
  const sign=name.startsWith('-')?-1:1
  name=name.replace(/^-/,'')
  if(name==='rest')p.tilt=.096 // 원본처럼 고개를 5.5도 기울인다
  if(name==='tilt')p.tilt=sign*.43
  if(name==='down')p.nod=.55
  if(name==='turn'){p.turn=sign*.66;p.nod=.19}
  if(name==='side')p.bend=sign*.34
  for(const s of [-1,1]){
    const axis=(x,y,z)=>V(s*x,y,z).normalize()
    let upper=axis(.195+MOVE.hip,-1,-.045),lower=axis(MOVE.low+MOVE.hip,-1,MOVE.fore),palm=lower
    if(name.startsWith('shoulder')){
      const a=phase || p.circle*Math.PI/2
      p.phase=a
      const x=.34-.5*Math.sin(a),y=-.66*Math.cos(a)
      upper=axis(x,y,Math.sqrt(1-x*x-y*y))
      // 아래팔과 손은 팔 길이를 아는 fitArm에서 손끝이 어깨에 닿게 정한다
    }else if(name==='reach'||name==='side'){
      upper=axis(MOVE.up[0],1,MOVE.ahead[0])
      lower=axis(MOVE.up[1],1,MOVE.ahead[1])
      palm=axis(MOVE.up[2],1,MOVE.ahead[2])
    }else if(name==='forward'){
      upper=lower=palm=axis(.12,0,1)
    }else if(name==='wide'){
      upper=lower=palm=axis(1,0,.04)
    }else if(name==='behind'){
      palm=axis(-1,0,0)
    }else if(name==='cross'){
      if(s===sign){
        upper=axis(...MOVE.cross);lower=palm=axis(-1,.02,.04)
      }else{
        palm=axis(-.1,1,-.15)
      }
    }else if(name==='wrist'){
      upper=axis(.1,-1,.13);lower=axis(-.1,.34,1)
      palm=axis(.54*Math.sin(phase),.34+.63*Math.cos(phase),1)
    }
    p.arms.push([upper,lower,palm])
  }
  return p
}

const long=bone=>(bone.userData.base||bone.position).length() // 늘이기 전 뼈 길이
// 어깨 기준 손목 목표와 팔꿈치가 향할 방향으로 두 뼈의 회전을 구한다.
function fitArm(p,arm) {
  const {s,collar,shoulder,elbow,hand}=arm
  const [upper,lower,palm]=p.arms[s<0?0:1]
  const width=Math.abs(collar.position.x+(shoulder.userData.base||shoulder.position).x)
  if(p.circle!==null){ // 어깨 돌리기: 손끝은 어깨 위에 그대로 두고 팔꿈치만 원을 그린다
    const up=V(s*MOVE.side[0],MOVE.side[1],MOVE.side[2]).projectOnPlane(upper).normalize() // 팔이 접히는 쪽. 팔꿈치 원의 바깥이라 손이 어깨를 따라 돌지 않는다
    const at=(u,g)=>upper.clone().multiplyScalar(u).addScaledVector(up,g)
    const turnAt=((p.phase/Math.PI*6)%12+12)%12, i=Math.floor(turnAt), press=T.MathUtils.lerp(MOVE.press[i],MOVE.press[(i+1)%12],smooth(turnAt-i,0,1)) // 30도마다 잰, 손끝을 피부에 붙이는 값
    const touch=[MOVE.touch[0],MOVE.touch[1]+press]
    const a=long(elbow), b=long(hand), [ahead,inward]=MOVE.tip, reach=Math.hypot(ahead,inward) // 손목에서 굽힌 손끝까지
    const joint=at(a,0), line=at(...touch).sub(joint), d=line.length(), along=(b*b+d*d-reach*reach)/(2*d)
    line.normalize()
    const wrist=joint.clone().addScaledVector(line,along).addScaledVector(up.clone().projectOnPlane(line).normalize(),Math.sqrt(Math.max(0,b*b-along*along)))
    const tip=at(...touch).sub(wrist).normalize(), turn=upper.clone().cross(up).normalize()
    return [upper,wrist.clone().sub(joint).normalize(),tip.applyAxisAngle(turn,-Math.atan2(inward,ahead))]
  }
  if(['reach','side','-side'].includes(p.name)){
    const offset=(width-15)/long(elbow)
    return [upper.clone().setX(upper.x-s*offset).normalize(),lower,palm]
  }
  const support=p.name===(s<0?'cross':'-cross')
  if(!support && p.name!=='behind')return [upper,lower,palm]
  const target=support ? V(s*(MOVE.grab-2*width),MOVE.drop,MOVE.hold) : V(s*(MOVE.nape-width),19,-16)
  const pole=support ? V(s*MOVE.pole[0],MOVE.pole[1],MOVE.pole[2]) : V(s,.65,0)
  const a=long(elbow), b=long(hand), d=target.length()
  const along=(a*a+d*d-b*b)/(2*d)
  const bend=pole.projectOnPlane(target).normalize()
  const joint=target.clone().multiplyScalar(along/d).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
  const upper2=joint.clone().normalize(), lower2=target.sub(joint).normalize()
  if(support && MOVE.lean){ // 손목은 옆으로 조금밖에 꺾이지 않는다. 손을 아래팔 방향에서 이 각도까지만 세운다
    const now=Math.atan2(lower2.y,-s*lower2.x), up=now+Math.min(MOVE.lean,Math.max(0,Math.PI/2-now))
    palm.set(-s*Math.cos(up),Math.sin(up),-.15).normalize()
  }
  return [upper2,lower2,palm]
}

// 팔을 접되, 팔꿈치와 손목이 꺾이는 한계를 넘지 않게 한다.
function bendArm([upper,lower,palm],circle) {
  const maxElbow=2.58+.09*circle, maxWrist=1.05+.25*circle
  const opening=upper.angleTo(lower)
  if(opening>maxElbow)lower.applyAxisAngle(lower.clone().cross(upper).normalize(),opening-maxElbow)
  const flex=lower.angleTo(palm)
  if(flex>maxWrist)palm.applyAxisAngle(palm.clone().cross(lower).normalize(),flex-maxWrist)
  return [upper,lower,palm.normalize()]
}

// 위팔·아래팔·손의 방향 셋으로 각 뼈가 향할 회전을 구한다. p가 있으면 그 자세에 맞는 손바닥 방향까지 정한다.
function turnArm({s,elbow,hand},[upper,lower,palm],p) {
  const a=new T.Quaternion().setFromUnitVectors(V(0,0,1),upper).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2))
  const b=new T.Quaternion().setFromUnitVectors(upper,lower).multiply(a)
  const c=new T.Quaternion().setFromUnitVectors(lower,palm).multiply(b)
  const relax=smooth(-upper.y,.58,1)*smooth(-lower.y,.2,.95)
  c.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),s*MOVE.twist*relax))
  if(p && p.circle!==null){ // 어깨 돌리기에서는 손바닥이 어깨를 보게 돌린다
    const axis=palm.clone().normalize(), inside=V(0,0,-1).applyQuaternion(c).projectOnPlane(axis).normalize()
    const want=upper.clone().multiplyScalar(-elbow.position.length()).addScaledVector(lower,-hand.position.length()).projectOnPlane(axis).normalize()
    c.premultiply(new T.Quaternion().setFromAxisAngle(axis,Math.atan2(inside.clone().cross(want).dot(axis),inside.dot(want))))
  }
  if(p && p.name===(s<0?'cross':'-cross')){ // 반대 팔을 잡는 손
    c.setFromUnitVectors(V(0,1,0),palm).multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI))
  }
  return {a,b,c,relax}
}

function animateTrainer(model,from,to,mix,time) {
  if(from.name===to.name)from=to // 같은 자세를 다시 부르면 그대로 있는다
  const crossing=p=>p.name.endsWith('cross')
  // 팔 당기기에서 다른 팔 동작으로 바로 가면 두 팔이 부딪힌다. 팔을 한 번 내렸다가 간다.
  if(crossing(from) && to.name!=='rest' && to.name!==from.name){
    const down={...pose('rest'),tilt:0} // 지나가는 길이라 고개는 기울이지 않는다
    const part=to.name==='behind'?.42:.5 // 머리 뒤로 갈 때는 내리는 길보다 다시 올리는 길이 멀어 시간을 더 준다
    return mix<part ? animateTrainer(model,from,down,mix/part,time) : animateTrainer(model,down,to,(mix-part)/(1-part),time)
  }
  if(crossing(from) && to.name==='rest')return animateTrainer(model,to,from,1-mix,time) // 갔던 길을 거꾸로 돌아온다
  const {waist,chest,neckBone,head,arms,eyes}=model
  // 팔꿈치가 원의 네 지점마다 멈추지 않게 각도를 연속으로 진행한다.
  if(from.circle!==null && to.circle!==null){
    const delta=(to.circle-from.circle+6)%4-2
    const phase=(from.circle+delta*mix)*Math.PI/2
    from=to=pose('shoulder1',phase)
  }
  const k=smooth(mix,0,1)
  const aroundHead=(to.name==='behind') !== (from.name==='behind')
  const lift=from.name==='reach' && to.name==='rest'
  const rise=to.name==='reach' && ['rest','wrist'].includes(from.name)
  // 목을 숙인 가운데 지점에서 속도가 끊기지 않도록 반원으로 잇는다.
  const roll=['-tilt','turn','down','-turn','tilt']
  const u=roll.indexOf(from.name),v=roll.indexOf(to.name)
  if(u>=0 && v>=0 && Math.abs(u-v)===1){
    // 네 칸을 한 동작으로 잇는다. 첫 칸에서 서서히 빨라져 끝 칸에서 서서히 멈추고, 그 사이는 빠르기가 고르다.
    const gather=x=>x*x*x-x**4/2, way=u+(v-u)*mix, step=4/3*(way<1?gather(way):way>3?3-gather(4-way):way-.5)
    const angle=step*Math.PI/4
    from=to={...from,tilt:-.43*Math.cos(angle),nod:.46*Math.sin(angle),turn:.1*Math.sin(2*angle)} // 고개를 옆으로 많이 틀면 칸마다 빨라졌다 느려진다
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
  const holds=(p,s)=>p.name===(s<0?'cross':'-cross') // 이쪽 팔이 반대 팔을 잡는가
  const circleAt=m=>(from.circle!==null?1-smooth(m,0,1):0)+(to.circle!==null?smooth(m,0,1):0)
  const raised=p=>['reach','side','-side'].includes(p.name)?1:0, longer=1+MOVE.long*T.MathUtils.lerp(raised(from),raised(to),k)
  arms.forEach(arm=>{
    arm.longer=longer // 팔을 올리면 앞으로 기운 만큼 정면에서 짧아 보여, 그만큼 늘인다(rollArms)
    const {s,collar,shoulder,elbow,hinge,hand,fingers,thumb,thumbTip}=arm
    const next=fitArm(to,arm)
    const began=fitArm(from,arm)
    const aim=mix=>bendArm(began.map((v,j)=>{
      // 팔꿈치와 손목은 어깨보다 조금 늦게 이동한다.
      const ease=smooth(mix,.055*j,1)
      if(from===to)return v.clone()
      if(from.name==='rest' && to.circle===0 && j>0){
        const end=next[j]
        const control=V(s*.1,j===2?1.2:.45,1)
        const path=v.clone().lerp(end,ease).addScaledVector(control,3*ease*(1-ease))
        return path.normalize()
      }
      // 팔을 가로지를 때는 몸통에 닿지 않게 앞으로 돌아간다. [바깥, 위, 앞]
      if(crossing(to)){
        const holder=holds(to,s)
        const [x,y,z]=j===0 ? (holder?[0,0,0]:MOVE.overUp) : holder ? MOVE.under : MOVE.over
        return v.clone().lerp(next[j],ease).addScaledVector(V(s*x,y,z),3*ease*(1-ease)).normalize()
      }
      if(lift || rise || aroundHead){
        const through=aroundHead ? (j===0?V(s*.85,.2,-.13):V(s*.1,1,.08)).normalize() : V(s*(.39-.06*j),0,1).normalize()
        // 머리 뒤로 갈 때는 두 길의 길이에 맞춰 시간을 나눈다. 짧은 길에서 느리고 긴 길에서 빨라지지 않는다.
        const first=v.angleTo(through), half=aroundHead?T.MathUtils.clamp(first/(first+through.angleTo(next[j])),.3,.7):.5
        // 중간 지점에서 빠르기가 툭 바뀌지 않게, 앞길과 뒷길을 그 둘레에서 서서히 바꿔 탄다. 두 길은 각자 고른 빠르기로 간다.
        const swing=(a,b,m)=>a.clone().applyAxisAngle(a.clone().cross(b).normalize(),a.angleTo(b)*m)
        const near=.8*Math.min(half,1-half), w=smooth(ease,half-near,half+near)
        const one=swing(v,through,ease/half), two=swing(through,next[j],(ease-half)/(1-half))
        return w===0?one:w===1?two:one.lerp(two,w).normalize()
      }
      const target=next[j]
      const delta=new T.Quaternion().setFromUnitVectors(v,target)
      return v.clone().applyQuaternion(new T.Quaternion().slerp(delta,ease))
    }),circleAt(mix))
    const [upper,lower,palm]=aim(mix)
    collar.rotation.z=s*(.28*smooth(upper.y,-.45,1)+.015*breath)
    collar.rotation.y=-s*.2*smooth(upper.z,0,.8)
    const support=holds(to,s)?k:0
    const {a,b,c,relax}=turnArm(arm,[upper,lower,palm],from===to?from:null)
    if(from!==to){
      // 손끝이 지나는 길을 잘게 따라가며 손 방향을 옮기고, 끝 자세와 모자란 회전은 고르게 나눠 더한다. 손이 갑자기 뒤집히지 않는다.
      const start=aim(0), end=aim(1), last=turnArm(arm,end,to).c, carry=turnArm(arm,start,from).c, aimed=start[2].clone()
      const follow=q=>{carry.premultiply(new T.Quaternion().setFromUnitVectors(aimed,q));aimed.copy(q)}
      let done=false
      for(let i=1;i<=24;i++){
        if(!done && i/24>=mix){follow(palm);c.copy(carry);done=true}
        follow(i<24?aim(i/24)[2]:end[2])
      }
      const rest=last.multiply(carry.invert()), angle=2*Math.atan2(V(rest.x,rest.y,rest.z).dot(aimed),rest.w)
      c.premultiply(new T.Quaternion().setFromAxisAngle(palm,Math.atan2(Math.sin(angle),Math.cos(angle))*k))
    }
    shoulder.quaternion.copy(collar.quaternion).invert().multiply(a)
    elbow.quaternion.copy(a).invert().multiply(b)
    hinge.quaternion.identity().slerp(elbow.quaternion,.5)
    hand.quaternion.copy(b).invert().multiply(c)
    const grip=value('grip')+.33*support
    fingers.forEach(({finger,tip},j)=>{ // 힘을 뺀 손은 새끼 쪽으로 갈수록 더 굽는다
      const loose=relax*(.8+.2*j)
      finger.rotation.x=.1+.18*loose+1.29*grip
      tip.rotation.x=.16+.5*loose+1.47*grip
    })
    thumb.rotation.set(.1+.2*relax+.35*grip,0,s*(MOVE.thumb[0]+MOVE.thumb[1]*relax+MOVE.thumb[3]*grip)) // 벌린 채 만든 엄지를 모은다
    thumbTip.rotation.set(.1+MOVE.thumb[5]*grip,0,s*(MOVE.thumb[2]+MOVE.thumb[4]*grip))
  })
}

// ===== head.js =====
// 시험 제작: 여자 머리. 길이 단위는 기준 그림(female-head-001)의 픽셀이다.
// x는 화면 오른쪽, y는 그림의 세로 위치(아래로 커짐), z는 얼굴 앞쪽.
// T(=THREE)는 먼저 불러온 trainer.js가 정한다.
const CX = 288, SX = 760, BX = 1260, W = 1536, H = 1024;

// 표의 값 사이를 매끄럽게 잇는다.
function curve(rows) {
  const n = rows.length, d = [];
  for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][1] - rows[i][1]) / (rows[i + 1][0] - rows[i][0]));
  const m = rows.map((r, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return y => {
    if (y <= rows[0][0]) return rows[0][1];
    if (y >= rows[n - 1][0]) return rows[n - 1][1];
    let i = 0; while (rows[i + 1][0] < y) i++;
    const h = rows[i + 1][0] - rows[i][0], t = (y - rows[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * rows[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * rows[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
// 세 덩어리(머리카락, 얼굴, 목)의 단면. 앞뒤 값은 옆 그림의 가로 위치에서 읽었다.
const parts = [
  { from: 211, to: 612, n: 2.15, // 머리카락
    w: curve([[211, 4], [217, 60], [230, 108], [265, 143], [300, 161], [350, 172], [400, 173], [445, 166], [490, 150], [530, 124], [570, 92], [612, 58]]),
    f: curve([[211, 735], [217, 712], [230, 684], [250, 650], [275, 612], [300, 595], [330, 596], [380, 599], [420, 602], [445, 614], [470, 690], [500, 735], [612, 775]]),
    b: curve([[211, 760], [217, 800], [230, 865], [250, 912], [290, 950], [340, 970], [400, 978], [450, 968], [500, 945], [540, 912], [575, 872], [612, 852]]) },
  { from: 330, to: 650, n: 2.5, // 얼굴
    w: curve([[330, 100], [400, 124], [450, 126], [500, 123], [535, 116], [565, 102], [595, 82], [615, 64], [632, 45], [643, 25], [650, 5]]),
    f: curve([[330, 606], [400, 600], [440, 602], [470, 607], [510, 605], [545, 602], [575, 604], [604, 614], [622, 616], [634, 626], [643, 642], [650, 672]]),
    b: curve([[330, 850], [560, 850], [600, 820], [650, 740]]) },
  { from: 540, to: 745, n: 2.1, // 목
    w: curve([[540, 66], [600, 71], [650, 73], [690, 78], [715, 92], [735, 124], [745, 150]]),
    f: curve([[540, 690], [630, 700], [660, 706], [700, 716], [725, 708], [745, 690]]),
    b: curve([[540, 868], [580, 856], [640, 856], [690, 864], [745, 888]]) }
];
const bump = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
// 좁게 솟은 코, 입술, 턱과 살짝 들어간 눈 주변
const nose = curve([[448, 0], [478, 4], [496, 13], [510, 22], [521, 28], [529, 25], [538, 12], [549, 2], [558, 0]]);
// 앞머리: 이마는 그대로 두고, 가르마 양쪽으로 내려온 머리만 앞으로 띄운다
const partL = curve([[300, 33], [340, 10], [375, -12], [410, -48], [445, -110]]), partR = curve([[300, 35], [335, 45], [370, 64], [410, 92], [440, 112]]);
const bang = curve([[262, 0], [300, 18], [340, 33], [385, 38], [425, 27], [462, 0]]);
const fringe = (x, y) => bang(y) * T.MathUtils.smoothstep(Math.max(partL(y) - x, x - partR(y)), -4, 18);
function detail(x, y) {
  const a = Math.abs(x);
  return nose(y) * bump(x, 0, 10 + 7 * T.MathUtils.smoothstep(y, 490, 522)) + 5 * bump(a, 16, 8) * bump(y, 529, 10)
    + 6 * bump(x, 0, 34) * bump(y, 573, 13) + 3 * bump(x, 0, 28) * bump(y, 588, 9) - 10 * bump(a, 62, 32) * bump(y, 466, 24)
    + fringe(x, y);
}
// 턱 밑은 목 쪽으로 갈수록 올라간다
const under = (y, z) => 15 * bump(y, 648, 22) * (1 - T.MathUtils.smoothstep(z, 62, 116)) * T.MathUtils.smoothstep(z, 0, 45);
const axis = -10; // 회전 중심에서 바깥으로 표면을 찾는다
let onNeck = 0; // 방금 찾은 표면이 목이면 1, 턱이면 0
function radius(y, sin, cos) {
  let best = 0; const each = [0, 0, 0];
  for (const p of parts) {
    if (y < p.from || y > p.to) continue;
    const w = p.w(y), front = SX - p.f(y), back = SX - p.b(y), c = (front + back) / 2, d = (front - back) / 2;
    const inside = r => Math.abs(r * sin / w) ** p.n + Math.abs((axis + r * cos - c) / d) ** p.n < 1;
    let r = 0; // 가장 바깥쪽 경계를 바깥에서부터 찾는다
    for (let q = 260; q > 0; q -= 4) if (inside(q)) { let lo = q, hi = q + 4; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; inside(m) ? lo = m : hi = m; } r = lo; break; }
    each[parts.indexOf(p)] = r;
    // 덩어리가 만나는 곳을 부드럽게 합친다
    const k = 7; best = best && r ? Math.max(best, r) + Math.max(k - Math.abs(best - r), 0) ** 2 / (4 * k) : Math.max(best, r);
  }
  onNeck = T.MathUtils.smoothstep(each[2] - Math.max(each[0], each[1]), -4, 6);
  return best;
}
const N = 216, rowsY = [];
for (let y = 211; y < 235; y += 2) rowsY.push(y);
for (let y = 235; y <= 745; y += y > 595 && y < 660 ? 1 : 3) rowsY.push(y);
function headGeometry() {
  const pos = [], idx = [], lift = [], neck = [];
  rowsY.forEach((y, i) => {
    for (let j = 0; j < N; j++) {
      const a = j / N * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), r = radius(y, s, c), x = r * s;
      const z = axis + r * c + (c > 0 ? detail(x, y) * Math.min(1, c * 1.6) : 0);
      pos.push(x, H / 2 - y + under(y, z), z); lift.push(c > 0 ? fringe(x, y) / 38 : 0); neck.push(onNeck);
      if (i) { const q = i * N + j, u = i * N + (j + 1) % N; idx.push(q - N, q, u - N, u - N, q, u); }
    }
  });
  for (let j = 1; j < N - 1; j++) idx.push(0, j, j + 1); // 정수리 꼭대기의 작은 구멍을 막는다. 고개를 숙이면 검은 점으로 보인다
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('lift', new T.Float32BufferAttribute(lift, 1)); g.setAttribute('neck', new T.Float32BufferAttribute(neck, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// ── 눈 깜빡임 ── animateTrainer가 주는 값(0 뜬 눈, 1 감은 눈)을 받아 눈꺼풀을 그린다. 뜬 눈일 때는 아무것도 바꾸지 않는다
const SHUT = { value: 0 }, EYES = [{ scale: { setScalar(v) { SHUT.value = Math.min(1, Math.max(0, (v - .001) / .999)); } } }];
// 눈 자리는 정면 그림에서 읽었다. mid: 눈 가운데 x, half: 반폭, inner·outer: [왼쪽, 오른쪽] 눈머리와 눈꼬리 높이, top: 뜬 윗눈꺼풀, sag: 감은 선이 처지는 정도, skin: [왼쪽 위, 오른쪽 위, 아래], line: 속눈썹 [색, 굵기, 길이]
const LID = ({ mid, half, inner, outer, top, sag, skin, line }) => `if(shut>.004&&p.z>40.){ float sx=sign(p.x), k=step(0.,p.x), u=(abs(p.x)-${mid}.)/${half}., bow=max(0.,1.-u*u), v=${H / 2}.-p.y-mix(mix(${inner[0]}.,${inner[1]}.,k),mix(${outer[0]}.,${outer[1]}.,k),(u+1.)*.5);
          float tail=max(0.,u-1.), edge=mix(-${top}.*sqrt(bow),${sag}*bow,shut)-tail*3.*(1.-shut)+tail*tail*4.; // 눈꺼풀 끝이 지나는 선
          float dome=(${top}.+9.)*sqrt(max(0.,1.-(u-.2)*(u-.2)/2.62)), area=smoothstep(-dome,-dome+5.,v)*smoothstep(-1.3,-1.02,u)*(1.-smoothstep(1.5,1.78,u)); // 눈 모양을 따라 칠해 앞머리와 눈썹을 건드리지 않는다
          vec3 lid=mix(mix(vec3(${skin[0]}),vec3(${skin[1]}),k),vec3(${skin[2]}),smoothstep(-${top}.,${sag},v)); lid*=1.-.10*exp(-(v-edge+4.)*(v-edge+4.)/16.)*bow-.09*exp(-(v+${top}.*.62*bow)*(v+${top}.*.62*bow)/1.69)*bow; // 속눈썹 위 그늘과 쌍꺼풀 자국
          float cover=area*smoothstep(0.,.22,shut)*max(1.-smoothstep(edge-.6,edge+.6,v),smoothstep(.72,.98,shut)*(1.-smoothstep(${sag}+5.,${sag}+10.,v)));
          c=mix(c,lid,cover);
          float w=v-edge, thick=${line[1]}*mix(.55,1.,smoothstep(-1.,.6,u))*(1.-smoothstep(1.1,1.5,u)), len=${line[2]}*mix(.35,1.,smoothstep(-.6,.9,u)), hairAt=abs(fract((u*${half}.-w*(.35+.6*max(u,0.)))/5.4)-.5)*5.4;
          float ink=max(1.-smoothstep(thick-.7,thick+.7,abs(w)),step(0.,w)*(1.-smoothstep(.75,1.35,hairAt+1.1*w/len))*(1.-smoothstep(len*.8,len,w)))*smoothstep(-1.08,-.96,u)*(1.-smoothstep(1.3,1.5,u));
          c=mix(c,vec3(${line[0]}),.92*ink*smoothstep(.1,.35,shut)); }`;
const GLOSS = `{ vec3 e=normalize(vn); float shine=max(0.,dot(e,normalize(vec3(-.25,.62,.74)))); c*=1.+GLOW*pow(shine,6.)*smoothstep(.12,.34,c.r); }`; // 머리카락에만 약한 윤기: 밝은 결만 조금 더 밝힌다
// 그림 한 장 = [몇 번째 그림 파일, 몸을 돌린 각도, 그림 안 중심 x, 좌우 뒤집기]
const RAW = [[0, 0, CX, 1], [0, -90, SX, 1], [0, 90, SX, -1], [0, 180, BX, 1]];
// 45도와 옆은 이 입체를 찍은 화면 위에 다시 칠한 그림을 쓴다
const FIXED = [[0, 0, CX, 1], [1, -45, 384, 1], [1, 45, 1152, 1], [2, -90, 384, 1], [2, 90, 1152, 1], [0, 180, BX, 1]];
function material(maps, kind = 0) { // 0 머리, 1 올림머리, 2 귀
  const views = maps.length > 1 ? FIXED : RAW, fixed = maps.length > 1;
  const f = v => Number(v).toFixed(5);
  const sum = views.map(([m, deg, cx, flip]) => { const a = deg * Math.PI / 180, c = f(Math.cos(a)), s = f(Math.sin(a));
    return `add(map${m}, ${f(cx)}+${f(flip)}*(p.x*(${c})+p.z*(${s})), dot(q,vec3(${f(-Math.sin(a))},0.,${c})), ${f(deg)}, hair, face, sum);`; }).join('\n        ');
  return new T.ShaderMaterial({ transparent: !kind, side: T.DoubleSide, uniforms: Object.fromEntries([['kind', { value: kind }], ['shut', SHUT], ...maps.map((m, i) => ['map' + i, { value: m }])]),
    vertexShader: `attribute vec3 rest; attribute vec3 restNormal; attribute float lift; attribute float neck; attribute vec3 slide; varying float nk; varying vec3 p; varying vec3 n; varying float up; varying float side; varying vec3 vn;
      #include <skinning_pars_vertex>
      void main(){ up=lift; nk=neck; p=rest; n=restNormal; 
        #include <skinbase_vertex>
        vec3 objectNormal=vec3(1.,0.,0.);
        #include <skinnormal_vertex>
        float turn=normalize((modelViewMatrix*vec4(objectNormal,0.)).xyz).z; side=abs(turn); // 0 정면, 1 옆
        vec3 transformed=position+slide*smoothstep(.12,.62,-turn*sign(position.x))*(1.-smoothstep(.78,.92,side)); // 먼 쪽만 옮긴다
        #include <skinning_vertex>
        vn=normal;
        #ifdef USE_SKINNING
        vn=(skinMatrix*vec4(normal,0.)).xyz;
        #endif
        vn=(modelViewMatrix*vec4(vn,0.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`,
    fragmentShader: `${maps.map((m, i) => 'uniform sampler2D map' + i + ';').join('')} uniform float kind; uniform float shut; varying vec3 p; varying vec3 n; varying float up; varying float side; varying float nk; varying vec3 vn;
      void add(sampler2D map, float x, float facing, float deg, float hair, float face, inout vec4 sum){
        float y=${H / 2}.-p.y; if(kind==0.&&deg==0.&&y>590.&&p.z>0.&&p.z<74.) y=max(y,mix(672.,y,smoothstep(62.,74.,p.z))); // 턱 뒤의 목에 정면 그림의 턱이 비치지 않게, 목 그늘 자리를 읽는다
        vec3 c=texture2D(map,vec2(x/${W}.,1.-y/${H}.)).rgb; float d=distance(c,vec3(.843,.800,.788));
        float a=mix(smoothstep(.07,.16,d),smoothstep(.55,.8,d),hair);
        float w=pow(max(facing${fixed ? '' : '+(deg==0.?.45*face:0.)'},0.),${fixed ? '10.' : 'mix(9.,4.,face)'})*(a+1e-5);
        ${fixed ? '' : 'if(abs(deg)==90.) w*=1.-.97*face;'}
        if(kind==2.) w=abs(deg)==90.&&facing>0.?1.:0.;
        sum+=vec4(c*w,w); }
      void main(){ vec3 q=normalize(n); float y=${H / 2}.-p.y;
       
        float hair=kind==1.?1.:max(1.-smoothstep(265.,300.,y),smoothstep(.08,.35,up)); // 띄운 앞머리에는 살색을 칠하지 않는다
        float front=mix(104.,55.,smoothstep(400.,450.,y));
        float face=kind>0.?0.:smoothstep(front,front+38.,p.z)*smoothstep(235.,265.,y)*(1.-smoothstep(632.,655.,y));
        vec3 base=mix(vec3(.945,.725,.605),vec3(.36,.25,.22),kind==2.?0.:max(hair,step(y,440.)));
        if(kind!=2.){ float w=p.x+.12*p.z; base*=mix(1.,.86+.16*sin(w*.55+1.7*sin(w*.21))+.07*sin(w*1.7),max(hair,step(y,440.))); } // 위에서만 보이는 정수리에도 머릿결을 넣는다
        vec4 sum=vec4(base,1.)*1e-4;
        ${sum}
        vec3 c=sum.rgb/sum.a, shade=vec3(.875,.645,.53);
        c=mix(c,shade,(kind==0.?smoothstep(.35,.75,-q.y)*smoothstep(600.,625.,y)*(1.-smoothstep(655.,670.,y))*(1.-smoothstep(40.,95.,p.z)):0.)); // 턱 밑 그늘. 앞에서 보이는 턱 끝에는 칠하지 않는다
        if(kind==0.){ // 이마에 남은 머리카락 자국은 같은 높이의 깨끗한 이마색으로 덮는다
          vec3 brow=vec3(0.); for(int i=-2;i<=2;i++) brow+=.2*textureLod(map0,vec2(300./1536.,1.-(y+14.+float(i)*6.)/1024.),1.).rgb; // 아래쪽 깨끗한 이마 여러 곳을 섞어야 한 줄이 늘어난 가로 결도, 위 머리카락이 번진 얼룩도 안 생긴다

          c=mix(c,brow,smoothstep(16.,30.,p.x)*step(p.x,125.)*step(0.,p.z)*smoothstep(352.,366.,y)*(1.-smoothstep(0.,9.,y-mix(399.,406.,smoothstep(66.,76.,p.x))))*(1.-smoothstep(.02,.12,up)));
          c=mix(c,vec3(.33,.225,.19),.75*smoothstep(.4,.6,up)*smoothstep(.46,.62,c.r)); // 띄운 앞머리에 비친 살색
        }
        if(kind==0.) c=mix(c,vec3(.925,.68,.56),(1.-smoothstep(.6,1.,length(vec2((p.z+2.)/20.,(y-528.)/34.))))*smoothstep(.45,.65,c.r)); // 머리 그림에 있던 귓불이 귀 앞에 겹쳐 보이지 않게 지운다
        if(kind==0.) c=mix(c,vec3(.93,.70,.575),.8*smoothstep(.3,.7,-q.y)*smoothstep(585.,605.,y)*(1.-smoothstep(655.,670.,y))*smoothstep(30.,60.,p.z)*(1.-smoothstep(95.,125.,p.z))); // 턱 밑면의 밝은 띠를 목 그늘과 이어지는 색으로
        if(kind==0.&&p.z>90.){ // 옆에서 볼 때만 콧방울 선과 콧구멍을 그린다. 정면은 정면 그림에 이미 있다
          float ax=abs(p.x), sv=smoothstep(.75,.99,side), ring=(length(vec2(ax,y)-vec2(13.,530.))/10.-1.)/.24, nx=(ax-11.)/4., ny=(y-540.)/2.2;
          c=mix(c,vec3(.78,.47,.37),.42*sv*exp(-ring*ring)*smoothstep(13.,18.,ax)*smoothstep(516.,526.,y));
          c=mix(c,vec3(.47,.24,.18),.75*sv*exp(-nx*nx-ny*ny)); }
        float below=0.;
        if(kind==0.){ // 귀에서 턱 끝까지 턱선은 하나만 둔다: 그림에 칠해진 선과 입체의 턱 밑 경계가 따로 보이지 않게, 선 위는 볼색으로 고르고 선 아래는 목의 색과 그늘로 잇는다
          float t=clamp((y-540.)/105.,0.,1.), s=p.z-(-14.+86.*t+24.*t*t*t), on=smoothstep(538.,560.,y)*(1.-smoothstep(640.,652.,y))*(1.-smoothstep(84.,104.,p.z))*step(-70.,p.z)*smoothstep(.55,.7,c.r);
          c=mix(c,mix(vec3(.905,.665,.535),vec3(.94,.712,.592),smoothstep(-4.,30.,s)),on*smoothstep(-6.,2.,s)*(1.-smoothstep(16.,52.,s)));
          below=on*(1.-smoothstep(-14.,9.,s));
          c=mix(c,mix(vec3(.975,.77,.66),vec3(.93,.70,.575),smoothstep(-50.,30.,p.z)),below*smoothstep(-70.,-40.,s)*(1.-smoothstep(626.,646.,y)*nk)); }
        if(kind==0.) c=mix(c,vec3(.80,.555,.43),.62*max(nk,below)*smoothstep(-40.,35.,p.z)*smoothstep(575.,610.,y)*(1.-smoothstep(640.,712.,y))); // 턱이 목에 드리우는 그늘. 원본처럼 턱선을 또렷하게 한다
        if(kind==0.) c*=mix(vec3(1.),vec3(.87,.77,.72),.62*smoothstep(.3,.62,side)*(1.-smoothstep(.76,.94,side))*smoothstep(462.,496.,y)*(1.-smoothstep(.1,.72,normalize(vn).z))*face*(1.-up)*(1.-nk)); // 고개를 돌렸을 때만, 코 옆면과 먼 볼처럼 비껴 보이는 면에 옅은 그늘
        if(kind==2.){ float v=(y-492.)/49., u=(abs(p.x)-137.+v*12.)/17.; // 정면에서는 옆 그림이 귀에 늘어나므로, 원본처럼 밝은 귓바퀴와 붉은 안쪽을 직접 칠한다
          vec3 own=mix(vec3(.95,.70,.575),vec3(.985,.80,.70),smoothstep(.45,.95,u)); own=mix(own,vec3(.74,.41,.31),.9*(1.-smoothstep(.45,1.,length(vec2((u-.12)/.5,(v+.12)/.62)))));
          own*=mix(vec3(.88,.80,.76),vec3(1.),smoothstep(-.75,-.1,u)); // 뺨과 닿는 쪽 그늘
          c=mix(c,own*mix(1.,.9,smoothstep(.5,1.,v)),smoothstep(.2,.6,q.z)*(1.-smoothstep(.15,.65,side)));
          c=mix(c,vec3(.92,.68,.56)*mix(1.04,.88,smoothstep(-1.,1.,(y-492.)/49.)),smoothstep(-.15,.3,-q.z)); } // 귀 뒷면
        if(kind==0.) ${LID({ mid: 63, half: 30, inner: [479, 478], outer: [467, 465], top: 26, sag: '9.', skin: ['.86,.625,.50', '.915,.69,.57', '.935,.68,.565'], line: ['.17,.105,.085', '1.7', '7.'] })}
        if(kind!=2.) ${GLOSS.replace('GLOW', '.22*(kind==1.?1.:max(1.-smoothstep(425.,455.,y)*step(20.,p.z),up)*(1.-smoothstep(.5,.62,c.r)))')}
        gl_FragColor=vec4(c,kind==0.?1.-smoothstep(716.,740.,y):1.); } // 목 아래 끝은 몸통 그림으로 서서히 넘어간다` });
}
function add(group, g, mat) { // 움직이기 전 위치로 그림을 고정한다
  g.setAttribute('rest', g.attributes.position.clone()); g.setAttribute('restNormal', g.attributes.normal.clone());
  const m = new T.Mesh(g, mat); group.add(m); return m;
}
// 원본 비율에 맞게 눈 아래 얼굴만 짧게 하고, 줄어든 만큼 목을 늘인다. 그림은 rest 좌표를 읽으므로 함께 줄어든다
const slim = y => .055 * T.MathUtils.smoothstep(y, 540, 600) * (1 - T.MathUtils.smoothstep(y, 640, 652)); // 아래턱을 원본 너비로 좁힌다
const shorten = curve([[430, 430], [474, 474], [560, 555], [650, 640], [745, 745]]);
// 코를 높인다. 그림은 높이기 전 자리(rest)를 읽으므로 정면 얼굴은 바뀌지 않는다
const noseUp = curve([[434, 0], [452, 4], [474, 6], [496, 7], [512, 7.5], [521, 7.5], [529, 11], [535, 15], [541, 13], [546, 5], [552, 0]]);
const raise = (x, y) => noseUp(y) * Math.exp(-((Math.abs(x) / (13 + 9 * T.MathUtils.smoothstep(y, 485, 525))) ** 3)); // 세제곱이라 가운데가 납작해 코끝이 둥글다
// 얼굴 굴곡: 눈구멍은 들어가고 광대·입술·턱 끝은 나온다. 앞뒤 깊이만 바꾸므로 정면 얼굴은 그대로다. a는 가운데에서 옆으로 떨어진 거리
const sculpt = (a, y) => -1.5 * bump(a, 52, 24) * bump(y, 464, 19) - 4 * bump(a, 104, 26) * bump(y, 460, 22) // 눈구멍과 관자놀이
  + 3.5 * bump(a, 70, 32) * bump(y, 510, 27) // 광대
  + 2 * bump(a, 60, 20) * bump(y, 572, 22) - 10 * T.MathUtils.smoothstep(a, 45, 95) * bump(y, 588, 32) // 입가에서 볼 아래로 물러난다
  - 1 * bump(a, 0, 26) * bump(y, 553, 7) + 2 * bump(a, 0, 24) * bump(y, 566, 6) - 1.5 * bump(a, 0, 34) * bump(y, 574, 3.5) + 1.5 * bump(a, 0, 21) * bump(y, 583, 6) // 인중, 윗입술, 입술 사이, 아랫입술
  + 1 * bump(a, 0, 30) * bump(y, 600, 10) + 4.5 * bump(a, 0, 25) * bump(y, 624, 17) - 5 * T.MathUtils.smoothstep(a, 20, 55) * bump(y, 632, 18); // 입술 밑 오목한 곳, 턱 끝
// 머리 윤곽을 원본처럼 둥글게: 위로 갈수록 옆을 좁히고, 띄운 앞머리는 챙처럼 나오지 않게 당긴다
const round = curve([[211, .2], [265, .2], [290, .125], [314, .09], [348, .05], [383, .03], [412, .035], [449, .055], [500, .055], [560, 0]]);
const tuck = (x, y) => 1 - round(y) * T.MathUtils.smoothstep(Math.abs(x), 30 + 40 * T.MathUtils.smoothstep(y, 395, 455), 130);
// 고개를 돌리면 먼 쪽 눈과 입꼬리가 윤곽에 잘리지 않게 얼굴 겉면을 따라 코 쪽으로 미끄러진다. 옮기는 양(a는 옆으로 떨어진 거리)
const slip = (a, y) => 15 * T.MathUtils.smoothstep(a, 6, 42) * (1 - T.MathUtils.smoothstep(a, 86, 126)) * bump(y, 464, 38) + 9 * T.MathUtils.smoothstep(a, 4, 42) * (1 - T.MathUtils.smoothstep(a, 54, 92)) * bump(y, 572, 26);
function slideAlong(g) {
  const p = g.attributes.position, rest = g.attributes.rest, up = g.attributes.lift, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const j = i % N, row = i - j, x = p.getX(i), s = Math.sign(x), want = Math.abs(x) - slip(Math.abs(rest.getX(i)), H / 2 - rest.getY(i)) * (1 - up.getX(i));
    if (rest.getZ(i) < 20 || Math.abs(x) - want < .05) continue;
    let k = i; const at = q => row + (q - row + N) % N; // 같은 높이의 고리를 따라 코 쪽으로 걷는다
    for (let n = 0; n < 60 && Math.abs(p.getX(at(k - s))) > want; n++) k = at(k - s);
    const m = at(k - s), xa = Math.abs(p.getX(k)), xb = Math.abs(p.getX(m)), t = Math.min(1, Math.max(0, (xa - want) / Math.max(xa - xb, 1e-3)));
    out.set([p.getX(k) + (p.getX(m) - p.getX(k)) * t - x, p.getY(k) + (p.getY(m) - p.getY(k)) * t - p.getY(i), p.getZ(k) + (p.getZ(m) - p.getZ(k)) * t - p.getZ(i)], i * 3);
  }
  g.setAttribute('slide', new T.BufferAttribute(out, 3));
}
const BUN = 26; // 올림머리를 내리는 정도
function fitFace(group) {
  for (const m of group.children) {
    const p = m.geometry.attributes.position;
    const nk = m.geometry.attributes.neck;
    const up = m.geometry.attributes.lift;
    if (nk) for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * tuck(p.getX(i), H / 2 - p.getY(i))); p.setZ(i, p.getZ(i) - 12 * up.getX(i) + 13 * bump(H / 2 - p.getY(i), 250, 22) * T.MathUtils.smoothstep(p.getZ(i), 40, 120)); }
    if (m.name === 'bun') for (let i = 0; i < p.count; i++) { // 원본처럼 세 갈래로 말린 윤곽
      const x = p.getX(i), y = p.getY(i) - (H / 2 - 206), a = Math.atan2(x, y), l = [[.33, .07], [-.84, .06], [1.02, .06]].reduce((k, [c, d]) => k - d * bump(a, c, .17), 1);
      p.setXYZ(i, x * l * .98, H / 2 - 206 - BUN + y * l * 1.04, p.getZ(i)); }
    if (nk) for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) + sculpt(Math.abs(p.getX(i)), H / 2 - p.getY(i)) * T.MathUtils.smoothstep(p.getZ(i), 20, 80) * (1 - nk.getX(i)) * (1 - up.getX(i)));
    if (nk) for (let i = 0; i < p.count; i++) if (p.getZ(i) > 90) p.setZ(i, p.getZ(i) + raise(p.getX(i), H / 2 - p.getY(i)));
    if (nk) for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - slim(H / 2 - p.getY(i)) * (1 - nk.getX(i))));
    for (let i = 0; i < p.count; i++) p.setY(i, H / 2 - (H / 2 - p.getY(i) > 745 ? H / 2 - p.getY(i) : H / 2 - p.getY(i) < 430 ? H / 2 - p.getY(i) : shorten(H / 2 - p.getY(i))));
    m.geometry.computeVertexNormals();
    if (nk) slideAlong(m.geometry);
  }
}
// 귀 옆 잔머리: [굵기, 밝기, 어느 쪽, 지나는 점(앞뒤 위치가 없으면 머리카락 표면)]. 원본에서 잰 자리로, 귀 앞을 지나 S자로 휜다
const LOCKS = [
  [5, .12, 1, [[108, 380], [119, 420], [130, 475, 36], [143, 530, 16], [150, 576, 10], [136, 618, 12], [115, 652, 18], [106, 682, 20]]],
  [2.8, .3, 1, [[113, 398], [135, 490, 27], [152, 545, 10], [156, 590, 6], [144, 630, 8], [136, 655, 12]]],
  [2.2, .4, 1, [[118, 426], [130, 520, 26], [128, 570, 26], [112, 596, 32], [104, 594, 36]]],
  [5, .12, -1, [[110, 392], [124, 426], [137, 478, 34], [151, 528, 16], [156, 570, 10], [146, 612, 10], [131, 644, 14], [130, 676, 16]]],
  [2.8, .3, -1, [[117, 406], [142, 495, 25], [160, 548, 8], [166, 590, 4], [158, 626, 6], [146, 648, 10]]],
  [2.2, .4, -1, [[122, 430], [138, 520, 26], [140, 566, 22], [124, 592, 28], [114, 606, 32]]]];
function buildHead(maps) {
  const group = new T.Group(), mat = material(maps);
  add(group, headGeometry(), mat);
  // 올림머리: 도넛처럼 말린 결을 낮은 굴곡으로 만든다
  const bun = new T.SphereGeometry(1, 96, 64), v = new T.Vector3(), q = bun.attributes.position;
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i); const lump = 1 + .035 * Math.sin(5 * Math.atan2(v.x, v.y) + 3 * v.z);
    q.setXYZ(i, v.x * 122 * lump, H / 2 - 206 + v.y * 95 * lump - v.z * 14, SX - 873 + v.z * 108 * lump);
  }
  bun.computeVertexNormals(); add(group, bun, material(maps, 1)).name = 'bun';
  for (const s of [-1, 1]) { // 귀와 귀 옆 잔머리
    const ear = new T.SphereGeometry(1, 40, 28);
    ear.scale(13, 49, 32); ear.rotateZ(-s * .24); ear.rotateY(s * -.5); ear.translate(s * 137, H / 2 - 492, SX - 800);
    ear.computeVertexNormals(); add(group, ear, material(maps, 2));
  }
  fitFace(group);
  const hair = group.children[0].geometry.attributes.position;
  const onHair = (x, y) => { let best = 1e9, z = 0; for (let i = 0; i < hair.count; i++) if (hair.getZ(i) > 0) { const d = (hair.getX(i) - x) ** 2 + (hair.getY(i) - y) ** 2; if (d < best) { best = d; z = hair.getZ(i); } } return z; };
  for (const s of [-1, 1]) {
    for (const [r, tone, side, pts] of LOCKS) if (side === s) {
      const path = new T.CatmullRomCurve3(pts.map(([x, y, z]) => { const h = H / 2 - (y > 430 ? shorten(y) : y); return new T.Vector3(s * x, h, z ?? onHair(s * x, h) + 1.5); }));
      const n = 90, strand = new T.TubeGeometry(path, n, 1, 10), a = strand.attributes.position, c = new T.Vector3(), rgb = [];
      for (let i = 0; i <= n; i++) { const t = i / n; path.getPointAt(t, c); const w = r * Math.min(1, .08 + t * 3) * Math.max((1 - t) ** .75, .2) + .35; // 머리카락 밑에서 가늘게 나와 끝으로 갈수록 가늘고 옅게
        const fade = Math.min(1, t * 8) * (1 - T.MathUtils.smoothstep(t, .6, 1));
        for (let k = 0; k <= 10; k++) { const e = i * 11 + k; a.setXYZ(e, c.x + (a.getX(e) - c.x) * w, c.y + (a.getY(e) - c.y) * w, c.z + (a.getZ(e) - c.z) * w);
          const h = new T.Color(0x3d2a25).lerp(new T.Color(0x8a6252), T.MathUtils.clamp(tone + .22 * Math.min(1, t * 2.5) * Math.sin(k * 2.51 + t * 5) + .3 * t, 0, 1)); rgb.push(h.r, h.g, h.b, fade); } }
      strand.setAttribute('color', new T.Float32BufferAttribute(rgb, 4));
      const m = new T.Mesh(strand, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); m.name = 'strand'; m.renderOrder = 1; /* 머리카락 다음에 그려야 가장자리에 흰 점이 안 생긴다 */ group.add(m);
    }
  }
  return group;
}

// ===== female-outline.js =====
// outline.js로 잰 여자 몸 윤곽: [그림 높이, 바깥 반폭, 다리 안쪽, 옆 앞쪽 x, 옆 뒤쪽 x]
const FEMALE = [[300, 73.0, 0.0, 690.8, 806.6],
  [308, 71.4, 0.0, 689.4, 803.4],
  [316, 69.8, 0.0, 690.6, 800.2],
  [324, 67.8, 0.0, 694.0, 797.2],
  [332, 65.4, 0.0, 698.0, 794.4],
  [340, 63.0, 0.0, 700.0, 791.8],
  [348, 60.8, 0.0, 700.0, 789.4],
  [356, 58.6, 0.0, 700.6, 787.2],
  [364, 56.6, 0.0, 701.6, 785.4],
  [372, 54.9, 0.0, 702.8, 784.4],
  [380, 52.4, 0.0, 704.4, 782.8],
  [388, 51.3, 0.0, 706.0, 781.2],
  [396, 52.5, 0.0, 706.0, 782.2],
  [404, 55.9, 0.0, 705.8, 785.4],
  [412, 60.5, 0.0, 703.8, 789.2],
  [420, 65.1, 0.0, 702.4, 793.2],
  [428, 69.1, 0.0, 701.8, 798.0],
  [436, 72.8, 0.0, 701.0, 803.2],
  [444, 76.5, 0.0, 700.6, 808.8],
  [452, 79.9, 0.0, 700.0, 814.6],
  [460, 82.6, 0.0, 700.4, 820.0],
  [468, 85.3, 0.0, 701.0, 824.0],
  [476, 87.6, 0.0, 701.4, 827.6],
  [484, 89.8, 0.0, 702.4, 830.2],
  [492, 91.6, 0.0, 703.2, 831.8],
  [500, 93.2, 0.0, 704.0, 832.0],
  [508, 94.4, 0.0, 704.0, 831.8],
  [516, 95.1, 0.0, 703.4, 831.0],
  [524, 95.8, 0.0, 702.4, 828.8],
  [532, 96.0, 0.0, 702.0, 825.0],
  [540, 96.0, 0.0, 701.2, 820.4],
  [548, 95.4, 1.1, 701.0, 814.4],
  [556, 94.7, 1.5, 701.0, 811.2],
  [564, 94.0, 1.0, 701.0, 810.0],
  [572, 92.2, 1.0, 702.3, 808.0],
  [580, 91.2, 1.1, 703.0, 808.0],
  [588, 89.7, 1.6, 703.8, 808.2],
  [596, 88.2, 1.7, 705.0, 807.0],
  [604, 86.2, 2.3, 706.2, 806.4],
  [612, 84.3, 3.1, 707.4, 805.6],
  [620, 82.5, 3.8, 709.2, 804.6],
  [628, 80.4, 4.3, 711.0, 803.4],
  [636, 78.6, 4.7, 712.6, 802.0],
  [644, 76.9, 5.0, 714.4, 800.8],
  [652, 74.2, 5.0, 716.8, 799.6],
  [660, 72.1, 5.0, 718.8, 798.8],
  [668, 70.2, 5.0, 720.6, 797.4],
  [676, 68.3, 4.6, 721.8, 796.4],
  [684, 66.9, 4.9, 723.8, 795.6],
  [692, 65.7, 5.3, 725.6, 795.2],
  [700, 65.0, 5.1, 727.0, 795.0],
  [708, 64.3, 6.3, 728.4, 795.8],
  [716, 64.0, 7.6, 731.2, 796.8],
  [724, 64.7, 9.0, 734.0, 798.2],
  [732, 65.7, 10.8, 736.4, 801.2],
  [740, 67.1, 11.6, 739.0, 803.4],
  [748, 68.5, 11.9, 740.4, 805.4],
  [756, 69.9, 11.1, 741.0, 807.4],
  [764, 70.8, 10.2, 741.8, 808.8],
  [772, 71.4, 9.1, 742.0, 809.8],
  [780, 71.5, 8.3, 742.0, 810.8],
  [788, 71.4, 7.4, 742.8, 811.0],
  [796, 70.8, 7.4, 743.4, 810.8],
  [804, 69.8, 7.4, 744.2, 810.0],
  [812, 68.5, 7.6, 745.0, 809.2],
  [820, 67.2, 8.4, 746.0, 808.0],
  [828, 65.3, 9.4, 746.8, 806.8],
  [836, 63.6, 10.4, 747.8, 805.8],
  [844, 61.5, 10.8, 749.0, 804.4],
  [852, 59.6, 11.5, 749.8, 803.6],
  [860, 57.7, 12.4, 750.8, 802.4],
  [868, 55.6, 12.4, 751.6, 801.0],
  [876, 53.7, 12.4, 752.4, 799.8],
  [884, 51.8, 12.5, 752.6, 799.4],
  [892, 50.1, 12.5, 753.6, 798.2],
  [900, 48.3, 12.4, 754.0, 797.6],
  [908, 46.9, 11.4, 754.0, 797.2],
  [916, 44.9, 12.3, 753.4, 796.4]];

// ===== body.js =====
// 시험 제작: 여자 초록 운동복의 몸. 그림(female-sport-body-001)의 픽셀로 모양을 만들고 cm로 줄여 앱의 뼈대 동작에 연결한다.
const K = .1774, FX = 348.5, ZX = 768, BKX = 1191.5, FLOOR = 1012;
const at = (x, py, z = 0) => new T.Vector3(x * K, (FLOOR - py) * K, z * K);
const col = i => curve(FEMALE.map(r => [r[0], r[i]]));
const outer = col(1), inner = col(2), front = col(3), back = col(4);
// 어깨와 목은 팔이 붙은 곳이라 따로 정한다: [높이, 반폭, 옆 앞쪽, 옆 뒤쪽]
const TOP = [[207, 21, 756, 795], [214, 25, 753, 799.5], [220, 42, 750.5, 803], [222.5, 58, 749, 804.3], [226, 70, 747, 806], [231, 76, 745, 808.3], [243, 80, 740, 812], [262, 81, 727, 815], [280, 77, 707, 813], [292, 74, 696, 810], [300, outer(300), front(300), back(300)]];
const upper3 = [1, 2, 3].map(i => curve(TOP.map(r => [r[0], r[i]])));
const edge = y => y < 300 ? upper3.map(f => f(y)) : [outer(y), front(y), back(y)];
const SHOE = [[916, 12.5, 42.5, 754, 796], [930, 9.5, 43.5, 751, 796], [942, 7.5, 46.5, 741, 797], [952, 5.5, 50, 731, 800], [962, 5, 53.5, 718, 802], [972, 4.5, 56.5, 703, 804], [980, 4.5, 58.5, 690, 806], [988, 4.5, 60.5, 680, 807], [996, 4.5, 61.5, 674, 809], [1004, 5.5, 62, 673, 810], [1010, 8, 61, 678, 808], [1012, 26, 40, 735, 750]];

function loft(rows, n, point) {
  const pos = [], idx = [];
  rows.forEach((row, i) => { for (let j = 0; j < n; j++) {
    pos.push(...point(row, j / n * 2 * Math.PI));
    if (i) { const q = i * n + j, u = i * n + (j + 1) % n; idx.push(q - n, q, u - n, u - n, q, u); }
  } });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
const step = T.MathUtils.smoothstep, se = (v, n) => Math.sign(v) * Math.abs(v) ** (2 / n);
const torsoGeometry = () => loft([...range(207, 249, 1.5), ...range(252, 536, 3.5), 541], 96, (y, a) => {
  const [w, f, b] = edge(y), d = (b - f) / 2, zc = ZX - (f + b) / 2, s = Math.sin(a), c = Math.cos(a);
  const one = 1 / ((Math.abs(s) / w) ** 2.3 + (Math.abs(c) / d) ** 2.3) ** (1 / 2.3);
  const h = w / 2, two = 2 * Math.abs(s) / h / (s * s / h / h + c * c / d / d); // 가랑이로 갈수록 두 다리 모양으로 나뉜다
  const r = T.MathUtils.lerp(one, Math.max(two, 0), step(y, 440, 536));
  return at(r * s, y, zc + r * c).toArray();
});
// 팥죽색 바지: female-yoga-orig-001에서 잰 [높이, 바깥 반폭, 안쪽, 옆 앞쪽, 옆 뒤쪽]. 920부터 발목 고무단
const PANTS = [[532, 96, 0, 702, 825], [541, 95.9, .4, 701, 820.3], [556, 95, 1, 700, 817.5], [576, 93, 1.2, 698.8, 817.5], [600, 91, 2, 698.6, 817.3], [624, 90, 3.5, 700, 815], [656, 88.5, 5.5, 703, 813], [696, 87.5, 6.5, 706.5, 811], [736, 87.5, 7, 711, 815], [776, 88, 6, 715, 819], [816, 87.5, 4, 721, 819], [848, 85, 2.8, 725, 818], [864, 82.5, 2.5, 727, 817], [880, 78.5, 3, 729.5, 815], [896, 73, 4, 733, 812], [904, 70, 5, 736, 809], [912, 65.5, 7.5, 740, 806], [917, 60.5, 9.8, 744.5, 803], [920, 56, 10.4, 748.5, 800], [924, 56.6, 9.6, 747.4, 801], [930, 56, 10, 748, 800.6], [934, 54, 11.6, 750, 799], [935, 51.5, 14, 753, 796]];
const pantsCols = [1, 2, 3, 4].map(i => curve(PANTS.map(r => [r[0], r[i]])));
const pantsGeometry = s => loft([...range(532, 912, 4), 914, 916, 918, 920, 922, 924, 927, 930, 932, 934, 934.6, 926], 56, (y, a) => {
  const [o, i, f, b] = pantsCols.map((c, k) => c(y) + (y === 926 ? [-5, 5, 5, -5][k] : 0)); // 마지막 줄은 고무단 안쪽
  return at(s * ((i + o) / 2) + (o - i) / 2 * se(Math.sin(a), 2.1), y, ZX - (f + b) / 2 + (b - f) / 2 * se(Math.cos(a), 2.1)).toArray();
});
const legGeometry = (s, bare) => loft(bare ? [...range(532, 904, 4), 908, 908.6, 902] : [...range(532, 912, 4), ...range(916, 1012, 3)], 56, (y, a) => {
  let i, o, f, b;
  if (y < 916) { [i, o, f, b] = [inner(y) * step(y, 541, 566), outer(y), front(y), back(y)]; }
  else [i, o, f, b] = [1, 2, 3, 4].map(k => curve(SHOE.map(r => [r[0], r[k]]))(y));
  if (bare && (y === 908.6 || y === 902)) { i += 1.6; o -= 1.6; f += 1.6; b -= 1.6; }
  const n = y > 960 ? 2.5 : 2.1;
  return at(s * ((i + o) / 2) + (o - i) / 2 * se(Math.sin(a), n), y, ZX - (f + b) / 2 + (b - f) / 2 * se(Math.cos(a), n)).toArray();
});
// 팔: 어깨 관절에서 손끝까지의 거리마다 [거리, 정면 반폭, 옆 반폭, 축에서 벗어난 정도]
const SH = [75.5, 262], AX = [.573, .819], ELBOW = 122, WRIST = 250;
const ARM = [[-39, 1, 1, 0], [-37, 11, 10, 0], [-30, 21, 19, 0], [-17, 27, 26, 0], [0, 28.5, 29, 0], [18, 28, 28.5, 0], [39, 24, 26, 0], [61, 20.8, 23, 0], [84, 19, 21, 0], [105, 17.6, 19.5, 0], [122, 17.6, 19, 0], [144, 18.4, 19, 0], [168, 17.4, 17.5, 0], [192, 15, 15, 0], [216, 12.7, 13, 0], [242, 10.4, 11.8, 0], [250, 10.1, 11.9, 0], [269, 10.1, 11.9, 0]];
const armCols = [1, 2, 3].map(i => curve(ARM.map(r => [r[0], r[i]])));
// slim을 줄이면 그림을 팔 안쪽에서 읽어, 가장자리의 밝은 선이 묻지 않는다
const armGeometry = (s, slim = 1) => loft([...range(-39, -15, 2), ...range(-12, 263, 5), 266, 269], 36, (u, a) => {
  const [w, d, off] = armCols.map((f, i) => f(u) * (i < 2 ? slim * (1 - .97 * step(u, 244, 269)) : 1)), q = off + s * w * Math.sin(a); // q는 바깥쪽이 +
  return at(s * (SH[0] + AX[0] * u + AX[1] * q), SH[1] + AX[1] * u - AX[0] * q, 7 - ZX + 758 + d * Math.cos(a)).toArray();
});

const CUFF = 249;
const sleeveGeometry = (s, slim = 1) => loft([...range(-39, -15, 2), ...range(-12, 243, 5), 246, CUFF, CUFF + .3, CUFF + 1, 240], 36, (u, a) => {
  const inside = u === 240 ? 4 : u > CUFF ? 1 : 0, puff = 1.5 * step(u, 10, 60) + .5 * step(u, 236, 240) - inside * 1.1;
  const [w, d, off] = armCols.map((f, i) => i < 2 ? (f(u) + puff) * slim * (u === -39 ? .02 : 1) : f(u)), q = off + s * w * Math.sin(a);
  return at(s * (SH[0] + AX[0] * u + AX[1] * q), SH[1] + AX[1] * u - AX[0] * q, 7 - ZX + 758 + d * Math.cos(a)).toArray();
});

// 그림 한 장 = [각도, 그림 안 중심 x, 좌우 뒤집기, 몇 번째 그림 파일]. 45도 그림은 이 입체를 찍은 화면 위에 다시 칠한 것이다
// 손: 뼈마디마다 굵기가 다른 막대를 부드럽게 이어 붙인 덩어리의 겉면을 뜬다. 손뼈 기준 cm: -y가 손끝, z가 손등, -x가 엄지 쪽
const FINGERS = [[-2.4, 7.5, .8], [-.8, 8.4, .82], [.8, 7.9, .79], [2.3, 6.3, .7]], KNUCKLE = -7.5; // [자리, 길이, 굵기]
const THUMB = [[-2, -2.4, -.5], [-3.75, -5, -.95], [-5.2, -7.35, -1.1], [-6.3, -9.35, -1.05]]; // 뿌리, 두 마디, 끝. 벌린 채로 만들고 동작에서 모은다
const PIP = .48; // 손가락 가운데 마디 자리(길이 비율)
const rod = (p, a, b, ra, rb) => { // 점에서 막대 겉면까지 거리
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const t = Math.min(1, Math.max(0, (px * x + py * y + pz * z) / (x * x + y * y + z * z)));
  return Math.hypot(px - x * t, py - y * t, pz - z * t) - ra - (rb - ra) * t;
};
const melt = (a, b, k) => Math.min(a, b) - Math.max(k - Math.abs(a - b), 0) ** 2 / (4 * k);
const arch = x => .16 - .055 * x * x; // 손등은 가운데가 살짝 높다
const joints = FINGERS.map(([x, len]) => [0, PIP, .76, 1].map((t, i) => [x * (1 + .16 * t), KNUCKLE - (len - .5) * t, arch(x) - [0, .06, .2, .42][i]]));
const fingerAt = (p, j) => { const q = joints[j], r = FINGERS[j][2]; return melt(melt(rod(p, q[0], q[1], r * .98, r * .9), rod(p, q[1], q[2], r * .92, r * .8), .12), rod(p, q[2], q[3], r * .81, r * .62), .12); };
let thumbShape = { at: THUMB, r: [1.05, .86, .84, .76, .8, .6], soft: [.2, .15], web: .75 }; // 남자는 만들 때 자기 엄지로 바꾼다
const thumbAt = p => { const { at: [a, b, c, d], r, soft } = thumbShape; return melt(melt(rod(p, a, b, r[0], r[1]), rod(p, b, c, r[2], r[3]), soft[0]), rod(p, c, d, r[4], r[5]), soft[1]); };
// 손바닥: 손목에서 손가락 뿌리까지 [내려간 거리, 반폭, 반두께]. 손목은 팔과 같은 굵기
const PALM = [[-3.6, 216], [-2.7, 235], [-1.2, 243], [0, 250]].map(([y, u]) => [y, armCols[1](u) * K, armCols[0](u) * K]).concat([[1.4, 2.2, 1.68], [3, 2.52, 1.42], [5, 2.98, 1.16], [7, 3.02, .98], [8.6, 2.95, .9]]);
const palmCols = [1, 2].map(i => curve(PALM.map(r => [r[0], r[i]])));
function palmAt(p, even) { // even: 이음매의 빛을 팔과 똑같이 맞출 때
  const y = -p[1], grow = even ? 1 : .97 + .042 * step(y, -3.2, -1.6); // 팔 속에서 시작해 팔 겉면과 겹친다
  const rx = (y < .3 ? armCols[1](WRIST + y / K) * K * (1 - step(y, -.6, .3)) + palmCols[0](y) * step(y, -.6, .3) : palmCols[0](y)) * grow, rz = (y < .3 ? armCols[0](WRIST + y / K) * K * (1 - step(y, -.6, .3)) + palmCols[1](y) * step(y, -.6, .3) : palmCols[1](y)) * grow;
  let d = -melt(-Math.max((Math.hypot(p[0] / rx, (p[2] - arch(p[0]) * step(y, 1, 6)) / rz) - 1) * Math.min(rx, rz), -y - 3.4), 7.7 - y, 1);
  FINGERS.forEach(([x, , r], j) => { d = melt(d, rod(p, [x * .6, -3, 0], joints[j][0], .85, r * 1.06), .9); });
  d = melt(d, rod(p, [-.9, .2, -.2], [-3.1, -4.3, -.8], .95, .95), .9); // 엄지 두덩: 손목에서 완만하게 불러 온다
  return melt(d, rod(p, [1.1, -.2, -.2], [2.15, -5.6, -.45], .85, .85), .9); // 새끼 쪽 손날
}
function handAt(p, even) {
  const palm = palmAt(p, even); let d = palm;
  for (let j = 0; j < 4; j++) d = Math.min(d, melt(palm, fingerAt(p, j), .4));
  return melt(d, thumbAt(p), thumbShape.web);
}
function surface(field, c, lo, n) { // 겉면을 격자로 떠서 삼각형으로 만든다(surface nets)
  const id = (i, j, k) => i + n[0] * (j + n[1] * k), v = new Float32Array(n[0] * n[1] * n[2]), at3 = (i, j, k) => [lo[0] + i * c, lo[1] + j * c, lo[2] + k * c];
  // 여섯 칸 묶음의 가운데가 겉면에서 넉넉히 멀면 그 묶음은 안이나 밖 한쪽뿐이라 자세히 재지 않는다. 겉면 모양은 같고 시작이 빨라진다
  const B = 6, far = B / 2 * Math.sqrt(3) * c * 1.6;
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const mid = field(at3(i + B / 2, j + B / 2, k + B / 2)), skip = Math.abs(mid) > far;
    for (let z = k; z < Math.min(k + B, n[2]); z++) for (let y = j; y < Math.min(j + B, n[1]); y++) for (let x = i; x < Math.min(i + B, n[0]); x++) v[id(x, y, z)] = skip ? mid : field(at3(x, y, z));
  }
  const cell = new Int32Array(v.length).fill(-1), pos = [], idx = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let x = 0, y = 0, z = 0, m = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) {
      const A = [a & 1, a >> 1 & 1, a >> 2], b = a | bit, C = [b & 1, b >> 1 & 1, b >> 2], p = v[id(i + A[0], j + A[1], k + A[2])], q = v[id(i + C[0], j + C[1], k + C[2])];
      if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += A[0] + (C[0] - A[0]) * t; y += A[1] + (C[1] - A[1]) * t; z += A[2] + (C[2] - A[2]) * t; m++; }
    }
    if (m) { cell[id(i, j, k)] = pos.length / 3; pos.push(...at3(i + x / m, j + y / m, k + z / m)); }
  }
  const D = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) D.forEach((e, a) => {
    const p = v[id(i, j, k)] < 0, q = v[id(i + e[0], j + e[1], k + e[2])] < 0; if (p === q) return;
    const f = D[(a + 1) % 3], g = D[(a + 2) % 3], w = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => cell[id(i - s * f[0] - t * g[0], j - s * f[1] - t * g[1], k - s * f[2] - t * g[2])]);
    p ? idx.push(w[0], w[1], w[2], w[0], w[2], w[3]) : idx.push(w[0], w[2], w[1], w[0], w[3], w[2]);
  });
  return { pos, idx };
}
const handCache = new Map();
function handGeometry() {
  if (handCache.has(thumbShape)) return handCache.get(thumbShape);
  const THUMB = thumbShape.at;
  const { pos, idx } = surface(handAt, .17, [-7.6, -16.4, -2.9], [66, 120, 30]), nor = [], nail = [], h = .04;
  for (let i = 0; i < pos.length; i += 3) {
    const p = [pos[i], pos[i + 1], pos[i + 2]], g = [0, 1, 2].map(a => { const q = [...p], r = [...p]; q[a] += h; r[a] -= h; return handAt(q, true) - handAt(r, true); }), l = Math.hypot(...g);
    g.forEach(e => nor.push(e / l));
    const shut = step(-p[1], -.5, 2.5) * (1 - Math.min(1, Math.max(0, handAt(p.map((e, a) => e + g[a] / l * .55)) / .55))); // 손가락 사이처럼 막힌 곳은 어둡게
    let on = 0; // 손톱
    joints.forEach((q, j) => { const r = FINGERS[j][2], x = (p[0] - q[3][0]) / (r * .5), y = (p[1] - q[3][1] - .18) / .56; if (g[2] / l > .25) on = Math.max(on, 1 - step(Math.hypot(x, y), .75, 1.05)); });
    { const a = new T.Vector3(...THUMB[3]), e = a.clone().sub(new T.Vector3(...THUMB[2])).normalize(), up = new T.Vector3(e.y, -e.x, .75).normalize(), side = e.clone().cross(up), q = new T.Vector3(...p).sub(a); // 엄지 손톱은 앞에서 보이는 쪽
      if (up.dot(new T.Vector3(...g)) / l > .25) on = Math.max(on, 1 - step(Math.hypot(q.dot(side) / .43, (q.dot(e) + .08) / .64), .75, 1.05)); }
    nail.push(on > 0 ? on : -shut);
  }
  const made = { pos, nor, nail, idx }; handCache.set(thumbShape, made); return made;
}
// 손의 한 점이 어느 뼈를 얼마나 따라가는지: 손가락은 가장 가까운 것, 마디에서는 부드럽게 나눈다
function handWeights(p, { elbow, hand, fingers, thumb, thumbTip }) {
  const THUMB = thumbShape.at, wrist = step(WRIST - p[1] / K, WRIST - 22, WRIST + 8), near = FINGERS.map((e, j) => Math.exp(-Math.max(fingerAt(p, j), -.3) / .1)), sum = near.reduce((a, b) => a + b, 1e-9);
  const e = THUMB[1].map((v, i) => v - THUMB[0][i]), L = Math.hypot(...e), q = p.map((v, i) => v - THUMB[0][i]), along = q.reduce((a, v, i) => a + v * e[i], 0) / L;
  const th = step(along, -.4, 2.6) * (1 - step(thumbAt(p), .02, .7)) * (p[1] < KNUCKLE && p[0] > -3.6 ? 0 : 1), bend = step(along, L + 1.7, L + 3.1);
  const h = step(KNUCKLE - p[1], -.9, .7) * (1 - th), out = [[thumb, th * (1 - bend) * wrist], [thumbTip, th * bend * wrist], [elbow, 1 - wrist]];
  fingers.forEach(({ finger, tip, len }, j) => { const w = h * near[j] / sum, t = step(KNUCKLE - p[1], len * PIP - .6, len * PIP + .6); out.push([finger, w * (1 - t)], [tip, w * t]); });
  out.push([hand, wrist * (1 - th) * (1 - h)]);
  return out.sort((a, b) => b[1] - a[1]);
}

// 맨발: 흰색 원본 그림(female-white-orig-001)에서 잰 치수. 왼발 기준 cm: x가 바깥쪽, y가 바닥에서 높이, z가 앞
const TOES = [[[3.35, 1.75, 9.4], [3.0, 1.42, 13], [2.85, 1.18, 15.2], 1.36, 1.14], [[5.0, 1.8, 9.4], [5.35, 1.5, 12.8], [5.45, .86, 15], .9, .78], [[6.3, 1.7, 8.8], [6.9, 1.35, 12.2], [7.02, .8, 14.2], .84, .72], [[7.4, 1.5, 7.8], [8.1, 1.2, 11], [8.3, .74, 12.9], .78, .67], [[8.3, 1.3, 6.6], [9.1, 1.0, 9.6], [9.3, .7, 11.3], .73, .63]];
// 발등은 발목 앞에서 꺾인 뒤 낮고 길게 눕는다. 곧은 빗변이 되면 뒤꿈치를 든 발처럼 보인다
const SOLE = [[[4.5, 7.6, -2.6], [4.2, 2.7, -3.4], 2.3, 2.75, 1], [[4.6, 5.8, .2], [3.95, 3.4, 6], 2.3, 1.85, 1.9], [[3.95, 3.4, 6], [3.6, 1.8, 10.8], 1.85, 1.3, 1], [[5, 5.1, .2], [5.6, 2.9, 6], 2.2, 1.7, 1.2], [[5.6, 2.9, 6], [5.8, 1.6, 10.4], 1.7, 1.2, 1], [[5.4, 3.9, .2], [7.2, 2.1, 5], 2.2, 1.6, 1.2], [[7.2, 2.1, 5], [8.1, 1.45, 8.2], 1.6, 1.2, 1], [[4.9, 2.3, -2], [8.4, 1.35, 6.8], 2.3, 1.25, 1.2], [[2.85, 9.5, -.9], [2.9, 8.7, -.9], .8, .8, 1.6], [[6.75, 8.3, -1.6], [6.7, 7.4, -1.6], .8, .8, 1.6]];
const soleAt = p => SOLE.reduce((d, [a, b, ra, rb, k]) => melt(d, rod(p, a, b, ra, rb), k), melt(rod(p, [4.95, 22, -.7], [4.75, 8.2, -1], 2.5, 2.4), rod(p, [4.95, 22, -2.1], [4.6, 8, -2.5], 2.5, 2.25), .8));
const toeAt = (p, [a, b, c, ra, rb]) => melt(rod(p, a, b, ra * 1.05, ra), rod(p, b, c, ra, rb), .3);
const footAt = p => { const sole = soleAt(p); return Math.max(TOES.reduce((d, t) => Math.min(d, melt(sole, toeAt(p, t), .8)), sole), .9 * (1 - step(p[0], 2.5, 5.5)) * step(p[2], -1.5, 2) * (1 - step(p[2], 4.5, 8.5)) - p[1]); }; // 안쪽 발바닥은 바닥에서 살짝 뜬다
const footCache = {};
function footGeometry(hem) { // hem: 바지 끝단 높이(cm)
  if (footCache[hem]) return footCache[hem];
  const { pos, idx } = surface(footAt, .22, [-.2, -.5, -7.2], [52, 96, 112]), nor = [], nail = [], h = .05;
  for (let i = 0; i < pos.length; i += 3) {
    const p = [pos[i], pos[i + 1], pos[i + 2]], g = [0, 1, 2].map(a => { const q = [...p], r = [...p]; q[a] += h; r[a] -= h; return footAt(q) - footAt(r); }), l = Math.hypot(...g);
    g.forEach(e => nor.push(e / l));
    const shut = (1 - Math.min(1, Math.max(0, footAt(p.map((e, a) => e + g[a] / l * .7)) / .7))) * .85 * step(p[2], 6, 9); // 발가락 사이
    let on = 0;
    TOES.forEach(([, b, c, , r]) => { if (g[1] / l > .2) on = Math.max(on, 1 - step(Math.hypot((p[0] - c[0]) / (r * .66), (p[2] - c[2] - r * .25) / (r * .6)), .8, 1.05)); });
    const dim = Math.max(shut, .8 * step(p[1], hem - 1.8, hem), .5 * (1 - step(p[1], 0, .9))); nail.push(on * (1 - dim) - dim * (1 - on)); // 바지 끝단 밑과 바닥 닿는 곳은 그늘
  }
  return footCache[hem] = { pos, nor, nail, idx };
}

// 표를 GLSL 식으로 바꾼다: y가 표의 높이를 지날 때마다 값이 이어지며 변한다
const ramp = (rows, d = 4) => { const c = curve(rows), a = rows[0][0], z = rows.at(-1)[0], v = y => c(y).toFixed(3); let t = v(a); for (let y = a; y < z; y += d) t += `+(${(c(Math.min(y + d, z)) - c(y)).toFixed(3)})*clamp((y-${y.toFixed(1)})/${Math.min(d, z - y).toFixed(1)},0.,1.)`; return t; };
// 상의 윗선 [높이, 가운데에서 몇 칸]: 원본 정면에서 잰 끈의 안쪽·바깥쪽, 뒤 그림에서 잰 등판. 목선 아래는 둥근 타원
const STRAP = { fi: [[212, 32], [220, 32], [236, 33.5], [242, 32.5]],
  fo: [[212, 43], [220, 43], [230, 46], [236, 47.5], [242, 49], [248, 51.5], [254, 54], [260, 57.5], [266, 61.5], [272, 65.5], [278, 69.5], [284, 72.5], [292, 77]],
  bo: [[212, 43], [219, 43], [224, 36.5], [230, 31], [236, 26], [242, 22], [248, 19], [254, 17], [266, 16], [278, 17.5], [284, 20], [290, 23], [296, 27.5], [302, 33.5], [308, 42], [314, 54]] };
const SKIN = `float oval(vec2 q, vec2 r){ float l=length(q/r); return (l-1.)*l/max(length(q/r/r),1e-4); } // 타원 바깥으로 떨어진 거리
      vec3 soft(float t){ return mix(vec3(.925,.70,.57),vec3(.98,.785,.672),smoothstep(.3,1.,t)); }`;
// 팔이 몸통에 얼마나 가까운지, 그 자리 몸통 면이 어디를 보는지 구한다. 두 면의 빛을 이어 어깨 경계를 없애는 데 쓴다
const JOIN = ([chest, right, left]) => `
      float shell(vec3 q){ float y=${FLOOR}.-q.y/${K}; float w=${ramp(range(207, 331, 6).map(y => [y, edge(y)[0]]), 6)}; float a=${ramp(range(207, 331, 6).map(y => [y, edge(y)[1]]), 6)}; float b=${ramp(range(207, 331, 6).map(y => [y, edge(y)[2]]), 6)};
        return pow(pow(abs(q.x)/${K}/w,2.3)+pow(abs(q.z/${K}-${ZX}.+(a+b)*.5)/((b-a)*.5),2.3),1./2.3)-1.; }
      void join(vec3 world, vec3 wn){ mat4 A=getBoneMatrix(${chest}.), C=getBoneMatrix(rest.x<0.?${right}.:${left}.), M=A*.5+C*.5; vec3 q=(inverse(M)*vec4(world,1.)).xyz;
        M=mat4(0.); float k=smoothstep(34.,80.,abs(q.x)/${K})*(1.-smoothstep(262.,330.,${FLOOR}.-q.y/${K}))*.8; M=A*(1.-k)+C*k; q=(inverse(M)*vec4(world,1.)).xyz;
        cp=q; float o=shell(q); vec3 g=(vec3(shell(q+vec3(.1,0.,0.)),shell(q+vec3(0.,.1,0.)),shell(q+vec3(0.,0.,.1)))-o)/.1;
        cn=normalize(mat3(inverse(M))*wn); gap=o/max(length(g),.02); low=${FLOOR}.-q.y/${K}; tn=normalMatrix*(bindMatrixInverse*M*vec4(normalize(g),0.)).xyz; }`;
// 흰색 운동복: 초록과 같은 재단에 천만 흰색으로. 주름과 가슴 그늘은 흰색 원본 그림에서 읽는다
// 팥죽색: 목선 띠와 어깨 트임을 몸통 기준 좌표에 뚫는다. 팔도 같은 식을 써서 몸통과 소매의 트임이 한 줄로 이어진다
const PLUM = `float holeIn(vec3 P){ float f=smoothstep(-25.,15.,P.z); vec2 h=vec2(P.x-mix(60.,63.5,f),P.y-234.); // 어깨에 고정된 둥근 덩어리. 1보다 작으면 안쪽
        vec2 e=vec2(h.x*.94-h.y*.342,h.x*.342+h.y*.94)/vec2(mix(27.,26.,f),mix(21.,19.6,f)); float m=dot(e,e), z=(P.z+8.)/56.; z*=z; return sqrt(sqrt(m*m+z*z)); }
      float openAt(vec3 v, vec3 nor){ vec3 P=vec3(abs(v.x)/${K},${FLOOR}.-v.y/${K},v.z/${K}); // 0보다 작으면 뚫린 곳. 천 겉면을 따라 잰 거리
        float neck=P.y>214.?oval(vec2(P.x,P.y-214.),vec2(34.,mix(9.,23.,smoothstep(-.45,.45,nor.z)))):P.x-34.;
        vec3 N=normalize(vec3(nor.x*(v.x<0.?-1.:1.),-nor.y,nor.z)); float o=holeIn(P); vec3 g=vec3(holeIn(P+vec3(.5,0.,0.)),holeIn(P+vec3(0.,.5,0.)),holeIn(P+vec3(0.,0.,.5)))-o; g*=2.;
        return min(neck,(o-1.)/max(length(g-N*dot(g,N)),max(length(g)*.3,1e-4))); }
      vec3 plum(float t){ return mix(vec3(.345,.256,.300),vec3(.512,.392,.451),smoothstep(.12,.98,t)); }`;
const YOGA = m => `
        float f2=smoothstep(-.45,.45,q.z), face=smoothstep(.35,.75,abs(q.z)); vec3 w=texture2D(map${m},vec2((q.z>0.?345.5+p.x/${K}:${BKX}-p.x/${K})/1536.,1.-y/1024.)).rgb; float gray=dot(w,vec3(.3,.59,.11));
        if(y<440.){ float o=openAt(p,n), on2=smoothstep(-.6,.6,o);
          vec3 under=mix(c,soft(t),smoothstep(30.,38.,ax))*(1.-.12*smoothstep(-4.,-.3,o));
          float fold=mix(1.,clamp(gray/mix(.40,.365,smoothstep(320.,350.,y)),.72,1.25),mix(face,smoothstep(.12,.5,abs(q.z)),smoothstep(330.,360.,y))*(1.-smoothstep(mix(34.,49.,smoothstep(330.,360.,y)),mix(68.,57.,smoothstep(330.,360.,y)),ax))*smoothstep(262.,300.,y)*smoothstep(.2,.26,gray)*(1.-smoothstep(406.,410.,y))*.7);
          vec3 cloth2=plum(t)*fold; cloth2*=1.-.16*(1.-smoothstep(.3,1.2,abs(o-5.))); cloth2*=1.+.07*(1.-smoothstep(4.,5.,o));
          float hem2=mix(410.5,415.,f2)-3.*min(ax*ax/2700.,1.); cloth2*=1.-.13*(1.-smoothstep(.3,1.2,abs(y-hem2+8.)));
          c=mix(mix(under,cloth2,on2),vec3(.075,.066,.072),smoothstep(-.5,.5,y-hem2)); }
        float past=smoothstep(-.5,.5,y-mix(410.5,415.,f2)+3.*min(ax*ax/2700.,1.));
        float band=mix(446.,451.,f2)-mix(4.,9.,f2)*min(ax*ax/5300.,1.3);
        vec3 coal=mix(vec3(.056,.049,.054),vec3(.122,.108,.116),smoothstep(.15,1.,t))*mix(1.,clamp(gray/.118,.65,1.5),face*step(gray,.3)*.75);
        float line=max(1.-smoothstep(.4,1.4,abs(y-band)),(1.-smoothstep(.3,1.2,ax))*step(band,y)*(1.-smoothstep(528.,540.,y))); line=max(line,1.-smoothstep(.5,1.8,abs(y-919.5)));
        line=max(line,.5*smoothstep(.75,.9,abs(q.x))*(1.-smoothstep(.3,1.2,abs(p.z/${K}+2.)))*step(band,y)*(1.-step(919.,y))*step(0.,p.x*q.x)); // 옆 봉제선
        coal*=1.-.55*line; coal*=1.-.18*step(921.,y)*smoothstep(.2,1.,sin(atan(p.x/${K}-sign(p.x)*33.,p.z/${K}+6.)*26.)); // 고무단 주름
        c=mix(c,coal,past);`;
const SLEEVE = `
        float u=(abs(p.x)/${K}-${SH[0].toFixed(1)})*${AX[0]}+(${FLOOR}.-p.y/${K}-${SH[1].toFixed(1)})*${AX[1]};
        if(bare<1.1){ float o=u<80.?openAt(cp,cn):99.; // 앞을 지나가는 아래팔에는 뚫지 않는다
          vec3 cl=plum(mix(t,max(t,.45),root*smoothstep(255.,290.,low)))*(1.-.15*root*(1.-smoothstep(0.,2.4,gap))*smoothstep(246.,290.,low));
          float bend=exp(-(u-124.)*(u-124.)/289.), end=smoothstep(196.,226.,u)*(1.-smoothstep(236.,240.,u)), ang=atan(n.z,dot(n.xy,vec2(sign(p.x)*.819,.573))+1e-5), wave=sin(u*.44+1.9*sin(ang)+.8*sin(ang*2.+1.))*(.55+.45*sin(ang*2.+u*.05));
          cl*=1.+.06*wave*(bend+end); cl*=1.-.2*(1.-smoothstep(.4,1.3,abs(u-240.))); cl*=1.-.16*(1.-smoothstep(.3,1.2,abs(o-5.)));
          cl=mix(cl,cl*1.16+.02,.8*(1.-smoothstep(.12,.42,e.z))*smoothstep(.8,1.,bare)); // 원본처럼 가장자리가 살짝 밝다
          c=mix(c*(1.-.12*smoothstep(-4.,-.3,o)),cl,smoothstep(-.6,.6,o)); }
        else if(bare<1.5) c*=1.-vec3(.22,.30,.32)*(1.-smoothstep(249.,257.,u)); // 소매 끝 그늘`;
const WHITE = m => `
        float face=smoothstep(.45,.8,abs(q.z)); vec3 w=texture2D(map${m},vec2((q.z>0.?${FX}+p.x/${K}:${BKX}-p.x/${K})/1536.,1.-y/1024.)).rgb;
        float gray=dot(w,vec3(.3,.59,.11)), tint=max(w.r,max(w.g,w.b))-min(w.r,min(w.g,w.b)), wide=1.-smoothstep(34.,66.,ax);
        float fold=mix(1.,mix(1.,clamp(gray/.835,.84,1.05),.62),face*wide*(1.-smoothstep(.07,.12,tint))*smoothstep(.5,.62,gray)*smoothstep(258.,290.,y)*(1.-smoothstep(345.,374.,y)));
        vec3 milk=mix(vec3(.735,.675,.71),vec3(.895,.845,.868),smoothstep(.2,.95,t))*fold;
        rim=max(rim0,y-brim); top=smoothstep(-.6,.6,rim)*(1.-smoothstep(379.6,380.8,y)); milk*=1.-.09*(1.-smoothstep(.4,1.2,abs(y-374.5)));
        milk*=1.-.05*(1.-smoothstep(.3,1.1,abs(rim-4.2)));
        if(y<340.) c=mix(c,soft(t),smoothstep(294.,308.,y)); else if(y<396.) c=mix(vec3(.945,.715,.588)*mix(.86,1.03,smoothstep(.35,.95,t))*(1.-.08*(1.-smoothstep(380.,384.,y))),c,smoothstep(383.,394.,y));
        c=mix(c,milk,top*(1.-step(396.,y)));
        float ink2=dot(c,vec3(.3,.59,.11)), green=smoothstep(.03,.08,c.g-c.r);
        vec3 blue=vec3(.176,.180,.268)*mix(.74,1.10,smoothstep(.2,1.,t))*mix(mix(.72,1.,smoothstep(.06,.125,ink2)),1.,max(green,smoothstep(860.,870.,y)));
        if(y>398.) c=mix(c,blue,max(max(green,1.-smoothstep(.27,.36,ink2)),smoothstep(412.,416.,y)));
        float band=mix(466.,474.,smoothstep(-.5,.5,q.z))-12.*min(ax*ax/5600.,1.5), mid=(1.-smoothstep(.3,1.1,ax))*smoothstep(band,band+1.,y)*(1.-smoothstep(528.,540.,y));
        if(y>398.) c*=1.-.24*max(max(1.-smoothstep(.4,1.2,abs(y-901.)),1.-smoothstep(.4,1.3,abs(y-band))),mid*.8); // 끝단, 허리밴드 절개선, 가운데 봉제선
        if(y>398.) c*=1.+.10*(1.-smoothstep(0.,2.4,abs(y-band-3.)));`;
function bodyMaterial(maps, arm, wear = 'sport') { // arm: 팔이면 [가슴, 오른쪽 빗장뼈, 왼쪽 빗장뼈] 번호
  const white = wear !== 'sport', yoga = wear === 'yoga', worn = white ? maps.length - 1 : -1; // 흰색·팥죽색: 마지막 그림이 그 옷의 원본
  const views = [[0, FX, 1, 0], [-90, ZX, 1, 0], [90, ZX, -1, 0], [180, BKX, 1, 0], ...(maps.length > (white ? 2 : 1) ? [[-45, 384, 1, 1], [45, 1152, 1, 1]] : [])];
  const f = v => Number(v).toFixed(4);
  return new T.ShaderMaterial({ side: T.DoubleSide, uniforms: Object.fromEntries(maps.map((m, i) => ['map' + i, { value: m }])),
    vertexShader: `attribute vec3 rest; attribute vec3 restNormal; attribute float plain; attribute float nail; varying vec3 p; varying vec3 n; varying vec3 vn; varying float bare; varying float nl; varying float gap; varying float low; varying vec3 tn; ${arm ? 'varying vec3 cp; varying vec3 cn;' : ''}
      #include <skinning_pars_vertex>${arm ? JOIN(arm) : ''}
      void main(){ p=rest; n=restNormal; bare=plain; nl=nail; vec3 transformed=position, objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vn=normalMatrix*objectNormal;
        #include <skinning_vertex>
        ${arm ? 'join((modelMatrix*vec4(transformed,1.)).xyz,mat3(modelMatrix)*objectNormal);' : ''}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`,
    fragmentShader: `${maps.map((m, i) => 'uniform sampler2D map' + i + ';').join('')} varying vec3 p; varying vec3 n; varying vec3 vn; varying float bare; varying float nl; varying float gap; varying float low; varying vec3 tn;
      ${SKIN}
      ${yoga ? PLUM : ''} ${arm ? 'varying vec3 cp; varying vec3 cn;' : ''}
      float ink(vec3 c){ return smoothstep(.05,.12,distance(c,vec3(.855,.820,.808))); } // 배경이 아닌 정도. 흰 줄의 경계색을 배경으로 착각하지 않게 양옆도 본다
      void add(sampler2D map, float deg, float x, float facing, inout vec4 sum){ float y=${FLOOR}.-p.y/${K}; vec3 q=normalize(vec3(n.x,n.y*.35,n.z));
       
        vec3 c=texture2D(map,vec2(x/1536.,1.-y/1024.)).rgb;
        float a=${arm ? 'smoothstep(.12,.2,c.r-c.b)' : 'max(ink(c),max(ink(texture2D(map,vec2((x-6.)/1536.,1.-y/1024.)).rgb),ink(texture2D(map,vec2((x+6.)/1536.,1.-y/1024.)).rgb)))'};
        float w=pow(max(facing${arm ? '+.25' : ''},0.),7.)*(a+1e-5);${arm ? '' : `
        if(abs(deg)==45.) w*=1.+40.*smoothstep(.72,.86,facing); // 옷 옆선은 45도 그림 하나로 정한다
        if(abs(deg)==90.) w*=smoothstep(285.,300.,y)*mix((1.-smoothstep(-.45,.05,q.z)),1.,smoothstep(384.,396.,y)); // 어깨 위는 앞뒤 그림, 상의 옆선은 45도 그림만 쓴다`}
        if(y>440.&&deg*p.x>0.) w=0.; // 다리 안쪽에는 바깥 옆선 그림을 칠하지 않는다
        if(y<235.) w*=smoothstep(.1,.3,distance(c,vec3(.855,.820,.808))); // 어깨끈 끝에 배경색이 묻지 않게 한다
        if(deg==0.&&facing>0.&&y<395.) w*=1.-smoothstep(.55,.75,abs(q.x)); // 앞·뒤 그림은 옆구리에 칠하지 않는다
        sum+=vec4(c*w,w); }
      void main(){ vec3 q=normalize(vec3(n.x,n.y*.35,n.z)); float y=${FLOOR}.-p.y/${K};
        vec3 base=${arm ? 'vec3(.955,.752,.632)' : 'y>942.?vec3(.93,.92,.93):y>907.?vec3(.91,.68,.55):y>402.?vec3(.145,.155,.235):y<235.&&abs(abs(p.x)-7.4)<1.8?vec3(.10,.66,.64):vec3(.945,.725,.605)'};
        vec4 sum=vec4(base,1.)*1e-4;
        ${views.filter(v => !arm || v[0] % 180 === 0).map(([deg, cx, flip, m]) => { const a = deg * Math.PI / 180, c = f(Math.cos(a)), s = f(Math.sin(a));
          return `add(map${m}, ${f(deg % 180)}, ${f(cx)}+${f(flip)}*(p.x*(${c})+p.z*(${s}))/${K}, dot(q,vec3(${f(-Math.sin(a))},0.,${c})), sum);`; }).join('\n        ')}
        vec3 c=sum.rgb/sum.a; vec3 e=normalize(vn);${arm ? ' float root=1.-smoothstep(.7,.97,bare); e=normalize(mix(normalize(tn),e,mix(1.,smoothstep(0.,4.,gap),root)));' : ''} float t=clamp(dot(e,vec3(-.3,.33,.895)),0.,1.); ${arm ? `// 팔은 피부색에 둥근 명암을 주고, 원본처럼 가장자리에 밝은 테두리 빛을 더한다
        vec3 lit=mix(vec3(.76,.51,.39),vec3(.905,.675,.548),smoothstep(.05,.6,t)); lit=mix(lit,vec3(.98,.785,.672),smoothstep(.6,1.,t)); lit=mix(lit,vec3(1.,.87,.77),.55*(1.-smoothstep(.12,.42,e.z)));
        if(bare>1.5) lit=mix(vec3(.835,.585,.46),vec3(.985,.80,.69),smoothstep(.1,.92,clamp(dot(e,vec3(-.22,.47,.855)),0.,1.))); // 발등은 위에서 오는 빛을 받는다
        vec3 own=mix(soft(t),lit,min(bare,1.)*2.-1.); own=mix(own,own*vec3(1.05,1.12,1.15),max(nl,0.)*.85); own*=mix(vec3(1.),vec3(.80,.66,.60),max(-nl,0.)); // 손톱과 손가락 사이 그늘
        own*=1.-vec3(.16,.24,.28)*root*(1.-smoothstep(0.,2.2,gap))*smoothstep(246.,290.,low); // 겨드랑이 쪽으로 갈수록 접힌 그늘
        c=own;${yoga ? SLEEVE : ''}` : `
        vec3 skin0=vec3(.965,.77,.668); float ax=abs(p.x)/${K}, cut=1., fo0=0., top=1., rim=9., rim0=99.; if(y<316.){ // 끈과 목선을 원본 자리에 다시 그린다
          float fi=${ramp(STRAP.fi)}; float fo=${ramp(STRAP.fo)}; fo0=p.z>0.?fo:0.; float bo=${ramp(STRAP.bo)};
          float fr=smoothstep(-.45,-.15,n.z), di=mix(y>219.?oval(vec2(ax,y-219.),vec2(32.,9.)):ax-32.,y>242.?oval(vec2(ax,y-242.),vec2(32.5,26.)):ax-fi,fr), dn=mix(bo+.8-ax,fo-ax,fr);
          float d=min(di,dn), on=smoothstep(-.6,.6,d), use=1.-mix(smoothstep(306.,314.,y),smoothstep(291.,293.,y),fr), was=smoothstep(.02,.10,c.g-c.r);
          vec3 cloth=mix(vec3(.15,.765,.765),c,smoothstep(.30,.42,c.g-c.r)*smoothstep(236.,262.,y)*mix(1.,smoothstep(12.,22.,di),fr)); cloth=mix(cloth,c,fr*smoothstep(290.,292.,y)*(1.-smoothstep(.06,.14,c.r-c.b))); cloth*=1.-.13*(1.-fr*smoothstep(274.,288.,y))*(1.-smoothstep(.3,1.1,abs(d-4.2)));
          vec3 bareSkin=mix(c,vec3(.965,.77,.668),max(max(max(was,smoothstep(-9.,-5.,dn)*(1.-smoothstep(0.,2.,dn))),smoothstep(44.,56.,ax)),(1.-fr)*(1.-smoothstep(228.,236.,y))));
          c=mix(c,mix(bareSkin*(1.-.10*smoothstep(-3.5,-.3,d)),${white ? 'skin0' : 'cloth'},on),use); ${white ? '' : 'cut=1.-on*use; '}rim0=y<316.?d:99.; }
        float brim=288.+26.*(1.-smoothstep(-.65,.15,q.z));
        float side=smoothstep(.6,.78,abs(q.x))*step(262.,y)*(1.-smoothstep(330.,345.,y))*(1.-smoothstep(3.9,4.7,p.z))*mix(smoothstep(-1.,1.,y<292.?ax-fo0:1.),1.,smoothstep(288.2,290.5,brim)); // 진동 둘레 아래: 피부, 청록 테두리, 남색 옆판을 한 선으로 정리한다
        vec3 skin=vec3(.965,.77,.668);
        vec3 panel=mix(vec3(.10,.62,.60),vec3(.155,.165,.25),smoothstep(brim+4.,brim+6.,y));
        c=mix(c,mix(skin,${white ? 'skin' : 'panel'},smoothstep(brim-1.,brim+1.,y)),side); cut=mix(cut,1.,side);
        float sk=smoothstep(.06,.14,c.r-c.b)*smoothstep(.3,.45,c.r); // 겨드랑이에 그려진 진한 그늘은 팔을 들면 얼룩이 되므로 옅게 한다
        c=mix(c,vec3(.965,.77,.668),sk*smoothstep(236.,262.,y)*(1.-smoothstep(318.,330.,y))*smoothstep(.2,.6,abs(q.x)));
        // 원본 색에 맞춘다: 피부는 살구빛으로, 청록은 선명하게, 남색은 얼룩 없이 한 가지 색으로
        float lum=dot(c,vec3(.3,.59,.11)), flesh=smoothstep(.06,.14,c.r-c.b)*smoothstep(.35,.5,c.r);
        c=mix(c,c*vec3(.985,.935,.88)*mix(.86,1.03,smoothstep(.35,.95,t)),flesh*smoothstep(222.,275.,y));
        c=mix(c,soft(t),flesh*cut*mix(smoothstep(16.,50.,ax)*mix(.75,1.,smoothstep(50.,64.,ax)),smoothstep(44.,58.,ax),smoothstep(-.3,.1,n.z))*(1.-smoothstep(296.,316.,y))); // 어깨 쪽 피부는 팔과 같은 빛을 쓴다
        float teal=smoothstep(.18,.34,c.g-c.r);
        c=mix(c,vec3(max(c.r-.15,0.)*.6,c.g*.96,c.b*.92)*mix(.89,1.03,smoothstep(.35,.98,t)),teal);
        float navy=(1.-smoothstep(.27,.36,lum))*smoothstep(-.01,.03,c.b-c.r)*(1.-teal)*step(262.,y);
        c=mix(c,vec3(.116,.134,.224)*mix(mix(.45,.86,smoothstep(462.,478.,y)),1.,smoothstep(.085,.168,lum))*mix(.74,1.12,smoothstep(.25,1.,t)),navy); // 봉제선은 남기고 가랑이와 다리 안쪽의 검은 얼룩은 옅게
        float ankle=step(888.,y)*(1.-smoothstep(922.,946.,y)), shoe=smoothstep(.62,.72,min(c.r,min(c.g,c.b))); // 바지 끝단을 한 높이로 자른다
        vec3 hem=mix(vec3(.116,.134,.224)*mix(.74,1.12,smoothstep(.25,1.,t)),vec3(.91,.68,.55)*mix(.86,1.05,smoothstep(.3,.95,t)),smoothstep(907.,908.5,y));
        c=mix(c,hem,ankle*(1.-shoe)*(1.-teal*(1.-step(907.,y)))*mix(1.,max(max(teal,smoothstep(.05,.12,c.r-c.b)),1.-smoothstep(.45,.62,lum)),smoothstep(912.,918.,y)));${yoga ? YOGA(worn) : white ? WHITE(worn) : ''}`}
        gl_FragColor=vec4(c,1.); }` });
}

// 앱의 animateTrainer가 쓰는 이름과 구조 그대로 뼈대를 만든다
function buildBody(maps, bodyMaps, wear = 'sport') {
  const root = new T.Group(), all = [];
  const make = (parent, name, world) => { const b = new T.Bone(); b.name = name; parent.add(b); root.updateMatrixWorld(true); b.position.copy(parent.worldToLocal(world.clone())); all.push(b); return b; };
  const hips = make(root, 'Hips', at(0, 500, -4)), waist = make(hips, 'Spine', at(0, 410, 18)), chest = make(waist, 'Chest', at(0, 335, 14));
  const neckBone = make(chest, 'Neck', at(0, 214, -7)), head = make(neckBone, 'Head', at(0, 188, -7));
  const arms = [-1, 1].map(s => {
    const along = u => at(s * (SH[0] + AX[0] * u), SH[1] + AX[1] * u, -3), side = s > 0 ? 'Left' : 'Right';
    const collar = make(chest, 'Clavicle' + side, at(s * 26, 252, -3)), shoulder = make(collar, 'UpperArm' + side, along(0));
    shoulder.rotation.z = s * Math.atan2(AX[0], AX[1]);
    const cap = make(shoulder, 'Cap' + side, along(0));
    const elbow = make(shoulder, 'Forearm' + side, along(ELBOW)), hinge = make(shoulder, 'ElbowBend' + side, along(ELBOW));
    const hand = make(elbow, 'Hand' + side, along(WRIST)); hand.rotation.y = s * Math.PI / 2;
    const spot = (x, y, z) => { root.updateMatrixWorld(true); return hand.localToWorld(new T.Vector3(x, y, z)); };
    const fingers = FINGERS.map(([x, len, rad], j) => {
      const finger = make(hand, 'Finger' + j + side, spot(s * x, KNUCKLE, 0)), tip = make(finger, 'Tip' + j + side, spot(s * x, KNUCKLE - len * PIP, 0));
      return { finger, tip, len, rad };
    });
    const thumb = make(hand, 'Thumb' + side, spot(s * THUMB[0][0], THUMB[0][1], THUMB[0][2])), thumbTip = make(thumb, 'ThumbTip' + side, spot(s * THUMB[2][0], THUMB[2][1], THUMB[2][2]));
    return { s, collar, shoulder, cap, elbow, hinge, hand, fingers, thumb, thumbTip };
  });
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(all);
  function skin(g, mat, weigh) { // weigh → [[뼈, 비율], …]
    if (!g.attributes.rest) { g.setAttribute('rest', g.attributes.position.clone()); g.setAttribute('restNormal', g.attributes.normal.clone()); }
    const p = g.attributes.position, si = [], sw = [];
    for (let i = 0; i < p.count; i++) {
      const w = weigh(p.getX(i) / K, FLOOR - p.getY(i) / K, p.getZ(i) / K, i).filter(e => e[1] > 0).slice(0, 4), t = w.reduce((a, e) => a + e[1], 0);
      for (let k = 0; k < 4; k++) { si.push(w[k] ? all.indexOf(w[k][0]) : 0); sw.push(w[k] ? w[k][1] / t : 0); }
    }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    const m = new T.SkinnedMesh(g, mat); m.frustumCulled = false; root.add(m); m.bind(skeleton, new T.Matrix4()); return m;
  }
  const barefoot = wear !== 'sport', yoga = wear === 'yoga', cloth = bodyMaterial(bodyMaps, false, wear), flesh = bodyMaterial(bodyMaps, [chest, arms[0].collar, arms[1].collar].map(b => all.indexOf(b)), wear);
  skin(torsoGeometry(), cloth, (x, y) => {
    const h = step(y, 392, 455), c = 1 - step(y, 318, 400), n = 1 - step(y, 206, 224), k = step(Math.abs(x), 34, 80) * (1 - step(y, 262, 330)) * .8;
    return [[hips, h], [waist, Math.max(0, 1 - h - c)], [chest, c * (1 - n) * (1 - k)], [neckBone, n], [arms[x < 0 ? 0 : 1].collar, c * (1 - n) * k]].sort((a, b) => b[1] - a[1]);
  });
  for (const s of [-1, 1]) {
    skin(yoga ? pantsGeometry(s) : legGeometry(s, barefoot), cloth, () => [[hips, 1]]);
    if (!barefoot) continue;
    const { pos, nor, nail, idx } = footGeometry(yoga ? 13.8 : 18.4), g = new T.BufferGeometry(), flip = a => a.map((v, i) => i % 3 ? v : v * s);
    g.setAttribute('position', new T.Float32BufferAttribute(flip(pos), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(flip(nor), 3)); g.setIndex(s > 0 ? idx : [...idx].reverse());
    g.setAttribute('nail', new T.Float32BufferAttribute(nail, 1)); g.setAttribute('plain', new T.Float32BufferAttribute(new Float32Array(nail.length).fill(2), 1)); // 2: 발
    skin(g, flesh, () => [[hips, 1]]).name = 'foot';
  }
  for (const arm of arms) { const { s, shoulder, cap, elbow, hinge, hand } = arm; const tube = yoga ? sleeveGeometry : armGeometry, g = tube(s); g.setAttribute('rest', tube(s, .62).attributes.position); g.setAttribute('restNormal', g.attributes.normal.clone()); skin(g, flesh, (x, y) => {
    const u = (s * x - SH[0]) * AX[0] + (y - SH[1]) * AX[1], mid = (a, b) => step(u, a, b);
    const e1 = mid(ELBOW - 26, ELBOW), e2 = mid(ELBOW, ELBOW + 26), w = mid(WRIST - 22, WRIST + 8);
    const c = 1 - step(u, -10, 84);
    return [[cap, c], [shoulder, (1 - e1) * (1 - c)], [hinge, e1 * (1 - e2)], [elbow, e2 * (1 - w)], [hand, w]];
  }).name = 'arm';
    // plain: 1이면 그림 대신 피부색을 칠한다. 어깨 끝(0)은 몸통 피부와 이어지게 가장자리 그늘을 뺀다
    const spot3 = g.attributes.position, bare = [];
    for (let i = 0; i < spot3.count; i++) bare.push(.5 + .5 * step((s * spot3.getX(i) / K - SH[0]) * AX[0] + (FLOOR - spot3.getY(i) / K - SH[1]) * AX[1], -10, 70));
    g.setAttribute('plain', new T.Float32BufferAttribute(bare, 1));
    const { pos, nor, nail, idx } = handGeometry(), palm = new T.BufferGeometry(), flip = a => a.map((v, i) => i % 3 ? v : v * s);
    palm.setAttribute('position', new T.Float32BufferAttribute(flip(pos), 3)); palm.setAttribute('normal', new T.Float32BufferAttribute(flip(nor), 3)); palm.setIndex(s > 0 ? idx : idx.map((e, i) => idx[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i])); // 좌우를 뒤집으면 면의 앞뒤도 뒤집는다
    palm.setAttribute('nail', new T.Float32BufferAttribute(nail, 1)); palm.setAttribute('plain', new T.Float32BufferAttribute(new Float32Array(nail.length).fill(yoga ? 1.2 : 1), 1));
    root.updateMatrixWorld(true); palm.applyMatrix4(hand.matrixWorld);
    skin(palm, flesh, (a, b, c, i) => handWeights([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], arm)).name = 'arm';
  }
  // 머리: 목은 목뼈와 가슴에 나눠 묶고, 나머지는 머리뼈에 단단히 붙인다
  const h = buildHead(maps), scale = .322 * K, place = new T.Matrix4().compose(at(0, 22 + (512 - 110) * .322, 3), new T.Quaternion(), new T.Vector3(scale, scale, scale));
  const [skull, ...rest] = [...h.children];
  const src = skull.geometry.attributes.rest.array; skull.geometry.applyMatrix4(place); skull.geometry.attributes.slide?.applyMatrix4(new T.Matrix4().makeScale(scale, scale, scale)); // 옮기는 양도 머리와 같은 배율로 줄인다
  skin(skull.geometry, skull.material, (x, y, z, i) => {
    const hy = 512 - src[i * 3 + 1], hz = src[i * 3 + 2], jaw = hy < 662 ? step(hz, 56, 66) : 0;
    const n = step(hy, 585, 668) * (1 - jaw), c = step(hy, 684, 738);
    return [[head, 1 - n], [neckBone, n * (1 - c)], [chest, n * c]];
  });
  const cap = new T.Group(); cap.applyMatrix4(new T.Matrix4().copy(head.matrixWorld).invert().multiply(place)); rest.forEach(m => cap.add(m)); head.add(cap);
  return { root, hips, waist, chest, neckBone, head, arms, eyes: EYES, male: false };
}
// 손만 돌면 아래팔이 꼬인다. 사람 팔처럼 손이 돌아간 만큼 어깨부터 팔 전체를 함께 돌린다. animateTrainer 다음에 부른다.
const CAP = [2.4, 1.6, .2, .3]; // 어깨 끝을 [안쪽 cm, 위 cm, 길이 줄이는 비율, 굵기 줄이는 비율]
function rollArms(model) {
  const CP = model.cap || CAP, roll = new T.Quaternion(), back = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  for (const { s, collar, shoulder, cap, swing, elbow, hinge, hand, longer = 1 } of model.arms) {
    for (const b of [elbow, hinge, hand]) b.position.copy(b.userData.base ||= b.position.clone()).multiplyScalar(longer);
    if (model.spread) { // 남자: 팔을 들면 어깨 관절이 바깥과 위로 움직여 어깨가 좁아지지 않는다
      const base = shoulder.userData.base ||= shoulder.position.clone(), up = T.MathUtils.smoothstep(new T.Vector3(0, -1, 0).applyQuaternion(shoulder.quaternion).y, -.2, .75);
      shoulder.position.set(base.x + s * model.spread[0] * up, base.y + model.spread[1] * up, base.z);
    }
    if (swing) { // 남자: 어깨 살이 팔 방향의 절반쯤을 따라간다. 비틀림은 빼고 방향만 쓴다
      const out = new T.Vector3(s * .7, -.7, .1).normalize(), rest = new T.Vector3(s * .112, -.994, 0), now = new T.Vector3(0, -1, 0).applyQuaternion(shoulder.quaternion);
      const go = new T.Quaternion().setFromUnitVectors(out, now).multiply(new T.Quaternion().setFromUnitVectors(rest, out)), turn = 2 * Math.acos(Math.min(1, Math.abs(go.w))), [part, most, rise] = model.follow;
      swing.quaternion.identity().slerp(go, part * most * Math.tanh(turn / most) / Math.max(turn, .001)); // 많이 들수록 덜 따라가 겨드랑이가 불룩해지지 않는다
      swing.position.copy(shoulder.position); swing.position.y += rise * T.MathUtils.smoothstep(now.y, -.8, .1);
    }
    roll.setFromAxisAngle(up, 2 * Math.atan2(hand.quaternion.y, hand.quaternion.w) - s * Math.PI / 2); back.copy(roll).invert();
    shoulder.quaternion.multiply(roll);
    // 팔을 들수록 어깨 끝을 몸 쪽으로 당기고 조금 줄여, 공처럼 튀어나오지 않게 한다
    const lift = T.MathUtils.smoothstep(up.clone().applyQuaternion(shoulder.quaternion).applyQuaternion(collar.quaternion).y * -1, -.55, .95);
    cap.position.set(-s * CP[0] * lift, CP[1] * lift, 0).applyQuaternion(back.copy(collar.quaternion).multiply(shoulder.quaternion).invert());
    cap.scale.set(1 - CP[3] * lift, 1 - CP[2] * lift, 1 - CP[3] * lift);
    back.copy(roll).invert();
    elbow.quaternion.premultiply(back).multiply(roll);
    hinge.quaternion.identity().slerp(elbow.quaternion, .5);
    hand.quaternion.premultiply(back);
  }
}

// ===== 앱 연결 =====
const PICS = ['female-head', 'female-head-45', 'female-head-90', 'female-sport-body', 'female-sport-45', 'female-white-orig', 'female-yoga-orig'];
function build(scene, wear = 'sport') {
  const names = PICS.filter(n => !n.includes('orig') || n.includes(wear));
  let done, fail;
  const ready = new Promise((ok, no) => { done = ok; fail = no; });
  setTimeout(() => fail(new Error('그림 읽기가 5초를 넘음')), 5000); // 다 읽은 뒤에는 아무 일도 하지 않는다
  const loader = new T.TextureLoader();
  let left = names.length;
  const maps = names.map(n => {
    const t = loader.load(HOME + n + '.png', () => { if (!--left) done(); }, undefined, () => fail(new Error('그림을 읽지 못함: ' + n)));
    t.anisotropy = 8; return t;
  });
  const model = buildBody(maps.slice(0, 3), maps.slice(3), wear);
  model.root.visible = false; // 그림을 다 읽은 뒤에 보여 준다
  model.ready = ready.then(() => { model.root.visible = true; });
  model.motion = { pose, animate(...a) { animateTrainer(...a); rollArms(model); } };
  scene.add(model.root);
  return model;
}
return { build };
})();
