// 남자 캐릭터(초록·팥죽색·흰색 운동복). trainer.js 다음에 불러온다. 직접 고치지 말고 명세서 폴더의 trial/을 고친 뒤 tools/build-app.py man으로 다시 만든다.
const Man = (() => {
const HOME = new URL('man/', document.currentScript.src).href;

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

// ===== man-head.js =====
// 시험 제작: 남자 머리. head.js 다음에 불러온다(curve, bump, H를 함께 쓴다).
// 길이 단위는 두 눈 사이를 128로 본 것이다. x는 화면 오른쪽, y는 아래로 커지는 높이(눈 446), z는 얼굴 앞쪽. 값은 male-face-002(정면)와 male-side-002(옆·뒤)에서 읽었다.
const ManHead = (() => {
  const C = [0, 350, -25], sm = T.MathUtils.smoothstep; // C: 머리카락 가닥을 뻗는 중심
  // 단면: w 반너비, f·b 앞뒤 자리(z)
  const parts = [
    { from: 165, to: 628, n: 2.15, // 머리카락 바탕과 뒤통수. 아래는 목 속으로 서서히 들어간다
      w: curve([[165, 4], [176, 40], [190, 76], [208, 108], [230, 136], [260, 158], [300, 178], [350, 184], [385, 176], [405, 163], [425, 149], [445, 142], [470, 139], [500, 135], [520, 131], [540, 124], [570, 113], [600, 102], [628, 88]]),
      f: curve([[165, 20], [175, 74], [190, 118], [208, 146], [230, 166], [260, 178], [290, 180], [308, 175], [322, 150], [425, 140], [450, 60], [480, 54], [520, 56], [628, 60]]),
      b: curve([[165, -40], [175, -85], [190, -120], [208, -148], [230, -172], [260, -192], [300, -212], [350, -226], [400, -228], [440, -222], [470, -212], [500, -197], [520, -185], [540, -176], [570, -164], [600, -154], [628, -140]]) },
    { from: 300, to: 662, n: 2.05, // 얼굴
      w: curve([[300, 110], [343, 122], [390, 130], [446, 131], [480, 129], [510, 126], [540, 121], [570, 113], [590, 104], [605, 93], [620, 79], [638, 60], [648, 47], [655, 34], [659, 21], [662, 6]]),
      f: curve([[300, 158], [343, 174], [390, 183], [420, 183], [446, 171], [480, 174], [510, 179], [543, 186], [560, 185], [590, 181], [606, 175], [628, 178], [645, 171], [655, 157], [662, 140]]),
      b: curve([[300, -90], [560, -90], [600, -60], [620, -10], [640, 50], [655, 95], [662, 128]]) },
    { from: 540, to: 745, n: 2.1, // 목
      w: curve([[540, 102], [600, 106], [680, 109], [700, 115], [720, 128], [745, 156]]),
      f: curve([[540, 84], [640, 90], [660, 88], [700, 82], [745, 60]]),
      b: curve([[540, -165], [600, -156], [630, -150], [655, -151], [680, -158], [700, -164], [720, -174], [745, -190]]) }
  ];
  // 머리카락의 겉 부피: 바탕보다 크다. 귀 위에서는 머리카락이 귀보다 바깥에 떠서 귀 윗부분을 덮는다
  const full = { from: 165, to: 500, n: 2.15,
    w: curve([[165, 8], [176, 50], [190, 88], [208, 118], [230, 143], [260, 165], [300, 185], [350, 197], [400, 196], [430, 187], [455, 168], [480, 147], [500, 136]]),
    f: curve([[165, 24], [175, 80], [190, 124], [208, 152], [230, 174], [260, 190], [300, 200], [340, 200], [400, 180], [430, 160], [500, 120]]),
    b: curve([[165, -48], [175, -95], [190, -130], [208, -157], [230, -180], [260, -200], [300, -219], [350, -230], [400, -231], [440, -223], [480, -205], [500, -194]]) };
  const nose = curve([[424, 0], [446, 8], [460, 13], [480, 24], [500, 38], [512, 42], [520, 42], [530, 34], [540, 14], [547, 4], [556, 0]]);
  const detail = (x, y) => { const a = Math.abs(x);
    return nose(y) * bump(x, 0, 11 + 8 * sm(y, 488, 520)) + 9 * bump(a, 20, 8) * bump(y, 527, 10) // 코와 콧방울
      + 12 * bump(x, 0, 30) * bump(y, 566, 8) + 7 * bump(x, 0, 28) * bump(y, 586, 8) + 2 * bump(x, 0, 40) * bump(y, 577, 4) // 입술
      - 19 * Math.min(1, a / 54) ** 2 * bump(y, 574, 30) // 입꼬리는 뒤로 물러난다
      - 7 * bump(a, 58, 30) * bump(y, 447, 18) + 3 * bump(a, 60, 40) * bump(y, 412, 12) + 4 * bump(a, 84, 26) * bump(y, 492, 24); }; // 눈구멍, 눈썹 뼈, 광대
  // 같은 높이를 수백 번 되묻기 때문에 그 높이의 치수를 기억해 두고, 어느 한쪽이 이미 밖이면 거듭제곱을 건너뛴다. 답은 같고 시작이 빨라진다
  const inside = (p, x, y, z) => { if (y < p.from || y > p.to) return false; if (p.y !== y) { const f = p.f(y), b = p.b(y); p.y = y; p.at = [p.w(y), (f + b) / 2, (f - b) / 2]; }
    const [w, mid, half] = p.at, u = Math.abs(x / w), v = Math.abs((z - mid) / half); return u < 1 && v < 1 && u ** p.n + v ** p.n < 1; };
  const reach = (hit, max) => { let r = 0; for (let q = max; q > 0; q -= 5) if (hit(q)) { let lo = q, hi = q + 5; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; hit(m) ? lo = m : hi = m; } r = lo; break; } return r; };
  const axis = -30, N = 216;
  function skull() {
    const rows = [], pos = [], idx = [], hairy = [], neck = [], shade = [];
    for (let y = 165; y < 200; y += 2) rows.push(y); for (let y = 200; y <= 745; y += y > 595 && y < 668 ? 1 : 3) rows.push(y);
    rows.forEach((y, i) => { for (let j = 0; j < N; j++) {
      const a = j / N * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), each = parts.map(p => reach(r => inside(p, r * s, y, axis + r * c), 290));
      const r = each.reduce((m, e) => m && e ? Math.max(m, e) + Math.max(7 - Math.abs(m - e), 0) ** 2 / 28 : Math.max(m, e), 0), x = r * s; let z = axis + r * c;
      const h = sm(each[0] - Math.max(each[1], each[2]), -3, 3) * (1 - sm(y, 425, 450)), n = sm(each[2] - Math.max(each[0], each[1]), -4, 6);
      if (c > 0) z += detail(x, y) * Math.min(1, c * 1.6) * (1 - h);
      pos.push(x, H / 2 - y + 12 * bump(y, 657, 18) * (1 - sm(z, 78, 136)) * sm(z, 0, 45), z); hairy.push(h); neck.push(n); shade.push(1);
      if (i) { const q = i * N + j, u = i * N + (j + 1) % N; idx.push(q - N, q, u - N, u - N, q, u); }
    } });
    const g = geometry(pos, idx, { hairy, neck, shade, across: neck.map(() => 0) }, true), rn = g.attributes.restNormal, v = new T.Vector3();
    for (let i = 0; i < hairy.length; i++) { const y = H / 2 - pos[i * 3 + 1], k = sm(y, 612, 636) * (1 - neck[i]) * (1 - hairy[i]); if (k) { v.fromBufferAttribute(rn, i).lerp(new T.Vector3(pos[i * 3] / 130, 0, (pos[i * 3 + 2] - 10) / 165).normalize(), k).normalize(); rn.setXYZ(i, v.x, v.y, v.z); } } // 턱 밑은 옆 방향만 보고 그림을 고른다. 줄마다 그림이 바뀌면 줄무늬가 생긴다
    return g;
  }
  // 원본 정면의 머리 윤곽 [높이, 왼쪽, 오른쪽], [좌우, 꼭대기 높이]. 입체 머리를 처음부터 이 안에 넣어 두면 어느 각도에서도 모양을 바꿀 필요가 없다
  const SIDE = [[152, 20, 40], [164, 34, 48], [176, 58, 66], [188, 78, 92], [200, 104, 120], [212, 128, 137], [224, 141, 150], [236, 147, 158], [248, 156, 166], [260, 167, 174], [272, 175, 183], [284, 180, 192], [296, 186, 198], [308, 192, 200], [332, 197, 207], [344, 202, 210], [368, 200, 209], [404, 195, 206], [416, 191, 197], [428, 183, 192], [440, 175, 186]];
  const CROWN = [[-180, 293], [-165, 260], [-150, 240], [-135, 219], [-120, 208], [-105, 201], [-90, 196], [-75, 193], [-60, 190], [-45, 181], [-30, 172], [-15, 165], [0, 162], [15, 162], [30, 165], [45, 170], [60, 178], [75, 186], [90, 191], [105, 196], [120, 201], [135, 211], [150, 225], [165, 246], [180, 269]];
  const sideL = curve(SIDE.map(e => [e[0], e[1]])), sideR = curve(SIDE.map(e => [e[0], e[2]])), crown = curve(CROWN);
  let shape = null;
  const soft = (v, max, k) => v < k * max ? v : max * (k + (1 - k) * Math.tanh((v / max - k) / (1 - k)));
  function geometry(pos, idx, extra, tame) {
    if (tame) { // 가닥 전체를 재서 원본 윤곽보다 큰 만큼 비율로 줄인다. 둥근 모양은 그대로 남고, 그래도 튀어나온 가는 끝만 눌러 넣는다
      const near = (list, v, lo, step) => { const q = Math.max(0, Math.min(list.length - 1.001, (v - lo) / step)), k = Math.floor(q); return list[k] + (list[k + 1] - list[k]) * (q - k); };
      const fit = (n, lo, step, key, size, goal) => { const bins = Array.from({ length: n }, () => []); for (let i = 0; i < pos.length; i += 3) { const k = Math.round((key(i) - lo) / step), v = size(i); if (v > 0 && k >= 0 && k < n) bins[k].push(v); }
        const raw = bins.map((b, k) => b.length < 8 ? 1 : Math.min(1, goal(lo + k * step) / b.sort((x, y) => x - y)[Math.floor(b.length * .97)])); return raw.map((_, k) => { let t = 0, w = 0; for (let d = -3; d <= 3; d++) { const e = raw[Math.max(0, Math.min(n - 1, k + d))], g = 4 - Math.abs(d); t += e * g; w += g; } return t / w; }); };
      const Y = i => H / 2 - pos[i + 1], row = y => Math.min(440, Math.max(152, y));
      if (!shape) { const L = fit(26, 140, 12, Y, i => -pos[i], y => sideL(row(y))), R = fit(26, 140, 12, Y, i => pos[i], y => sideR(row(y))); const X = i => pos[i] * near(pos[i] < 0 ? L : R, Y(i), 140, 12);
        shape = { L, R, up: fit(25, -180, 15, X, i => 440 - Y(i), x => 440 - crown(x)) }; }
      for (let i = 0; i < pos.length; i += 3) { const h = extra.hairy[i / 3]; if (!h) continue; const x = pos[i], y = Y(i), left = x < 0; let tx = x * near(left ? shape.L : shape.R, y, 140, 12); tx = Math.sign(x) * soft(Math.abs(tx), (left ? sideL : sideR)(row(y)), .95);
        const c = Math.max(-180, Math.min(180, tx)), up = 440 - y, ty = up > 0 ? soft(up * near(shape.up, c, -180, 15), 440 - crown(c), .96) : up; pos[i] += (tx - x) * h; pos[i + 1] += (ty - up) * h;
        // 옆에서 본 정수리의 둥근 선(male-side-002): 가운데가 가장 높고 앞뒤로 낮아지는 타원 안으로 모은다. 높이만 누르면 정수리가 납작해진다
        const z = pos[i + 2] + 5, tall = Math.max(0, ty * h + up * (1 - h) - 100), far = Math.hypot(z / 226, tall / (340 - crown(0))), k = far > .8 ? 1 + (soft(far, extra.fine && extra.fine[i / 3] ? 1.1 : 1.02, .8) / far - 1) * h * (1 - sm(y, 340, 400)) : 1; pos[i + 2] = z * k - 5; pos[i + 1] += tall * (k - 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    for (const k in extra) g.setAttribute(k, new T.Float32BufferAttribute(extra[k], 1));
    g.computeVertexNormals(); g.setAttribute('rest', g.attributes.position.clone()); g.setAttribute('restNormal', g.attributes.normal.clone()); return g;
  }
  // ── 머리카락 가닥 ──
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, jit = v => (rnd() - .5) * 2 * v;
  const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), -Math.sin(e), Math.cos(a) * Math.cos(e)]; };
  const hull = d => reach(r => inside(full, d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r) || inside(parts[0], d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r) || inside(parts[1], d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r), 300);
  const reachY = (x, z) => { for (let y = 165; y < 420; y += 2) if (inside(parts[0], x, y, z)) return y; return 420; };
  // 가닥 하나: 지나는 점, 바깥 방향, 폭과 두께. 끝으로 갈수록 가늘다
  function lock(out, pts, wide, thick, tone, S = 18, R = 10) {
    const path = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], H / 2 - p[1], p[2]))), base = out.pos.length / 3, mid = new T.Vector3(C[0], H / 2 - C[1], C[2]);
    const lean = path.getTangentAt(.2).cross(path.getPointAt(.2).sub(mid)).normalize(); // 가닥의 옆 방향. 끝이 바깥으로 꺾여도 뒤틀리지 않게 하나로 고정한다
    for (let i = 0; i <= S; i++) {
      const t = i / S, c = path.getPointAt(t), tan = path.getTangentAt(t), side = lean.clone().addScaledVector(tan, -lean.dot(tan)).normalize(), o = new T.Vector3().crossVectors(side, tan);
      const k = Math.min(1, .1 + t * 3.4) * Math.pow(1 - t, .62) + .015;
      for (let j = 0; j < R; j++) { const a = j / R * 2 * Math.PI, u = Math.cos(a), v = Math.sin(a), p = c.clone().addScaledVector(side, u * wide * k).addScaledVector(o, (v > 0 ? v : v * .5) * thick * Math.sqrt(k));
        out.pos.push(p.x, p.y, p.z); out.hairy.push(1); out.neck.push(0); out.shade.push(tone * (.74 + .3 * sm(t, 0, .4)) * (.8 + .22 * Math.max(0, v))); out.across.push(u); out.fine.push(wide < 4 ? 1 : 0); { const d = p.clone().sub(mid).normalize(); out.away.push(d.x, d.y, d.z); } // 바탕과 같은 방향의 그림을 써서 가닥 사이가 조각나지 않게 한다 
        if (i) { const q = base + i * R + j, w = base + i * R + (j + 1) % R; out.idx.push(q - R, q, w - R, w - R, q, w); } }
    }
  }
  function locks() {
    const out = { pos: [], idx: [], hairy: [], neck: [], shade: [], across: [], fine: [], away: [] }; // fine: 가는 잔머리. 둥근 윤곽 밖으로 조금 나온다
    // 둥근 면을 따라 흐르는 가닥: 뿌리 방향 → 끝 방향. 끝은 살짝 바깥으로 뜬다
    const flow = (a0, e0, a1, e1, wide, thick, lift, flick, wave = 5, S, R) => { const pts = [], ph = rnd() * 6; for (let i = 0; i <= 7; i++) { const t = i / 7, d = dir(a0 + (a1 - a0) * (t * .6 + t * t * .4) + wave * Math.sin(ph + t * 5.5) * t, e0 + (e1 - e0) * t + 7 * t ** 5), r = hull(d) - 5 + lift * Math.sin(Math.PI * Math.min(1, t * 1.15)) + flick * t ** 4; pts.push([d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r]); } lock(out, pts, wide, thick, .92 + jit(.12), S, R); };
    const drift = a => { const q = Math.abs(a); return Math.sign(a) * (q < 125 ? 30 * sm(q, 35, 80) + 6 : -8); }; // 옆은 뒤로, 뒤는 가운데로 모인다
    const layer = (n, from, e0, e1, wide, thick, lift, flick, wave, S, R) => { for (let i = 0; i < n; i++) { const a = -180 + (i + .5) * 360 / n + jit(5), q = Math.abs(a); if (q < from) continue; flow(a, e0 + jit(6), a + drift(a) + jit(8), e1(q) + jit(6), wide * (1 + jit(.3)), thick, lift * (1 + jit(.5)), (flick.call ? flick(q) : flick * (1 + jit(.8))), wave, S, R); } };
    layer(34, 58, 12, q => q < 118 ? -31 : -34 - 8 * sm(q, 118, 170), 20, 11, 6, q => q < 115 ? 4 : -9, 5); // 옆은 귀 윗부분을 덮는다
    layer(30, 55, 36, q => -9 - 6 * sm(q, 100, 170), 23, 14, 13, 15, 7);
    layer(26, 60, 58, q => 14 - 4 * sm(q, 100, 170), 25, 15, 16, 16, 8);
    layer(16, 90, 78, () => 40, 27, 14, 15, 12, 8);
    // 귀 윗부분을 덮는 가닥
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = 56 - i * 13 + jit(4), e = 443 + jit(7) - 6 * (i % 2); lock(out, [[186, 318, z], [197, 362, z - 8], [195, 402, z - 22], [184, 428, z - 34], [173, e, z - 48]].map(([x, y, zz]) => [s * x, y, zz]), 15 + jit(3), 8, .96 + jit(.08)); }
    // 잔머리: 가늘게 떠서 물결치다 끝이 바깥으로 휜다. 어느 쪽에서 보아도 윤곽이 매끈한 헬멧이 되지 않게 한다
    layer(46, 40, 30, q => (q < 115 ? -20 : -12) + jit(14), 2.6, 2.2, 22, 22, 11, 14, 5);
    layer(40, 40, 60, () => 8 + jit(20), 2.5, 2.1, 26, 20, 12, 14, 5);
    layer(26, 0, 84, () => 40 + jit(14), 2.4, 2, 25, 16, 14, 14, 5);
    // 가르마에서 위로 솟았다가 양옆으로 넘어가는 가닥 [가르마 앞뒤 자리, 끝 방향…]
    const top = (x, z) => reachY(x, z);
    for (const [z, az, el] of [[128, 52, 14], [104, 66, 12], [78, 80, 14], [50, 95, 18], [20, 112, 20], [-12, 130, 24]]) for (const s of [-1, 1]) for (const k of [0, 1]) {
      const x0 = -52 + s * 5, end = dir(s * (az + k * 9 + jit(4)), el + k * 16 + jit(4)), re = hull(end) + 12 + jit(5), ex = end[0] * re, ey = C[1] + end[1] * re, ez = C[2] + end[2] * re, pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6, x = x0 + (ex - x0) * t ** .92, zz = z - k * 14 + (ez - z + k * 14) * t, y = top(x, zz); pts.push([x, (i === 6 ? ey : Math.min(y, ey)) - (20 + jit(7)) * Math.sin(Math.PI * Math.min(1, t * 1.05 + .02)) ** .8 * (s > 0 ? 1 : .75), zz]); }
      lock(out, pts, 25 + jit(4), 12, .97 + jit(.1)); }
    // 원본처럼 바깥으로 휘어 나온 머리끝 [방향, 끝 높이]
    const out2 = (a, y) => { const d = [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)], R = v => reach(r => inside(full, d[0] * r, v, axis + d[1] * r), 290), far = 7 + rnd() * 15;
      lock(out, [[-105, -2], [-70, 9], [-36, 13], [-8, 15], [12, 19 + far * .3], [26 - rnd() * 8, 25 + far]].map(([dy, o]) => { const q = R(Math.max(y + dy, 215)) + o; return [d[0] * q, y + dy, axis + d[1] * q]; }), 9 + rnd() * 7, 5, .98 + jit(.1)); };
    for (const s of [-1, 1]) for (const [a, y] of [[72, 402], [80, 352], [86, 328], [92, 384], [100, 330], [108, 330], [116, 396], [124, 345], [132, 332], [142, 385], [152, 335], [160, 328], [168, 392], [176, 345]]) out2(s * (a + jit(4)), y + jit(12));
    // 앞머리: 기준 그림에서 읽은 자리 [폭, 지나는 점…]. 앞뒤 자리는 옆 그림의 앞머리 윤곽을 따른다
    const prof = curve([[180, 122], [200, 146], [220, 172], [240, 189], [260, 200], [300, 214], [340, 219], [380, 212], [430, 197]]);
    const zAt = (x, y, t, puff = 1) => { const far = prof(y) * (1 - Math.min(.97, Math.abs(x) / 196) ** 2.1) ** (1 / 2.1), near = reach(z => inside(parts[0], x, y, z) || inside(parts[1], x, y, z), 260); return near + (Math.max(far, near + 8) - near) * sm(t, 0, .35) * (1 - .72 * sm(t, .62, 1)) * puff; }; // 이마 위에서 부풀었다가 끝은 이마로 되돌아온다
    const bangs = [ // [폭, 지나는 점(정면 그림에서 읽음)…]
      [23, [-98, 212], [-152, 260], [-180, 345], [-174, 430]], [24, [-92, 210], [-134, 258], [-158, 345], [-158, 418]], [23, [-84, 212], [-116, 260], [-138, 342], [-126, 440]],
      [22, [-78, 216], [-102, 266], [-118, 342], [-108, 420]], [19, [-70, 222], [-90, 274], [-98, 345], [-78, 437]], [12, [-62, 230], [-76, 286], [-78, 345], [-50, 418]],
      [12, [-52, 236], [-8, 260], [20, 335], [-20, 428]], [20, [-52, 228], [10, 256], [36, 340], [6, 414]], [22, [-50, 220], [28, 254], [58, 340], [24, 437]],
      [23, [-46, 210], [48, 248], [80, 342], [72, 420]], [24, [-40, 202], [68, 240], [102, 336], [94, 442]], [24, [-32, 194], [86, 234], [126, 338], [126, 424]], [24, [-20, 188], [106, 230], [148, 334], [140, 442]], [23, [2, 184], [124, 233], [168, 330], [168, 424]]];
    const fringe = (p, dx, dy, dz, wide, thick, tone, S, R, puff) => lock(out, p.map(([x, y], i) => [x + dx * Math.min(1, i), y + dy * (i === 3), zAt(x, y, i / 3, puff) + dz * Math.min(1, i)]), wide, thick, tone + jit(.05), S, R);
    for (const [wide, ...p] of bangs) { const side = Math.sign(p[0][0] + 58 || p[3][0]); for (const puff of [.2, .6]) fringe(p, 9 * side * (1 - puff * .5), -4, -4, wide * 1.15, 8, .9, 18, 8, puff); fringe(p, 0, 0, 0, wide, 9, 1); fringe(p, jit(9), 6 + jit(9), 5, 3.4, 2.6, 1, 14, 5); fringe(p, jit(12), jit(12), 3, 3, 2.4, 1, 14, 5); } // 뒤에 받치는 겹, 앞 겹, 가는 가닥 둘
    const { pos, idx, away, ...rest } = out, g = geometry(pos, idx, rest, true);
    g.setAttribute('restNormal', new T.Float32BufferAttribute(away, 3)); return g; // 그림은 가닥이 붙은 자리의 바깥 방향에서 비춘다. 그래야 바탕 머릿결과 이어진다
  }
  // ── 귀: 옆 그림의 귀 윤곽 [높이, 앞 z, 뒤 z, 정면에서 본 바깥 x] 그대로. 앞 가장자리는 볼에 붙고 뒤로 갈수록 벌어진다 ──
  const EAR = [[421.5, -42, -50, 144], [423, -36, -56, 146], [426, -28, -64, 149], [433, -20, -71, 154], [441, -15, -75, 159], [450, -12, -78, 163], [460, -10, -79, 166], [471, -9, -79, 167], [483, -8, -77, 166], [494, -6, -73, 163], [506, -5, -65, 158], [517, -4, -56, 152], [526, -4, -48, 146], [532, -6, -41, 141], [536, -9, -34, 136], [539, -15, -26, 130]];
  function ear(s) {
    const col = k => curve(EAR.map(e => [e[0], e[k]])), F = col(1), Bk = col(2), X = col(3), pos = [], idx = [], U = 20, V = 44, n = U + 9;
    const wall = (y, z) => reach(x => parts.some(p => inside(p, x, y, z)), 230);
    for (let i = 0; i <= V; i++) { const y = 421.5 + 117.5 * i / V, zf = F(y), zb = Bk(y), rim = X(y), x0 = Math.min(wall(y, zf) - 1, rim - 2), zr = zb + (zf - zb) * .45, x1 = Math.min(wall(y, zr) - 4, rim - 3);
      for (let j = 0; j < n; j++) { let x, z;
        if (j <= U) { const u = j / U; z = zf + (zb - zf) * u; x = x0 + (rim - x0) * (u * .75 + .25 * u * u) + 3 * bump(u, .86, .12) - 4 * bump(u, .5, .2) * bump(y, 480, 34); if (j) x = Math.max(x, wall(y, z) + 3 * Math.min(1, u * 6)); } // 머리 표면이 귀를 뚫고 나오지 않게 한다
        else { const u = (j - U) / 8; x = rim + (x1 - rim) * sm(u, 0, 1); z = zb - 3 * Math.sin(Math.PI * Math.min(1, u * 2.4)) + (zr - zb) * u * u; } // 귀 뒷면
        pos.push(s * x, H / 2 - y, z);
        if (i && j) { const q = i * n + j; s > 0 ? idx.push(q - n - 1, q - 1, q - n, q - n, q - 1, q) : idx.push(q - n - 1, q - n, q - 1, q - n, q, q - 1); } } }
    const zero = new Array(pos.length / 3).fill(0); return geometry(pos, idx, { hairy: zero, neck: zero, shade: zero.map(() => 1), across: zero.map((_, i) => Math.max(0, i % n - U) / 8) }); // across: 귀 뒷면으로 갈수록 1
  }
  // ── 색: 기준 그림을 여러 방향에서 비춘다. [그림, 각도, 가운데 x, 눈높이 y, 배율, 그림 너비, 좌우] ──
  const RAW = [[0, 0, 508, 512, 1.5, 1024, 1], [1, -90, 426.5, 436, 1.313, 1536, 1], [1, 90, 426.5, 436, 1.313, 1536, -1], [1, 180, 1176, 434, 1.36, 1536, 1]];
  const FIXED = [RAW[0], [2, -45, 384, 440, 1.35, 1536, 1], [2, 45, 1152, 440, 1.35, 1536, 1], [3, -90, 384, 440, 1.35, 1536, 1], [3, 90, 1152, 440, 1.35, 1536, 1], RAW[3]];
  const f = v => Number(v).toFixed(5);
  const FRONT = (x, y) => `texture2D(map0,vec2((508.+1.5*(${x}))/1024.,1.-(512.+1.5*((${y})-446.))/1024.)).rgb`;
  function material(maps, kind = 0) { // 0 머리와 얼굴, 1 가닥, 2 귀, 3 정면 머리 윤곽
    const fixed = maps.length > 3, still = kind < 2; // still: 머리와 얼굴은 보는 각도와 상관없이 늘 같은 그림을 쓴다
    const sum = (fixed ? FIXED : RAW).map(([m, deg, cx, cy, k, wide, flip]) => { const a = deg * Math.PI / 180, c = f(Math.cos(a)), s = f(Math.sin(a)); return `add(map${m}, vec2((${f(cx)}+${f(k * flip)}*(p.x*(${c})+p.z*(${s})))/${f(wide)}, ${f(cy)}), ${f(k)}, vec3(${f(-Math.sin(a))},0.,${c}), ${f(deg)}, ${f((cx + k * flip * -5 * Math.sin(a)) / wide)}, sum);`; }).join('\n');
    return new T.ShaderMaterial({ transparent: kind === 0 || kind === 3, depthWrite: kind !== 3, side: T.DoubleSide, uniforms: Object.fromEntries([['shut', SHUT], ...maps.map((m, i) => ['map' + i, { value: m }])]),
      vertexShader: `attribute vec3 rest; attribute vec3 restNormal; attribute float hairy; attribute float neck; attribute float shade; attribute float across; varying vec3 p; varying vec3 n; varying vec3 vn; varying vec3 see; varying float hr; varying float nk; varying float sh; varying float ac;
        #include <skinning_pars_vertex>
        void main(){ p=rest; n=restNormal; hr=hairy; nk=neck; sh=shade; ac=across;
          #include <skinbase_vertex>
          vec3 objectNormal=normal;
          #include <skinnormal_vertex>
          vec3 transformed=position;
          #include <skinning_vertex>
          vn=(modelViewMatrix*vec4(objectNormal,0.)).xyz; mat4 turn=modelViewMatrix;
          #ifdef USE_SKINNING
          turn=modelViewMatrix*skinMatrix; // 앱에서는 뼈대가 머리를 돌린다
          #endif
          see=normalize(vec3(turn[0].z,turn[1].z,turn[2].z)); // 머리에서 본 카메라 방향
          gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`,
      fragmentShader: `uniform float shut; ${maps.map((m, i) => 'uniform sampler2D map' + i + ';').join('')} varying vec3 p; varying vec3 n; varying vec3 vn; varying vec3 see; varying float hr; varying float nk; varying float sh; varying float ac;
        const vec3 BG=vec3(.843,.800,.788); vec3 q, round; float ears, fx, face, line, jaw, earAt, brow; float up;
        float grain(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); } // 점마다 다른 문턱. 한 번에 사라지지 않고 서서히 바뀌게 한다
        float dark(vec2 at, float lod){ return clamp(distance(textureLod(map0,at,lod).rgb,BG)/.9,0.,1.); }
        float near(float x, float y){ vec2 at=vec2((508.+1.5*x)/1024.,1.-(512.+1.5*(y-446.))/1024.); return .97*mix(dark(at,7.),dark(at,5.),.5); } // 원본 머리에 가까울수록 1. 흐린 그림으로 잰다
        vec3 calm(vec3 c, vec3 wide, float k){ return c*mix(vec3(1.),clamp(vec3(.188,.156,.150)/max(wide,.01),.4,1.5),k); } // 그림마다 다른 넓은 밝기와 색을 같게 맞춘다. 머릿결은 남고 띠는 사라진다
        float strand(vec3 c){ return smoothstep(.10,.22,distance(c,BG))*(1.-smoothstep(.15,.24,c.r-c.b)); } // 머리카락이면 1, 배경이나 살이면 0
        void add(sampler2D map, vec2 at, float k, vec3 to, float deg, float mid, inout vec4 sum){
          float y=${H / 2}.-p.y, facing=dot(${kind === 1 ? 'round' : 'q'},to), look=dot(see,to);
          if(deg==0.) { if(nk>.02) y=max(y,mix(y,684.,nk*step(560.,y))); else if(hr<.5) y=min(y,jaw); }
          else if(hr<.5&&nk<.5&&p.z>40.) y=min(y,mix(648.,y,nk*2.)); // 목에는 턱이, 턱 끝에는 그림의 턱 윤곽선이 비치지 않게
          if(${fixed ? 'deg==180.' : 'deg!=0.'}&&hr>.5) { float up=1.-smoothstep(200.,400.,y); y+=34.*(1.-smoothstep(150.,270.,y)); at.x=mid+(at.x-mid)*(1.-.1*up); } // 입체가 그림보다 조금 큰 정수리와 옆 둘레에는 바로 안쪽 머릿결을 쓴다
          ${kind === 2 && fixed ? 'if(abs(deg)==45.) { float mid45=deg<0.?384.:1152., l=(at.x*1536.-mid45)/1.35; if(abs(l)>138.) at.x=(mid45+1.35*sign(l)*(138.+(abs(l)-138.)*.76))/1536.; } // 그림 속 귀가 입체보다 조금 좁아 테두리만 안쪽으로 당긴다\n' : ''}
                    if(abs(deg)==90.&&up>0.) { y=mix(y,205.+.7*abs(p.x+52.),up); facing=max(facing,up*step(0.,deg*(p.x+52.))); } else if(up>0.) facing*=1.-up; // 정수리는 가르마에서 양옆으로 흘러내리는 옆 머릿결
          vec2 uv=vec2(at.x,1.-(at.y+k*(y-446.))/1024.); vec3 c=texture2D(map,uv).rgb; float a=smoothstep(.07,.16,distance(c,BG));
          ${kind === 1 ? 'a=strand(c);' : kind === 2 ? 'a*=mix(1.,smoothstep(.42,.6,c.r),smoothstep(.35,.6,earAt)*smoothstep(446.,456.,y)*(1.-smoothstep(-50.,-35.,p.z))); c=mix(vec3(.84,.57,.43),c,smoothstep(0.,.1,a));' : 'a=mix(a,strand(c),hr*(1.-line));'}
          if(hr>.5) c=calm(c,textureLod(map,uv,5.).rgb,.95);
          float w=${kind === 2 ? 'pow(max(look,0.),14.)' : `pow(max(facing,0.),mix(10.,9.,hr))`}*(a+1e-4);
          ${fixed ? '' : 'if(abs(deg)==90.) w*=1.-.97*face; else if(deg==0.) w*=1.+3.*face;'}
          ${kind === 2 && fixed ? 'if(deg==0.) w*=step(p.x*see.x,0.); else if(deg==180.) w=0.; // 가까운 귀의 정면 그림은 정면에서만 따로 덮는다. 섞으면 귀가 둘로 보인다' : ''}
          sum+=vec4(c*w,w); }
        void main(){ q=normalize(n); round=normalize(mix(q,normalize(vec3(p.x,(p.y-350.)*.5,p.z+25.)),.85)); fx=p.x; vec3 q0=${kind === 1 ? 'round' : 'q'}; float y=${H / 2}.-p.y, ax=abs(p.x), front=smoothstep(.9885,.9975,see.z), turned=degrees(acos(clamp(see.z,-1.,1.))), trim=clamp((21.-turned)/15.,0.,1.), nearly=${still ? 'smoothstep(.5,.8,q0.z)' : 'smoothstep(.95,.99,see.z)'}; // 정면 그림을 그대로 쓰는 정도: 9~4도, 18~8도 사이에 서서히 바뀐다. trim: 21~6도 사이에 머리 윤곽이 원본 윤곽으로 줄어든다
          line=smoothstep(300.,310.,y)*(1.-smoothstep(338.,350.,y))*step(90.,p.z)*(1.-smoothstep(105.,115.,ax)); // 이마선 둘레
          ears=step(112.,ax)*step(ax,182.)*step(405.,y); // 정면 그림에 귀가 있는 자리
          face=(1.-hr)*(1.-nk)*smoothstep(40.,90.,p.z); jaw=654.-.0062*min(ax,130.)*min(ax,130.); // 그림 속 턱선의 높이
          { float dy=(y-478.)/62., dz=(p.z+45.-.25*(y-478.))/39.; earAt=dy*dy+dz*dz; } // 귀 가운데 0, 귀 테두리 약 1
          brow=(1.-hr)*(1.-nk)*step(0.,p.z)*(1.-smoothstep(401.,412.,y)); up=hr*smoothstep(.35,.75,q0.y)*(1.-smoothstep(50.,130.,p.z)); if(hr>.5) nearly=smoothstep(.5,.8,q0.z)*(1.-up); float bare=max(nearly,1.-smoothstep(124.,134.,ax));
          float side=0.;${still ? ' front=0.;' : ''}
          ${kind === 3 ? `vec3 c=${FRONT('p.x', 'y')}; float out1=clamp((11.-turned)/7.,.02,1.); vec3 e=${FRONT('sign(p.x)*(112.+(ax-112.)/out1)', 'y')}; float hair=strand(c)*(1.-smoothstep(16.,19.,turned))*(1.-smoothstep(470.,500.,y)), lobe=(1.-strand(e))*step(turned,11.)*smoothstep(108.,114.,ax)*step(405.,y)*(1.-smoothstep(543.,547.,y)), a=min(1.,smoothstep(.14,.32,distance(c,BG))*hair+smoothstep(.07,.12,distance(e,BG))*lobe); if(a<.02) discard; gl_FragColor=vec4(mix(e,c,step(.02,smoothstep(.14,.32,distance(c,BG))*hair)),a); // 먼 귀는 볼 뒤에서 서서히 밀려 나온다
` : `
          ${kind === 1 ? `if(shut>.3&&p.z>40.&&ax>35.&&ax<92.&&y>432.) discard; // 감은 눈꺼풀 위에 머리카락 끝 조각이 점처럼 남지 않게
          if(p.z>40.&&ax<mix(125.,165.,smoothstep(385.,405.,y))&&y>300.&&strand(${FRONT('p.x', 'y')})<.5) discard; // 정면에서는 원본에 머리카락이 있는 자리만 남긴다` : kind === 2 ? `if(distance(${FRONT('p.x', 'y')},BG)<.12&&front>grain()*.98+.01) discard;` : ''}
          vec3 base=mix(vec3(.88,.63,.49),mix(vec3(.15,.125,.125),vec3(.37,.31,.30),pow(.5+.5*sin(ac*13.+sh*40.+sin(p.y*.02)),3.)*.5),hr);
          vec4 sum=vec4(base,1.)*mix(1e-4,.004,step(.97,hr));
          ${sum}
          vec3 c=sum.rgb/sum.a;
                    ${kind === 2 ? 'c=mix(c,mix(vec3(.93,.66,.51),vec3(.74,.48,.36),smoothstep(-80.,-25.,p.z)),max(smoothstep(0.,.2,ac),smoothstep(.45,.72,-see.z)));' : ''} // 귀 뒷면. 뒤에서 볼 때는 귓속 그림이 비치지 않게 전체를 덮는다
          ${kind ? '' : `// 이마에 그려진 앞머리를 지운다. 앞머리는 가닥으로 따로 있다
          c=mix(c,${FRONT('p.x', 'y')},(1.-hr)*smoothstep(60.,90.,p.z)*smoothstep(401.,412.,y)*(1.-smoothstep(428.,440.,y))*(1.-smoothstep(100.,116.,ax))*(1.-side)); // 눈썹은 정면 그림만
          c=mix(c,${FRONT('clamp(p.x,-44.,-6.)', 'clamp(y,345.,374.)')}*mix(1.,.86,smoothstep(60.,125.,ax)),brow*(1.-bare)*(1.-side)); // 정면에서는 원본의 앞머리를 그대로 둔다
          c=mix(c,${FRONT('p.x', 'y')},brow*bare);
          c=mix(c,${FRONT('clamp(p.x,-50.,-4.)', 'y')},line*(1.-bare)*(1.-side));
          c=mix(c,vec3(.72,.47,.345),.5*nk*smoothstep(-40.,40.,p.z)*smoothstep(590.,630.,y)*(1.-smoothstep(650.,720.,y))); // 턱이 목에 드리우는 그늘
          { c=mix(c,mix(${fixed ? 'texture2D(map3,vec2((384.-1.35*(p.z-40.))/1536.,1.-(440.+1.35*(y-446.))/1024.)).rgb' : 'vec3(.12,.095,.095)'},vec3(.74,.48,.36),smoothstep(490.,508.,y+p.z+70.)),step(95.,ax)*(1.-smoothstep(.85,1.1,earAt))*(1.-smoothstep(-30.,-14.,p.z))*(1.-front)); } // 귀 바로 밑 머리 표면: 그림 속 귀가 한 번 더 찍히지 않게 그늘로 둔다
          c=mix(c,vec3(.66,.41,.29),.7*(1.-hr)*(1.-nk)*step(60.,p.z)*smoothstep(646.,660.,y)); // 턱 끝 아래 가장자리
${fixed ? '' : `c=mix(c,vec3(.78,.52,.39),(1.-hr)*(1.-nk)*smoothstep(.25,.7,-q.y)*smoothstep(605.,635.,y)*(1.-smoothstep(105.,135.,p.z)));`}`}
          c*=mix(1.,sh*mix(.86,1.04,smoothstep(.05,.9,abs(normalize(vn).z))),hr*${kind === 1 ? (fixed ? '.45*(1.-nearly)' : '(1.-nearly)') : '.4*(1.-nearly)'});
          { vec3 o=${FRONT('fx', 'y')}; float solid=mix(smoothstep(.10,.20,distance(o,BG)),smoothstep(.62,.82,distance(o,BG)),step(.5,hr)*(1.-smoothstep(.6,.9,q0.z))); if(hr>.5) o=calm(o,textureLod(map0,vec2((508.+1.5*p.x)/1024.,1.-(512.+1.5*(y-446.))/1024.),5.).rgb,mix(.95,.3,smoothstep(.6,.95,q0.z))); c=mix(c,o,max(front,${kind === 2 ? '0.' : `nearly*smoothstep(${kind === 1 ? '.2,.6' : '.3,.6'},q.z)*(1.-nk)*(1.-smoothstep(-8.,0.,y-jaw))`})*solid${kind === 1 ? '*mix(1.,strand(o),ears)' : '*smoothstep(-110.,-70.,p.z)'}*(1.-${kind === 2 ? '0.' : 'smoothstep(522.,532.,y)*smoothstep(102.,108.,ax)'})*(1.-step(88.,ax)*smoothstep(-16.,-6.,y-jaw)*(1.-smoothstep(594.,606.,y)))); } // 정면에서는 원본 그림 그대로
          ${kind ? '' : `if(hr<.5&&nk<.5) ${LID({ mid: 62, half: 28, inner: [457, 456], outer: [450, 450], top: 15, sag: '3.', skin: ['.735,.475,.34', '.82,.555,.415', '.77,.475,.34'], line: ['.10,.065,.055', '1.3', '3.5'] })}`}
          ${kind ? '' : 'c*=mix(vec3(1.),vec3(.925,.89,.865),nk*(1.-hr)*smoothstep(590.,705.,y));'} // 목은 아래로 갈수록 몸의 피부색으로 이어진다
          ${kind < 2 ? `if(hr>.5) ${GLOSS.replace('GLOW', '.25')}` : ''}
          gl_FragColor=vec4(c,${kind ? '1.' : '1.-smoothstep(716.,740.,y)'});`} }` });
  }
  function buildHead(maps) { // maps: 정면, 옆·뒤, (다시 칠한 45도, 옆)
    const group = new T.Group(); seed = 7;
    shape = null; const strands = locks(); // 가닥을 먼저 만들어야 바탕도 같은 비율로 줄어든다
    group.add(new T.Mesh(skull(), material(maps)));
    for (const s of [-1, 1]) { const m = new T.Mesh(ear(s), material(maps, 2)); m.name = 'ear'; group.add(m); }
    const hair = new T.Mesh(strands, material(maps, 1)); hair.name = 'locks'; group.add(hair);
    const sheet = new T.PlaneGeometry(470, 480).translate(0, H / 2 - 395, -10), rim = geometry([...sheet.attributes.position.array], [...sheet.index.array], { hairy: [1, 1, 1, 1], neck: [0, 0, 0, 0], shade: [1, 1, 1, 1], across: [0, 0, 0, 0] });
    const halo = new T.Mesh(rim, material(maps, 3)); halo.name = 'halo'; halo.renderOrder = 1; group.add(halo); // 정면에서만 보이는 원본의 가는 머리끝
    return group;
  }
  return { buildHead };
})();

// ===== man-body.js =====
// 시험 제작: 남자 몸. 그림(male-sport-orig-001, male-sport-body-001)의 픽셀로 모양을 만들고 cm로 줄여 앱의 뼈대 동작에 연결한다.
// body.js 다음에 불러온다(loft, range, step, se, ramp, 손 만드는 식을 함께 쓴다).
const ManBody = (() => {
  const K = .1853, FX = 318.5, ZX = 768, BKX = 1220.3, FLOOR = 1001; // 키 182.5cm
  const at = (x, py, z = 0) => new T.Vector3(x * K, (FLOOR - py) * K, z * K);
  const cols = (rows, n) => Array.from({ length: n }, (_, i) => curve(rows.map(r => [r[0], r[i + 1]])));
  // 몸통과 바지 [높이, 반폭, 옆 앞쪽 x, 옆 뒤쪽 x]
  const TORSO = [[156, 26, 742, 793], [164, 32, 740, 801], [169, 43, 741, 808], [176, 62, 742, 816], [182, 75, 741, 822], [186, 87, 740, 825], [190, 98, 736, 828], [196, 107, 731, 831], [212, 110, 722, 834], [224, 111, 713, 837], [238, 108, 705, 839], [252, 101, 699, 839.5], [268, 91, 695, 839], [284, 84, 693.5, 838], [300, 82, 692.5, 836], [320, 81, 691.5, 832.5], [340, 78, 690, 829], [360, 76, 689, 825.5], [380, 77, 688, 822.5], [400, 81, 686, 821], [420, 85.5, 686, 824], [446, 89, 684.5, 825], [460, 94, 684.5, 829.5], [480, 97.5, 684.5, 831], [500, 102, 686, 830], [520, 105, 686, 827.5], [540, 107.5, 686, 824], [560, 110, 686, 823], [574, 112, 686.5, 823]];
  let wear = 'sport'; // 지금 만드는 옷. build에서 정한다
  const torso = cols(TORSO, 3), edge = y => torso.map((f, i) => f(y) + (wear === 'yoga' ? [1.2, -1.2, 1.2][i] * step(y, 225, 320) - (i ? 0 : 5 * bump(y, 189.5, 5)) : wear === 'white' ? [1, -1, 1][i] * (1.2 * step(y, 295, 345) + 1.6 * bump(y, 414, 8)) : 0) - (i || wear === 'yoga' ? 0 : 12 * bump(y, 192, 8))); // 흰 민소매는 밑단이 살짝 부풀어 접힌다. 팥죽색 티는 몸보다 살짝 넉넉하다
  // 원본 치수 그대로면 다리가 짧아 보여서 티셔츠 끝단과 가랑이를 올리고 바지 끝을 내린다(몸 비율은 그대로). 원본 높이 → 입체 높이
  const LIFT = 28, teeY = y => y > 340 ? 340 + (y - 340) * (140 - LIFT) / 140 : y;
  const pantsY = y => y < 480 ? y - LIFT : y < 720 ? y - LIFT * (720 - y) / 240 : 720 + (y - 720) * 208 / 198;
  const TEE = [...range(156, 480, 3), 481.4, [482, .4], [482, 1.4], [479, 2.4], [470, 3]]; // 티셔츠: 끝단에서 안으로 접힌다
  const TANK = [...range(156, 231, 3), ...range(234, 325.5, 1.5), ...range(327, 420, 3), 423, [426, 1], [428.5, 2.6], [429.4, 4.6], [428, 6.4], [421, 7.4]];
  const torsoGeometry = () => loft(wear === 'yoga' ? TEE : wear === 'white' ? TANK : range(156, 582, 3), wear === 'white' ? 192 : 96, // 흰 옷은 진동 둘레가 매끈하도록 촘촘하게
    (row, a) => {
    let [y, inset] = Array.isArray(row) ? row : [row, 0]; const low = wear === 'yoga' ? edge(teeY(y)) : null, [w, f, b] = edge(y).map((v, i) => (low ? v * .4 + low[i] * .6 : v) - [1, -1, 1][i] * inset), d = (b - f) / 2, zc = ZX - (f + b) / 2, s = Math.sin(a), c = Math.cos(a), e = 2.3 + .25 * step(y, 190, 240);
    const r = 1 / ((Math.abs(s) / w) ** e + (Math.abs(c) / d) ** e) ** (1 / e) * (1 - .05 * step(y, 556, 580)), x = r * s; let z = zc + r * c;
    if (c > 0) z += c * (2.6 * bump(Math.abs(x), 40, 26) * bump(y, 262, 34) - 2.2 * bump(x, 0, 13) * bump(y, 262, 40)); // 가슴 근육과 가운데 골
    else z -= c * (2.2 * bump(x, 0, 12) * bump(y, 300, 90) - 1.8 * bump(Math.abs(x), 42, 24) * bump(y, 240, 36)); // 등골과 날개뼈
    if (wear === 'yoga') y = teeY(y - (3 * s * s + 1.5 * c) * step(y, 430, 480)); // 끝단은 옆이 조금 높고 뒤가 조금 낮다
    if (wear === 'white') y += (2.5 * Math.max(-c, 0) - 6 * Math.max(c, 0) * bump(x, 0, 34)) * step(y, 404, 427); // 앞 가운데가 조금 들린다
    return at(x, y, z).toArray();
  });
  // 바지통, 다리, 신발 [높이, 안쪽, 바깥쪽, 옆 앞쪽 x, 옆 뒤쪽 x]
  const SHORTS = [[544, 0, 107.9, 686, 823.8], [560, 0, 110, 686, 823], [574, 0, 112, 686.5, 823], [588, 0, 113, 687, 823], [598, 0, 113.6, 687, 823], [605, 3.2, 114.1, 687, 823], [620, 6.4, 115, 687, 823], [635, 8.6, 116, 687.5, 822.5]];
  // 팥죽색의 검은 바지: male-yoga-orig-001에서 쟀다. 888부터 발목 고무단
  const PANTS = [[464, 0, 93, 686, 828], [480, 0, 95, 685, 828.5], [492, 0, 99.5, 684, 828.5], [504, 0, 103, 683.5, 828], [528, 0, 106.5, 683, 825], [552, 0, 108.5, 683.5, 820.5], [564, 0, 110, 684.5, 819], [578, 0, 110.7, 685.5, 818], [588, 1.2, 111, 686.2, 817], [600, 3.4, 111, 687.2, 816], [624, 6.8, 110.5, 689.5, 814], [648, 10.5, 109.3, 692.5, 812], [672, 14.8, 107.5, 697.5, 812.5], [696, 19.6, 105.5, 703, 811], [720, 24, 105.8, 707, 818], [744, 27, 108.3, 712, 821], [768, 30, 109.6, 715.5, 821.5], [792, 31.8, 111, 720, 821], [816, 33.7, 111.3, 724, 818.5], [840, 37.5, 107, 728.5, 814], [864, 44, 106, 730, 808], [876, 48, 101.5, 733, 807], [884, 53, 97.5, 738, 803], [888, 55.6, 95, 743.5, 798.5], [892, 55.4, 95.6, 743, 799], [904, 56, 95.2, 744, 798.5], [918, 57, 93.8, 745, 798]];
  // 흰 옷의 남색 반바지: male-white-orig-001에서 쟀다
  const TRUNKS = [[414, 0, 76, 695, 814], [428, 0, 81, 692.5, 817], [440, 0, 85.6, 690.8, 825], [455, 0, 92, 689, 830.5], [470, 0, 96.5, 688, 832], [485, 0, 100.5, 687.5, 832], [500, 0, 103.5, 687.2, 830], [520, 0, 106, 687, 828], [540, 0, 108.2, 687, 825.5], [556, 0, 111, 687, 824], [566, .6, 112.8, 687, 823.5], [580, 2.2, 114.7, 687, 823], [600, 5.4, 117, 687, 823], [620, 7.6, 119, 687.5, 823], [637, 8.8, 120.3, 687.5, 822.5]];
  const LEG = [[596, 13, 99, 706, 811], [620, 17, 97, 709, 808], [640, 21, 94, 713, 805], [660, 26, 90.5, 719, 800], [680, 29.5, 90, 723, 797], [700, 35, 91.5, 726.5, 799], [720, 41, 97, 733.5, 805], [740, 41.5, 103, 739, 812], [760, 39.5, 107, 740, 817], [780, 39, 107, 741, 818], [800, 44, 104.5, 744, 815], [820, 50, 101.5, 747, 809], [840, 53.5, 98.5, 749, 805], [860, 56.5, 96, 751, 802], [880, 59, 93.5, 753, 799], [900, 60.5, 92.3, 754, 798], [912, 60.5, 92.6, 754, 798], [945, 61, 92, 755, 797]];
  const SHOE = [[904, 53, 98, 742, 800], [916, 52, 99.5, 738, 801], [930, 51, 100.5, 728, 802], [945, 49, 103, 712, 805], [960, 48, 109, 693, 811], [972, 47, 116, 672, 814], [982, 46, 122, 658, 816], [990, 45.8, 124, 656, 817], [996, 46.5, 123.5, 658, 816], [1000, 50, 120, 664, 812], [1001, 72, 98, 720, 760]];
  const tubeAt = (rows, n, open = 0) => { const c = cols(rows, 4); return (s, row, a, out = 0) => {
    let [y, inset] = Array.isArray(row) ? row : [row, 0], [i, o, f, b] = c.map((g, k) => g(y) + [1, -1, 1, -1][k] * (inset - out));
    let x = (i + o) / 2 + (o - i) / 2 * s * se(Math.sin(a), n); const d = (b - f) / 2, top = y; let z = d * se(Math.cos(a), n);
    if (rows === SHORTS) { if (s * Math.sin(a) < -.99) x = i; // 위쪽은 몸통과 똑같은 곡면이고, 내려가면서 두 바지통으로 갈라진다. 끝단은 바깥으로 갈수록 조금 올라간다
      z = T.MathUtils.lerp(Math.sign(Math.cos(a)) * d * Math.max(0, 1 - Math.min(1, x / o) ** 2.55) ** (1 / 2.55), z, step(y, 566, 630));
      y -= 5 * (1 + s * se(Math.sin(a), n)) * step(y, 590, 634);
    }
    if (rows === TRUNKS) { if (s * Math.sin(a) < -.99) x = i - .9 * (1 - step(y, 556, 574)); // 가운데는 양쪽이 살짝 겹쳐 틈이 없다
      z = T.MathUtils.lerp(Math.sign(Math.cos(a)) * d * Math.max(0, 1 - Math.min(1, Math.abs(x) / o) ** 2.55) ** (1 / 2.55), z, step(y, 540, 622)); y -= 4.4 * (1 + s * se(Math.sin(a), n)) ** 2 * step(y, 572, 634); } // 끝단은 안쪽이 평평하고 바깥으로 둥글게 올라간다
    if (rows === PANTS) { const tuck = 1 - step(y, 480, 516); f += 3 * tuck; b -= 7 * tuck; z *= 1 - 5 * tuck / d; o -= 5 * tuck + 3 * step(y, 610, 670) * (1 - step(y, 850, 885)); x = (i + o) / 2 + (o - i) / 2 * s * se(Math.sin(a), n); if (s * Math.sin(a) < -.99) x = i;
      z = T.MathUtils.lerp(Math.sign(Math.cos(a)) * (b - f) / 2 * Math.max(0, 1 - Math.min(1, x / o) ** 2.55) ** (1 / 2.55), z, step(y, 540, 625)); y = pantsY(y); }
    y += open * (27 - 9 * step(-Math.cos(a), .3, 1)) * (1 - step(top, 906, 962)) * (1 - step(Math.cos(a), .1, .95)); // 신발 목은 혀가 높고 옆과 뒤가 낮다
    return at(s * x, y, ZX - (f + b) / 2 + z); }; };
  const tube = (rows, ys, n, open) => { const point = tubeAt(rows, n, open); return s => loft(ys, 56, (row, a) => point(s, row, a).toArray()); };
  const shortsGeometry = tube(SHORTS, [[546, 1.6], [551, .7], [556, .1], ...range(560, 632, 4), 634, 635, [635, .8], [633, 1.6], [628, 2], [623, 2.4], [618, 2.8]], 2.2);
  const pantsGeometry = tube(PANTS, [...range(464, 880, 4), 883, 886, 887.6, 889, 892, ...range(896, 916, 4), 918, [918.6, .5], [918.4, 1.4], [914, 2.2], [906, 2.6]], 2.15);
  const trunksGeometry = tube(TRUNKS, [...range(414, 632, 4), 635, 636.4, [636.8, .8], [634.6, 1.6], [629, 2], [622, 2.4]], 2.2);
  const legGeometry = s => tube(LEG, wear === 'white' ? [...range(596, 908, 4), [911, .5]] : range(596, 944, 4), 2.08)(s);
  // 허리끈: 앞 가운데 나비매듭과 늘어진 두 끝
  const cordGeometry = () => {
    const [, o, f, b] = cols(TRUNKS, 4), on = (x, y, out = 1.6) => { const d = (b(y) - f(y)) / 2; return at(x, y, ZX - (f(y) + b(y)) / 2 + d * (1 - Math.min(1, Math.abs(x) / o(y)) ** 2.55) ** (1 / 2.55) + out); };
    return ropes([
      [[on(0, 432, 2.6), on(-9, 437, 3), on(-17, 446, 2.4), on(-21, 452, 2), on(-17, 456, 2), on(-10, 449, 2.6), on(0, 433, 3)], 1.25], [[on(0, 432, 2.6), on(10, 436, 3), on(20, 446, 2.4), on(22, 452, 2), on(16, 453, 2), on(8, 445, 2.6), on(0, 433, 3)], 1.25],
      [[on(-1, 433, 3), on(-6, 449, 2.4), on(-8.5, 465, 2), on(-9, 486, 1.8)], 1.2], [[on(1, 433, 3), on(6, 449, 2.4), on(9, 468, 2), on(10, 489, 1.8)], 1.2],
      [[on(-12, 430.5), on(0, 432, 2.4), on(18, 430)], .9], [[on(-2.6, 432, 2.8), on(2.6, 432.5, 2.8)], 2.4]]);
  };
  const shoeBody = tube(SHOE, [[914, 4.5], [906, 3], [904, .8], ...range(904, 1001, 2.94), [1001, 12.9]], 2.45, 1), onShoe = tubeAt(SHOE, 2.45, 1);
  const shoeGeometry = s => { const g = shoeBody(s); g.setAttribute('nail', new T.Float32BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, i) => Math.min(1, 1 - (Math.floor(i / 56) - 3) / 4)), 1)); return g; }; // 신발에서 nail은 발목 테두리까지 가까운 정도
  const ropes = paths => { // [지나는 점들, 굵기]들을 둥근 끈으로
    const pos = [], nor = [], idx = [];
    for (const [pts, rad] of paths) { const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), Math.max(4, pts.length * 4), rad * K, 7), n = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); idx.push(...Array.from(g.index.array, i => i + n)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  };
  // 신발끈: 발등을 따라 엇갈려 지나가는 끈과 나비매듭
  const laceGeometry = s => {
    const on = (y, a, out = 1) => onShoe(s, y, a, out), knot = on(925, 0, 2), off = (x, y, z) => knot.clone().add(new T.Vector3(x * K, -y * K, z * K)), paths = [];
    for (let k = 0; k < 4; k++) for (const d of [-1, 1]) paths.push([range(-1, 1, .25).map(t => on(958 - 7.4 * (k + (t + 1) / 2), d * t * (.62 + .03 * k), 1 + .5 * (1 - t * t))), 1.45]);
    for (const d of [-1, 1]) {
      paths.push([[off(0, 0, 0), off(d * 9, -6, 2), off(d * 20, -5, 0), off(d * 25, 1, -3), off(d * 19, 6, 0), off(d * 9, 4, 2), off(0, 0, 0)], 1.35]);
      paths.push([[off(0, 0, 1), on(932, d * .35, 3), on(941, d * .7, 2.4), on(950, d * .95, 1.6)], 1.25]);
    }
    paths.push([[off(-3, 0, 1), off(3, 0, 1)], 2.4]);
    return ropes(paths);
  };
  // 팔: 어깨 관절에서 손목까지의 거리마다 [거리, 정면 반폭, 옆 반폭, 축에서 바깥으로 벗어난 정도]
  const SH = [106, 226], AX = [.1123, .9937], ELBOW = 134, WRIST = 262, ARMZ = -13;
  const ARM = [[-35, 1, 1, 0], [-33, 8, 12, 0], [-26, 16, 23, 0], [-13, 24, 32, 0], [2, 27, 36.5, 0], [16, 26.5, 36.5, 0], [34, 25, 34.5, 0], [54, 26, 34, 0], [74, 27, 33.5, 0], [94, 26.3, 31, -1], [114, 24.2, 27.5, 0], [126, 23.8, 25.2, 1.2], [138, 24.8, 25, 2.2], [155, 26, 27, 2], [175, 25.6, 26.5, 2], [195, 23.2, 24.4, 2], [215, 19.4, 21.8, 1.8], [235, 15.4, 19, 1.2], [250, 12.9, 17.3, .5], [262, 11.9, 16.9, 0], [282, 11.9, 16.9, 0]];
  const armCols = cols(ARM.map(([u, w, d, off]) => { const m = Math.sqrt(w * d), k = .7 * (1 - step(u, 185, 250)); return [u, w + (m - w) * k, d + (m - d) * k, off]; }), 3); // 팔이 돌아도 굵기가 거의 같게 단면을 둥글게 한다
  // 근육 [가장 굵은 거리, 길이, 시작 각도, 끝 각도, 각도 폭, 높이]. 각도: 0 앞, 90 바깥, 180 뒤, -90 몸 쪽. 높이가 -면 근육 사이 골
  const MUSCLE = [[28, 36, 90, 90, 50, .05], [42, 36, 18, 84, 15, -.075], [42, 36, 164, 96, 15, -.075], // 어깨 근육과 그 아래 V자 골
    [88, 38, -4, -4, 40, .12], [92, 42, 62, 62, 15, -.075], [84, 46, -74, -74, 15, -.07], // 이두근과 양옆 골
    [64, 36, 130, 138, 34, .085], [70, 38, -138, -138, 34, .065], [96, 26, 180, 180, 15, -.055], [134, 13, 180, 180, 24, .035], // 삼두근, 팔꿈치
    [154, 42, 62, 14, 32, .1], [160, 40, -72, -60, 38, .065], [164, 38, 132, 140, 32, .06], [168, 44, 104, 62, 13, -.065], [162, 38, 12, -26, 13, -.065]]; // 아래팔
  const muscle = (u, a, only) => MUSCLE.reduce((t, [peak, long, from, to, wide, high]) => {
    if (only && high > 0) return t; const k = (u - peak) / long; if (Math.abs(k) >= 1) return t;
    const mid = from + (to - from) * (k + 1) / 2, far = ((a * 180 / Math.PI - mid + 540) % 360 + 360) % 360 - 180;
    return t + high * (1 - k * k) ** 2 * Math.exp(-((far / wide) ** 2)); }, 0);
  // 팥죽색 반소매: 같은 팔을 겉으로 조금 부풀리고, 끝단에서 안으로 접은 뒤 맨팔로 이어진다. 줄은 [거리, 접힌 깊이]
  const CUFF = 71, capFit = curve([[-35, .3], [-26, .5], [-13, .7], [2, .83], [16, .92], [34, .985], [50, 1], [400, 1]]); // 어깨 끝은 원본처럼 비스듬히 내려간다
  const fit = (u, i) => 1 - (1 - capFit(u)) * [1, .35][i], loose = u => 1.7 * step(u, 30, 66);
  const SLEEVE = [...range(-35, -11, 2), ...range(-8, 64, 4), 67, 69.5, CUFF, [CUFF + .5, .4], [CUFF + .2, .9], [CUFF - 4, 1.2], [CUFF - 10, 1.2]].map(e => Array.isArray(e) ? e : [e, 0]);
  const armRows = () => wear === 'yoga' ? [...SLEEVE, ...range(60, 276, 4), 279, 282] : [...range(-35, -11, 2), ...range(-8, 276, 4), 279, 282];
  const sloped = () => wear !== 'yoga'; // 맨어깨도 팔을 내리면 비스듬히 낮추고, 팔을 들면 원래 모양(whole)으로 돌아간다
  const armShape = (s, deep, whole) => loft(armRows(), 72, (row, a) => {
    const cloth = Array.isArray(row), u = cloth ? row[0] + 3 * (1 - step(row[0], -35, -12)) : row, more = cloth ? loose(u) - row[1] : 0;
    const [w, d, off] = armCols.map((f, i) => i < 2 ? f(u) * (1 - .97 * step(u, 256, 281)) * (cloth || sloped() && !whole ? fit(u, i) : 1) + more : f(u)), sn = Math.sin(a), c = Math.cos(a);
    const m = 1 + deep * muscle(u, Math.atan2(s * sn, c)) * (cloth ? .4 + .6 * step(u, 34, 58) : 1);
    const q = off + s * w * m * sn; // q는 바깥쪽이 +
    const v = u + (sloped() && !whole ? 6 * (1 - step(u, -35, 6)) : 0); // 팔 꼭대기를 낮춘다
    return at(s * (SH[0] + AX[0] * v + AX[1] * q), SH[1] + AX[1] * v - AX[0] * q, ARMZ + d * m * c).toArray();
  });
  const armGeometry = s => { const g = armShape(s, 1); g.setAttribute('normal', armShape(s, 1.4).attributes.normal); g.setAttribute('calm', armShape(s, 0).attributes.normal);
    if (sloped()) { g.setAttribute('whole', armShape(s, 1, true).attributes.position); g.setAttribute('wholeNormal', armShape(s, 1.4, true).attributes.normal); g.setAttribute('wholeCalm', armShape(s, 0, true).attributes.normal); } return g; }; // 굵기는 그대로 두고 빛만 더 깊은 근육처럼 받게 한다
  // 남자 엄지: 손바닥 옆에 나란히 서고, 끝 마디가 살짝 안으로 굽으며 가늘어진다
  const MANTHUMB = { at: [[-1.9, -2.2, -.5], [-3.6, -4.7, -1], [-4.95, -7.15, -1.35], [-5.55, -9.25, -1.25]], r: [1.1, .86, .8, .7, .73, .5], soft: [.5, .3], web: .7 };
  const pull = (ax, y) => step(ax, 66, 110) * (1 - step(y, 262, 345)); // 몸통 어깨 살이 팔을 따라가는 정도
  const HAND = [1.33, 1.27, 1.3]; // 여자 손 모양을 원본 남자 손 크기로 키운다: 폭, 길이, 두께

  const SKIN = `vec3 man(float t, float rim){ vec3 c=mix(vec3(.74,.485,.355),vec3(.925,.655,.505),smoothstep(.05,.62,t)); c=mix(c,vec3(.975,.735,.595),smoothstep(.6,1.,t)); return mix(c,vec3(.99,.82,.705),.5*rim)*vec3(.925,.89,.865); }`; // 마지막 곱: 원본에서 잰 몸 피부색(#DC9773)과 얼굴에 맞춘다
  const range6 = range(158, 326, 7), table = i => ramp(range6.map(y => [y, edge(y)[i]]), 7);
  // 팔이 몸통에 얼마나 가까운지, 그 자리 몸통 면이 어디를 보는지 구해 두 면의 빛을 잇는다(여자와 같은 방식)
  const JOIN = ([chest, right, left, rightSwing, leftSwing]) => `
      float shell(vec3 q){ float y=${FLOOR}.-q.y/${K}; float w=${table(0)}; float a=${table(1)}; float b=${table(2)};
        return pow(pow(abs(q.x)/${K}/w,2.4)+pow(abs(q.z/${K}-${ZX}.+(a+b)*.5)/((b-a)*.5),2.4),1./2.4)-1.; }
      vec3 inTorso; mat3 torsoTurn; vec3 torsoN;
      void join(vec3 world, vec3 wn){ mat4 A=getBoneMatrix(${chest}.), C=getBoneMatrix(rest.x<0.?${right}.:${left}.), M=A*.5+C*.5; vec3 q=(inverse(M)*vec4(world,1.)).xyz;
        float k=smoothstep(44.,92.,abs(q.x)/${K})*(1.-smoothstep(230.,300.,${FLOOR}.-q.y/${K}))*.8; M=A*(1.-k)+C*k; mat4 D=getBoneMatrix(rest.x<0.?${rightSwing}.:${leftSwing}.);
        for(int i=0;i<2;i++){ q=(inverse(M)*vec4(world,1.)).xyz; float m=smoothstep(66.,110.,abs(q.x)/${K})*(1.-smoothstep(262.,345.,${FLOOR}.-q.y/${K})); M=(A*(1.-k)+C*k)*(1.-m)+D*m; } q=(inverse(M)*vec4(world,1.)).xyz;
        float o=shell(q); vec3 g=(vec3(shell(q+vec3(.1,0.,0.)),shell(q+vec3(0.,.1,0.)),shell(q+vec3(0.,0.,.1)))-o)/.1;
        gap=o/max(length(g),.02); low=${FLOOR}.-q.y/${K}; tn=normalMatrix*(bindMatrixInverse*M*vec4(normalize(g),0.)).xyz; inTorso=q; torsoTurn=mat3(bindMatrixInverse)*mat3(M); torsoN=normalize(g); }`;
  // 몸통 쪽에서 본 팔: 위팔까지의 거리와 그 면의 방향
  const CAP = () => `
      float capFit(float u){ float y=u+40.; return ${ramp(range(6, 90, 7).map(y => [y, capFit(y - 40)]), 7)}; }`;
  const LIMB = bones => { const us = range(2, 114, 8), row = i => ramp(us.map(u => [u, wear === 'yoga' && u < CUFF ? armCols[i](u) + loose(u) : armCols[i](u)]), 7); return `${CAP()}
      float cut=0.; // 어깨 끝을 줄인 정도. 거리의 기울기가 튀지 않게 한 점에서 한 번만 구한다
      float limb(vec3 q){ float h=${FLOOR}.-q.y/${K}-${SH[1]}., x=q.x*sign(rest.x)/${K}-${SH[0]}., y=x*${AX[0]}+h*${AX[1]}, l=x*${AX[1]}-h*${AX[0]}, z=q.z/${K}+${-ARMZ}., w=${row(0)}, d=${row(1)}, e=max(0.,2.-y)/${sloped() ? '(37.-8.*cut)' : '37.'}+max(0.,y-120.)/30.; w*=1.-cut; d*=1.-.35*cut;
        return sqrt(l*l/w/w+z*z/d/d+e*e)-1.; }
      void join(vec3 world){ mat4 A=getBoneMatrix(rest.x<0.?${bones[0]}.:${bones[1]}.), C=getBoneMatrix(rest.x<0.?${bones[2]}.:${bones[3]}.), M=A; vec3 q;
        for(int i=0;i<2;i++){ q=(inverse(M)*vec4(world,1.)).xyz; float c=1.-smoothstep(-8.,80.,(q.x*sign(rest.x)/${K}-${SH[0]}.)*${AX[0]}+(${FLOOR}.-q.y/${K}-${SH[1]}.)*${AX[1]}); M=A*c+C*(1.-c); } q=(inverse(M)*vec4(world,1.)).xyz;
        cut=(1.-capFit((q.x*sign(rest.x)/${K}-${SH[0]}.)*${AX[0]}+(${FLOOR}.-q.y/${K}-${SH[1]}.)*${AX[1]}))*(1.-smoothstep(-.9,-.3,normalize((C*vec4(0.,-1.,0.,0.)).xyz).y));
        float o=limb(q); vec3 g=(vec3(limb(q+vec3(.1,0.,0.)),limb(q+vec3(0.,.1,0.)),limb(q+vec3(0.,0.,.1)))-o)/.1;
        gap=o/max(length(g),.02); tn=normalMatrix*(bindMatrixInverse*M*vec4(normalize(g),0.)).xyz; low=${FLOOR}.-rest.y/${K};
        vec3 way=normalize((C*vec4(0.,-1.,0.,0.)).xyz); raised=smoothstep(-.9,-.3,way.y); lifted=smoothstep(-.35,.45,way.y);
        ahead=smoothstep(.35,.8,abs((viewMatrix*vec4(way,0.)).z))*clamp(1.-gap/9.,0.,1.); }`; };
  // 팔을 들면 드러나는 겨드랑이(몸통 좌표): 앞쪽 가슴 근육 줄기, 가운데 오목한 곳, 뒤쪽 등 근육 줄기. x는 높이(cm), y는 그늘
  const PIT = `
      vec2 pit(vec3 q){ float y=${FLOOR}.-q.y/${K}, a=degrees(atan(q.z/${K}+2.,max(q.x*sign(rest.x)/${K}-45.,1.)));
        float on=(1.-smoothstep(262.,322.,y))*smoothstep(170.,222.,y)*smoothstep(62.,80.,abs(q.x)/${K});
        float h=exp(-pow(abs(a-24.)/17.,2.)), p=exp(-pow(abs(a-55.)/15.,2.)), l=exp(-pow(abs(a+6.)/15.,2.)); return vec2((1.1*p+1.2*l-1.7*h)*.55,h)*on*FLESHY; }
      void hollow(vec3 q, mat3 turn, vec3 nq, inout vec3 pos, vec3 dir){ vec2 o=pit(q)*lifted; vec3 g=(vec3(pit(q+vec3(.2,0.,0.)).x,pit(q+vec3(0.,.2,0.)).x,pit(q+vec3(0.,0.,.2)).x)*lifted-o.x)/.2;
        g-=nq*dot(g,nq); dent=normalMatrix*turn*g; shade=o.y; pos+=dir*o.x; }`;
  // 팔을 옆으로 벌렸을 때 옆구리에서 어깨, 팔로 이어지는 결. 가슴뼈 기준 cm(가운데에서 바깥, 높이, 앞). x는 높이, y는 그늘
  const FAN = `
      // a에서 c로 굽은 줄. 굵기는 w에서 w2로 바뀌고, 끝으로 갈수록 스르르 사라진다
      float bend(vec2 p, vec2 a, vec2 b, vec2 c, float w, float w2){ float d=1e9, at=0.; vec2 last=a; for(int i=1;i<=8;i++){ float t=float(i)/8.; vec2 q=mix(mix(a,b,t),mix(b,c,t),t), e=q-last, o=p-last; float k=clamp(dot(o,e)/dot(e,e),0.,1.), l=length(o-e*k); if(l<d){ d=l; at=(float(i)-1.+k)/8.; } last=q; } w=mix(w,w2,at); return exp(-d*d/w/w)*(1.-smoothstep(.6,1.,at)); }
      vec2 fan(vec3 v){ vec2 p=v.xy; float front=smoothstep(-2.,1.5,v.z), back=1.-smoothstep(-6.,-2.5,v.z), on=smoothstep(12.,16.,p.x)*(1.-smoothstep(34.,42.,p.x));
        float cut=bend(p,vec2(13.,146.),vec2(27.,140.6),vec2(38.,148.),.8,1.5), cap=bend(p,vec2(17.,148.6),vec2(26.,145.8),vec2(37.,149.),2.,1.6); // 어깨 앞 근육과 그 아래 골
        float pec=bend(p,vec2(15.,139.5),vec2(21.,141.),vec2(30.,142.),1.5,1.1), pit=bend(p,vec2(17.2,132.),vec2(20.5,138.2),vec2(34.,140.6),.8,1.1), lat=bend(p,vec2(17.8,130.5),vec2(22.,136.),vec2(32.,138.6),.9,.8); // 가슴에서 팔로 가는 줄기, 겨드랑이 골, 등 근육 끝
        float grain=bend(p,vec2(14.,142.4),vec2(20.,141.9),vec2(29.,141.8),.5,.6); // 가슴 근육 줄기 사이의 얕은 결
        float rear=bend(p,vec2(14.,144.5),vec2(26.,140.3),vec2(38.,147.5),.9,1.5), tail=bend(p,vec2(15.,134.),vec2(20.,139.),vec2(30.,140.5),1.6,1.2); // 뒤: 어깨 뒤 근육 아래 골, 등에서 팔로 가는 줄기
        return on*(front*vec2(.75*cap-.55*cut+.6*pec-.14*grain-.5*pit+.42*lat,.75*cut+.3*grain+pit)+back*vec2(.6*cap-.5*rear+.55*tail,.7*rear)); }
      vec3 carve(vec3 e, out float dark){ dark=0.; if(wideness<.01) return e; float s=pc.x<0.?-1.:1.; vec3 v=vec3(abs(pc.x),pc.yz); vec2 o=fan(v); vec3 g=vec3((fan(v+vec3(.1,0.,0.)).x-o.x)*s,fan(v+vec3(0.,.1,0.)).x-o.x,0.)/.1;
        g=chestView*g; dark=o.y*wideness; return normalize(e-(g-e*dot(g,e))*wideness); }
      // 팔을 들었을 때 겨드랑이에서 위팔로 이어지는 결
      vec2 lines(vec2 p){ float in1=smoothstep(-3.,5.,p.y);
        float split=bend(p,vec2(.4,-6.),vec2(1.8,3.),vec2(1.6,21.),1.1,.8)*smoothstep(-8.,-1.,p.y), cap=bend(p,vec2(-5.5,1.5),vec2(-2.6,7.),vec2(-3.6,17.),1.1,.8)*in1; // 이두와 삼두 사이 골, 어깨 근육 끝
        float bi=bend(p,vec2(-1.2,-2.),vec2(-1.,8.),vec2(-1.2,22.),1.7,1.5)*in1, tri=bend(p,vec2(4.,-1.),vec2(4.2,8.),vec2(3.6,20.),1.5,1.3)*in1, lat=bend(p,vec2(1.6,-12.),vec2(3.2,-6.),vec2(4.8,3.),1.,1.2); // 이두, 삼두, 등 근육 줄기
        return vec2(.45*bi+.4*tri+.3*lat-.46*split-.32*cap,.44*split+.26*cap); }
      vec3 raise(vec3 e, inout float dark){ if(rising<.01) return e; float on=rising*smoothstep(-1.5,1.5,pr.z); vec2 o=lines(pr.xy); vec3 g=((lines(pr.xy+vec2(.1,0.)).x-o.x)*rx+(lines(pr.xy+vec2(0.,.1)).x-o.x)*ry)/.1; dark+=o.y*on; return normalize(e-(g-e*dot(g,e))*on); }`;
  // 옷의 선은 원본에서 잰 자리에 식으로 그린다. 그림을 비추면 앞·옆 그림의 선이 서로 어긋나 비스듬한 각도에서 끊긴다
  const line = (name, rows, d = 6) => `float ${name}(float y){ return ${ramp(rows, d)}; }\n      `;
  const HEMF = [[176, 79], [190, 78], [240, 78], [262, 78.5], [280, 80], [296, 83], [306, 88], [314, 96]], HEMB = [[176, 81], [200, 71], [220, 65], [240, 64], [256, 66], [272, 72], [288, 79], [302, 86], [312, 95]];
  const inside = (hem, from) => { const c = curve(hem); return range(from, 320, 4).map(y => { const k = step(y, 262, 300); return [y, c(y - 5 * k) - 5 * (1 - k)]; }); }; // 흰 줄은 진동 둘레에서 5칸 안쪽
  const SPORT = line('hemF', HEMF) + line('hemB', HEMB)
    + line('pipeF', [[186, 27], [194, 36.5], [202, 45.5], [210, 53], [218, 60], [226, 65], [234, 69.5], [242, 72.5], ...inside(HEMF, 250)], 2) + line('pipeB', [[166, 18], [174, 28], [182, 36], [190, 42.5], [198, 47.5], [206, 52], [214, 54.5], [222, 56.5], [230, 58], [238, 59], ...inside(HEMB, 248)], 2)
    + line('soleY', [[655, 979], [659, 983.5], [664, 989.5], [673, 994], [690, 995.5], [740, 995.5], [780, 994], [800, 991], [812, 987], [818, 983]], 5) + line('midY', [[655, 974], [668, 980], [690, 983], [728, 983], [745, 981], [770, 976], [790, 972], [812, 966], [818, 965]], 5)
    + line('bandY', [[726, 985], [735, 977], [750, 970], [765, 967], [780, 966], [786, 964.5], [798, 960], [806, 955], [818, 951]], 5) + line('seamY', [[684, 976], [700, 966], [720, 958], [735, 951], [750, 945], [772, 950], [790, 953], [818, 940]], 5) + `
      float far(float F){ vec3 a=dFdx(p), b=dFdy(p); float u=dFdx(F), v=dFdy(F), A=dot(a,a), B=dot(b,b), C=dot(a,b); return F/max(sqrt(max(u*u*B-2.*u*v*C+v*v*A,0.)/max(A*B-C*C,1e-14)),1e-4)/${K}; } // 옷 면을 따라 선까지 몇 칸인지
      const vec3 TEAL=vec3(.055,.690,.680), WHITE=vec3(.955,.945,.96);
      vec3 shirt(vec3 c, vec3 own, vec3 navy, float light, float y, float ax){ float front=smoothstep(-.35,.35,n.z);
        float raw=mix(pipeB(y),pipeF(y),front)-ax, hem=far(mix(hemB(y),hemF(y),front)-ax), pipe=far(raw), neck=far(mix(length(vec2(ax/37.,max(y-165.,0.)/4.))-1.,length(vec2(ax/36.5,max(y-168.,0.)/30.))-1.,front)), band=far(mix(length(vec2(ax/42.,max(y-165.,0.)/12.5))-1.,length(vec2(ax/44.,max(y-168.,0.)/39.5))-1.,front));
        float w=pipe, teal=(1.-smoothstep(-1.,0.,w))*(1.-smoothstep(238.,250.,y)), fold=1.-.16*(1.-smoothstep(.3,1.1,abs(hem-3.6)));
        c=mix(c,navy,(1.-smoothstep(9.,26.,raw))*smoothstep(225.,250.,y)*(1.-smoothstep(312.,420.,y))); // 그림 속 선의 흐린 자국을 지운다
        c=mix(c,TEAL*light*fold,teal); c=mix(c,WHITE*mix(light,1.,.45),(1.-smoothstep(1.6,2.3,abs(w)))*(1.-smoothstep(318.,322.,y)));
        c=mix(c,navy*(1.-.3*(1.-smoothstep(.3,1.2,abs(band+.9)))),1.-smoothstep(-.4,.4,band)); return mix(own,c,smoothstep(-.4,.4,neck)); }
      vec3 shoe(float light, float y){ float x=${ZX}.-p.z/${K}, sole=smoothstep(-.4,.4,y-soleY(x)), mid=smoothstep(-.4,.4,y-midY(x)), band=smoothstep(-.4,.4,y-bandY(x))*smoothstep(726.,729.,x)*(1.-mid);
        vec3 c=mix(vec3(.915,.90,.925),WHITE*1.02,mid)*light; c*=1.-.13*(1.-smoothstep(.3,1.2,abs(y-midY(x))))-.10*(1.-smoothstep(.2,1.,abs(y-seamY(x))))*(1.-mid);
        vec2 g=fract(vec2(x*.5+floor(y*.5)*.5,y*.5))-.5; c*=1.-.07*(1.-smoothstep(.12,.34,length(g)))*(1.-mid)*max(smoothstep(1.,3.,y-seamY(x))*(1.-smoothstep(735.,765.,x))*step(700.,x),step(x,700.)*(1.-smoothstep(973.,976.,y))*smoothstep(668.,672.,x));
        c=mix(c,TEAL*light,max(band,sole)); c*=1.-.35*sole*(1.-smoothstep(.04,.09,abs(fract(x/13.)-.5)))*smoothstep(994.,996.,y); return mix(c,TEAL*light,smoothstep(.2,.4,nl)*smoothstep(745.,748.,x)*smoothstep(921.6,922.4,y)); }`;
  // 팥죽색 티와 검은 바지. 색은 입체의 빛으로 칠하고, 주름의 짙고 옅음만 원본 그림(map2)에서 읽는다
  const YOGA = () => `
      vec3 plum(float t, float rim){ return mix(mix(vec3(.300,.206,.246),vec3(.592,.432,.505),smoothstep(.1,.97,t)),vec3(.66,.50,.57),.35*rim); }
      vec3 peek(float x, float y){ return texture2D(map2,vec2(x/1536.,1.-y/1024.)).rgb; }
      float gray(vec3 w){ return dot(w,vec3(.3,.59,.11)); }
      vec2 tee(float x, float y, float mid){ vec3 w=peek(x,y); float on=smoothstep(.05,.09,w.r-w.g)*(1.-smoothstep(.12,.17,w.r-w.b)); return vec2(clamp(gray(w)/mid,.66,1.2),1.)*on; } // 살과 배경은 읽지 않는다
      vec2 black(float x, float y, float mid){ vec3 w=peek(x,y); float g=gray(w), on=(1.-smoothstep(.24,.3,g))*(1.-smoothstep(.03,.06,w.r-w.b)); return vec2(clamp(g/mid,.55,1.45),1.)*on; }`;
  const RAGLAN = () => line('seamF', [[176, 30], [188, 40.5], [203, 59], [221, 74], [236, 83.5], [250, 87.5], [264, 88], [280, 88], [296, 91], [308, 97], [318, 106]]) + line('seamB', [[160, 14], [169.6, 25], [185, 41], [204.5, 60], [229, 76.7], [253.6, 86], [270, 87], [286, 88], [300, 92], [310, 98], [318, 106]]) + line('widthAt', range(224, 484, 20).map(y => [y, edge(y)[0]]), 20) + `
      float far(float F){ vec3 a=dFdx(p), b=dFdy(p); float u=dFdx(F), v=dFdy(F), A=dot(a,a), B=dot(b,b), C=dot(a,b); return F/max(sqrt(max(u*u*B-2.*u*v*C+v*v*A,0.)/max(A*B-C*C,1e-14)),1e-4)/${K}; }
      float stitch(float d){ return (1.-smoothstep(.3,1.1,abs(d)))-.45*(1.-smoothstep(.3,1.2,abs(d+1.6))); } // 봉제선: 어두운 골과 그 옆의 밝은 턱
      vec3 wearTee(vec3 own, float t, float rim, float y, float ax){ y=y>340.?340.+(y-340.)*${(140 / (140 - LIFT)).toFixed(4)}:y; float s=p.x<0.?-1.:1., front=smoothstep(-.35,.35,n.z), way=smoothstep(-.55,.55,n.z), x=p.x/${K}, z=${ZX}.-p.z/${K}, wide=ax/widthAt(y), low1=smoothstep(385.,405.,y)*(1.-smoothstep(440.,462.,y));
        vec2 f=(tee(317.5+x,y,.435)*way+tee(${BKX}-x,y,.415)*(1.-way))*(1.-smoothstep(.62,.88,wide))*(1.+1e-4)+tee(z,y,.40)*.6*pow(max(n.x*s,0.),1.5)*(1.-smoothstep(706.,730.,z))*smoothstep(300.,330.,y);
        float fold=mix(1.,f.x/max(f.y,1e-3),smoothstep(0.,.9,f.y)*.95*smoothstep(222.,268.,y)*(1.-smoothstep(452.,464.,y)));
        float turn=atan(n.z,abs(n.x)+1e-4); fold*=1.+low1*smoothstep(.45,.8,wide)*(.055*sin(y*.30+2.4*sin(turn*1.5)+.6)+.045*sin(y*.19-3.*turn)); // 옆구리에는 읽을 그림이 없어(팔에 가림) 잔주름을 식으로 잇는다

        float neck=far(mix(length(vec2(ax/40.,max(y-165.,0.)/3.))-1.,length(vec2(ax/40.,max(y-166.,0.)/29.))-1.,front)), band=far(mix(length(vec2(ax/48.5,max(y-165.,0.)/11.))-1.,length(vec2(ax/48.5,max(y-166.,0.)/37.5))-1.,front));
        float seam=far(ax-mix(seamB(y),seamF(y),front)), hem=y+3.*n.x*n.x+1.5*n.z-472.;
        vec3 c=plum(t,rim)*fold; c*=1.-.20*stitch(seam)*smoothstep(0.,2.,band)*(1.-smoothstep(300.,318.,y)); c*=1.-.24*stitch(band); c*=1.-.20*stitch(hem); c*=1.-.05*smoothstep(-1.,1.,hem);
        return mix(own*(1.-vec3(.10,.15,.17)*smoothstep(-7.,0.,neck)),c,smoothstep(-.4,.4,neck)); }
      vec3 wearPants(float t, float y, float ax){ y=y<${480 - LIFT}.?y+${LIFT}.:y<720.?(y+${3 * LIFT}.)/${(1 + LIFT / 240).toFixed(5)}:720.+(y-720.)*${(198 / 208).toFixed(5)}; float s=p.x<0.?-1.:1., hands=1.-smoothstep(84.,99.,ax)*(1.-smoothstep(588.,625.,y)), k=smoothstep(870.,918.,y), z=${ZX}.-p.z/${K};
        vec2 f=black(317.5+p.x/${K},y-4.-2.*k+4.*(1.-smoothstep(860.,870.,y)),.158)*pow(max(n.z,0.),2.)*hands+black(${BKX}-p.x/${K},y+3.*k,.142)*pow(max(-n.z,0.),2.)*hands+black(z,y+8.*k,.152)*pow(max(n.x*s,0.),2.)*smoothstep(588.,630.,y);
        float fold=mix(1.,f.x/max(f.y,1e-3),smoothstep(0.,.7,f.y)*.85*smoothstep(486.,502.,y));
        vec3 c=mix(vec3(.085,.081,.083),vec3(.196,.188,.191),smoothstep(.12,1.,t))*fold; float cuff=smoothstep(886.5,888.5,y);
        float mid=(1.-smoothstep(.3,1.3,ax))*(1.-smoothstep(570.,584.,y)), side=(1.-smoothstep(.3,1.2,abs(z-769.)))*smoothstep(.6,.85,n.x*s)*(1.-cuff);
        c*=1.-.35*max(mid,.8*side); c*=1.-.45*(1.-smoothstep(.4,1.8,abs(y-888.))); c*=1.-.16*cuff*smoothstep(.1,1.,sin(atan(p.x/${K}-s*75.5,p.z/${K}+3.)*44.));
        c*=1.-.4*(1.-smoothstep(480.,502.,y)); return c*(1.-.45*(1.-smoothstep(0.,24.,ax))*smoothstep(520.,585.,y)*(1.-smoothstep(590.,650.,y))); }`;
  // 흰 민소매와 남색 반바지
  const HEMFW = [[176, 67], [200, 67.2], [220, 69.5], [241, 72], [264, 76], [289, 79.3], [303, 82.5], [312, 88], [320, 98]], HEMBW = [[168, 67], [176, 60], [188, 51], [206, 46], [228, 45], [252, 48.5], [279, 57.5], [300, 69], [312, 79], [322, 96]];
  const PURE = () => line('hemF', HEMFW) + line('hemB', HEMBW) + line('widthAt', range(224, 424, 20).map(y => [y, edge(y)[0]]), 20) + `
      float far(float F){ vec3 a=dFdx(p), b=dFdy(p); float u=dFdx(F), v=dFdy(F), A=dot(a,a), B=dot(b,b), C=dot(a,b); return F/max(sqrt(max(u*u*B-2.*u*v*C+v*v*A,0.)/max(A*B-C*C,1e-14)),1e-4)/${K}; }
      vec3 peek(float x, float y){ return texture2D(map2,vec2(x/1536.,1.-y/1024.)).rgb; }
      float gray(vec3 w){ return dot(w,vec3(.3,.59,.11)); }
      float neckAt(float y, float ax, float front){ return mix(length(vec2(ax/46.,max(y-164.,0.)/11.5))-1.,length(vec2(ax/45.5,max(y-175.,0.)/58.))-1.,front); }
      float armIn(float y, float z){ return mix(hemF(y),hemB(y),smoothstep(735.,795.,z)); }
      float armAt(float y){ return armIn(y,${ZX}.-p.z/${K}); }
      float armFar(float y, float ax){ float z=${ZX}.-p.z/${K}; vec3 G=vec3(p.x<0.?1.:-1.,armIn(y-6.,z)-armIn(y+6.,z),armIn(y,z-3.)-armIn(y,z+3.))/vec3(1.,12.,6.), m=normalize(n); return (armAt(y)-ax)/max(length(G-m*dot(G,m)),.25); } // 앞뒤를 면의 방향이 아니라 자리로 나눠야 선이 매끈하다
      float skinAt(float y, float ax){ float front=smoothstep(-.35,.35,n.z); return max(smoothstep(-1.5,1.5,ax-armAt(y))*(1.-step(322.,y)),1.-smoothstep(-.03,.03,neckAt(y,ax,front))); }
      vec2 milk(float x, float y, float mid){ vec3 w=peek(x,y); float on=1.-smoothstep(.15,.21,w.r-w.b); return vec2(clamp(gray(w)/mid,.80,1.07),1.)*on; }
      vec2 blue(float x, float y){ vec3 w=peek(x,y); float g=gray(w), on=(1.-smoothstep(.24,.3,g))*smoothstep(.02,.05,w.b-w.r); return vec2(clamp(g/.157,.55,1.4),1.)*on; }
      vec3 wearTank(vec3 own, float t, float rim, float y, float ax){ float s=p.x<0.?-1.:1., front=smoothstep(-.35,.35,n.z), way=smoothstep(-.55,.55,n.z), x=p.x/${K}, z=${ZX}.-p.z/${K}, wide=ax/widthAt(y);
        vec2 f=(milk(${FX}+x,y,.885)*way+milk(${BKX}-x,y,.825)*(1.-way))*(1.-smoothstep(.66,.9,wide))+milk(z,y,.835)*.6*pow(max(n.x*s,0.),1.5)*(1.-smoothstep(706.,730.,z))*smoothstep(316.,340.,y);
        float edge1=min(far(neckAt(y,ax,front)),y>322.?99.:armFar(y,ax)), fold=mix(1.,f.x/max(f.y,1e-3),smoothstep(0.,.9,f.y)*.9*smoothstep(3.,9.,edge1)*(1.-smoothstep(416.,424.,y)));
        float turn=atan(n.z,abs(n.x)+1e-4), low1=smoothstep(350.,372.,y)*(1.-smoothstep(404.,418.,y)); fold*=1.+low1*smoothstep(.5,.85,wide)*(.013*sin(y*.21+3.4*turn+.6)+.012*sin(y*.13-4.2*turn));
        float sway=z-762.; fold*=1.+.022*smoothstep(.72,.95,wide)*smoothstep(322.,340.,y)*(1.-smoothstep(385.,412.,y))*sin(y*.12+sway*.10+1.1*sin(y*.05+sway*.03)); // 겨드랑이에서 내려오는 사선 주름과 옆구리 잔주름
        vec3 c=mix(mix(vec3(.700,.622,.632),vec3(.935,.888,.900),smoothstep(.08,.95,t)),vec3(.965,.935,.945),.4*rim)*fold;
        c=mix(c,c*1.045,(1.-smoothstep(2.8,3.4,edge1))); c*=1.-.13*(1.-smoothstep(.3,1.1,abs(edge1-3.8)));
        c*=(1.-.075*pow(abs(n.x),2.))*(1.-.055*(1.-way)); // 옆과 등은 원본처럼 조금 어둡다
        vec3 w=peek(${FX}+x,y); float chestSkin=smoothstep(.2,.28,w.r-w.b)*smoothstep(.35,.8,n.z)*(1.-smoothstep(-.22,-.06,neckAt(y,ax,1.))); vec3 body=mix(own,w,.5*chestSkin); // 쇄골과 가슴골은 원본에서
        return mix(body*(1.-vec3(.10,.15,.17)*smoothstep(-6.,0.,edge1)),c,smoothstep(-.4,.4,edge1)); }
      vec3 wearTrunks(float t, float y, float ax){ float s=p.x<0.?-1.:1., z=${ZX}.-p.z/${K}, hands=1.-smoothstep(88.,99.,ax)*(1.-smoothstep(588.,612.,y));
        vec2 f=blue(${FX}+p.x/${K},y)*pow(max(n.z,0.),2.)*hands+blue(${BKX}-p.x/${K},y)*pow(max(-n.z,0.),2.)*hands+blue(z,y)*pow(max(n.x*s,0.),2.)*smoothstep(590.,614.,y); float lift=clamp((ax-8.)/56.,0.,2.), end=y+4.4*lift*lift*smoothstep(572.,634.,y+8.)-626.;
        float fold=mix(1.,f.x/max(f.y,1e-3),smoothstep(0.,.7,f.y)*.85*smoothstep(432.,440.,y)*(1.-smoothstep(-6.,-2.,end)));
        vec3 c=mix(vec3(.058,.063,.110),vec3(.150,.158,.250),smoothstep(.12,1.,t))*fold; float side=(1.-smoothstep(.3,1.2,abs(z-762.)))*smoothstep(.6,.85,n.x*s);
        float mid=(1.-smoothstep(.3,1.2,ax))*(1.-smoothstep(552.,564.,y)); c*=1.-.32*max(mid,.8*side); c=mix(c,c*1.35+.02,.7*(1.-smoothstep(.3,1.1,abs(end)))); c*=1.-.35*(1.-smoothstep(426.,440.,y));
        return c*(1.-.45*(1.-smoothstep(0.,24.,ax))*smoothstep(505.,565.,y)*(1.-smoothstep(570.,625.,y))); }`;
  const wearWhite = () => `vec3 c; if(bare<1.15) c=wearTank(own,t,rim,y,ax); else if(bare<1.5) c=wearTrunks(t,y,ax);
        else if(bare>3.5) c=mix(vec3(.105,.080,.083),vec3(.300,.240,.246),smoothstep(.1,1.,t))*mix(vec3(1.),vec3(2.3,2.2,2.1),step(480.,y)); // 허리끈과 끝의 쇠붙이
        else { c=(sum.rgb+own*3e-5)/(sum.a+3e-5); float flesh=smoothstep(.12,.2,c.r-c.b)*smoothstep(.35,.5,c.r); c=mix(own,mix(c,own,.35),flesh*smoothstep(0.,.9,sum.a)*smoothstep(640.,668.,y)*(1.-smoothstep(846.,890.,y))); c*=1.-vec3(.10,.15,.17)*(1.-smoothstep(622.,662.,y)); }`;
  const wearFoot = () => ` if(bare>2.5){ float up=smoothstep(918.,948.,y), lit=mix(t,clamp(dot(e,vec3(-.22,.52,.825)),0.,1.),up); c=man(lit,rim*mix(1.,.6,up)); c=mix(c,c*vec3(1.05,1.12,1.15),max(nl,0.)*.8)*mix(vec3(1.),vec3(.78,.64,.58),max(-nl,0.)*smoothstep(925.,950.,y)); }`; // 발목에서 다리와 같은 빛으로 이어진다
  // 소매와 맨발(팔 재질에서 쓴다). nl이 5를 넘으면 소매 천이다
  const wearSleeve = () => `
        if(bare>2.5){ float lit=clamp(dot(e,vec3(-.22,.52,.825)),0.,1.); c=man(lit,rim*.6); c=mix(c,c*vec3(1.05,1.12,1.15),max(nl,0.)*.8)*mix(vec3(1.),vec3(.78,.64,.58),max(-nl,0.)); } // 발등은 위에서 오는 빛을 받는다
        else if(bare<1.5){ float s=p.x<0.?-1.:1., u=(ax-${SH[0]}.)*${AX[0]}+(y-${SH[1]}.)*${AX[1]};
          float z=${ZX}.-p.z/${K}, turn=atan(n.z,n.x*s+1e-4), under=smoothstep(.7,2.,abs(turn)), at=smoothstep(4.,24.,u)*(1.-smoothstep(50.,61.,u))*smoothstep(0.,3.,gap);
          vec2 f=tee(clamp(z,752.,822.),y,.44); float fold=mix(1.,f.x/max(f.y,1e-3),f.y*.8*at*smoothstep(.35,.95,n.x*s))*(1.+at*under*(.04*sin(u*.26-4.2*abs(turn)+.7*sin(turn*3.))+.025*sin(u*.40+3.1*abs(turn)))); // 겨드랑이에서 비스듬히 퍼지는 주름
          vec3 cl=plum(t,rim)*fold; cl*=1.-.20*stitch(u-62.); cl*=1.-.05*smoothstep(61.,63.,u); cl*=1.-vec3(.18)*root*(1.-smoothstep(0.,2.2,gap))*smoothstep(225.,270.,low)*(1.-raised);
          c=nl>5.?cl*mix(1.,.84,smoothstep(9.,13.,nl)):c*(1.-vec3(.12,.18,.20)*(1.-smoothstep(${CUFF}.,${CUFF + 16}.,u))); }`;
  const WELD = '9.'; // 두 면이 이만큼(cm) 가까우면 서로 끌어당겨 한 살로 잇는다
  // maps: [팔을 벌린 몸 그림, 팔을 내린 원본]. 몸은 앞 그림, 팔은 뒤 그림에서 근육의 명암을 읽는다
  function material(maps, arm, limbs, chestAt, sides) {
    const f = v => Number(v).toFixed(4), pic = arm ? 'map1' : 'map0', yoga = wear === 'yoga', pure = wear === 'white', calm = yoga ? (arm ? 'mix(.25,1.,1.-step(5.,nl))' : '.25') : pure && !arm ? 'mix(.25,1.,skinAt(y,ax))' : '';
    const views = [[0, FX, 1], [-90, ZX, 1], [90, ZX, -1], [180, BKX, 1]].map(([deg, cx, flip]) => { const a = deg * Math.PI / 180, c = f(Math.cos(a)), s = f(Math.sin(a)); return `add(${f(deg)}, ${f(cx)}+${f(flip)}*(p.x*(${c})+p.z*(${s}))/${K}, dot(q,vec3(${f(-Math.sin(a))},0.,${c})), sum);`; }).join('\n        ');
    return new T.ShaderMaterial({ side: T.DoubleSide, uniforms: Object.fromEntries(maps.map((m, i) => ['map' + i, { value: m }])),
      vertexShader: `attribute vec3 rest; attribute vec3 restNormal; attribute float plain; attribute float nail; ${arm ? 'attribute vec3 calm;' : ''}${arm && !yoga ? ' attribute vec3 whole; attribute vec3 wholeNormal; attribute vec3 wholeCalm;' : ''} varying vec3 p; varying vec3 n; varying vec3 vn; varying float bare; varying float nl; varying float gap; varying float low; varying float raised; varying float ahead; varying float lifted; varying float shade; varying float lead; varying vec3 dent; varying vec3 pc; varying float wideness; varying mat3 chestView; varying vec3 tn; varying vec3 pr; varying float rising; varying vec3 rx; varying vec3 ry;
      #include <skinning_pars_vertex>${arm ? JOIN(arm) + CAP() : LIMB(limbs)}
      ${PIT.replace('*FLESHY', yoga ? '*.3' : '')}
      float weld(){ float W=mix(3.5,9.,raised)-7.*lifted*(1.-smoothstep(200.,245.,low)), f=max(0.,1.-abs(gap)/W); return f*f*W/4.*max(raised,1.-smoothstep(222.,262.,low)); }
      void main(){ p=rest; n=restNormal; bare=plain; nl=nail; gap=9.; low=0.; raised=0.; ahead=0.; lifted=0.; shade=0.; lead=9.; pc=vec3(0.); wideness=0.; chestView=mat3(1.); dent=vec3(0.); tn=vec3(0.,0.,1.); pr=vec3(0.); rising=0.; rx=vec3(1.,0.,0.); ry=vec3(0.,1.,0.); vec3 transformed=position, objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        ${yoga && arm ? `vec3 calm1=calm; if(nail>5.){ float s=rest.x<0.?-1.:1., x=rest.x*s/${K}-${SH[0]}., h=${FLOOR}.-rest.y/${K}-${SH[1]}., u=x*${AX[0]}+h*${AX[1]}, l=x*${AX[1]}-h*${AX[0]}, z=rest.z/${K}+${-ARMZ}., k=capFit(u), up=smoothstep(-.9,-.3,normalize((getBoneMatrix(rest.x<0.?${sides[0]}.:${sides[1]}.)*vec4(0.,-1.,0.,0.)).xyz).y); // 몸통 쪽 계산과 같은 뼈를 본다
         
          l*=(1./k-1.)*up; z*=(1./(1.-.35*(1.-k))-1.)*up; transformed+=${K}*vec3(s*l*${AX[1]},l*${AX[0]},z);
          l=x*${AX[1]}-h*${AX[0]}; z=(rest.z/${K}+${-ARMZ}.)/1.21; vec3 round1=normalize(vec3(s*l*${AX[1]},l*${AX[0]},z)+vec3(0.,1e-4,0.)); float full=up*smoothstep(-14.,2.,u)*(1.-smoothstep(38.,54.,u)); calm1=normalize(mix(calm,round1,full)); objectNormal=mix(normalize(objectNormal),normalize((skinMatrix*vec4(round1,0.)).xyz),full); } // 부푼 모양에 맞춰 빛도 다시 받는다` : ''}
        ${!yoga && arm ? `vec3 calm1=calm; if((abs(rest.x)/${K}-${SH[0]}.)*${AX[0]}+(${FLOOR}.-rest.y/${K}-${SH[1]}.)*${AX[1]}<52.){ float up=smoothstep(-.9,-.3,normalize((getBoneMatrix(rest.x<0.?${sides[0]}.:${sides[1]}.)*vec4(0.,-1.,0.,0.)).xyz).y);
          transformed+=(whole-position)*up; calm1=normalize(mix(calm,wholeCalm,up)); objectNormal=normalize(mix(normalize(objectNormal),normalize((skinMatrix*vec4(wholeNormal,0.)).xyz),up)); }` : ''}
        vn=normalMatrix*objectNormal;
        #include <skinning_vertex>
        ${arm ? 'join((modelMatrix*vec4(transformed,1.)).xyz,mat3(modelMatrix)*objectNormal);\n        raised=smoothstep(-.9,-.3,normalize((skinMatrix*vec4(0.,-1.,0.,0.)).xyz).y); lifted=smoothstep(-.35,.45,normalize((skinMatrix*vec4(0.,-1.,0.,0.)).xyz).y); { float root=1.-smoothstep(.8,1.,bare); vec3 dir=normalize(objectNormal); if(bare<1.02) vn=normalMatrix*mix(normalize((skinMatrix*vec4(calm1,0.)).xyz),dir,mix(1.,smoothstep(0.,5.,abs(gap)),max(raised,1.-smoothstep(222.,262.,low)))); float h=weld()*root*smoothstep(66.,88.,abs(inTorso.x)/' + K + '); h-=1.6*lifted*root*(1.-smoothstep(66.,86.,abs(inTorso.x)/' + K + ')); transformed+=dir*h; join((modelMatrix*vec4(transformed,1.)).xyz,mat3(modelMatrix)*objectNormal); lead=gap-h; lifted*=root; hollow(inTorso, torsoTurn, torsoN, transformed, dir); }' : `if(bare<1.5){ join((modelMatrix*vec4(transformed,1.)).xyz); float h=weld()*smoothstep(66.,88.,abs(rest.x)/${K}); transformed+=normalize(objectNormal)*h; join((modelMatrix*vec4(transformed,1.)).xyz); lead=gap-h; // 옮긴 뒤 두 면까지의 거리 차이. 이음매에서 양쪽 값이 똑같아진다
        hollow(rest, mat3(skinMatrix), normalize(restNormal), transformed, normalize(objectNormal)); }`}
        ${arm ? 'ahead=smoothstep(.35,.8,abs(normalize(normalMatrix*(skinMatrix*vec4(0.,-1.,0.,0.)).xyz).z));' : ''}
        if(bare<1.9){ mat4 A=getBoneMatrix(${chestAt}.), I=inverse(A); pc=(I*modelMatrix*vec4(transformed,1.)).xyz; chestView=mat3(viewMatrix)*mat3(A);
          vec3 own=normalize(mat3(I)*mat3(getBoneMatrix(rest.x<0.?${sides[0]}.:${sides[1]}.))*vec3(0.,-1.,0.)); wideness=smoothstep(.55,.9,abs(own.x))*smoothstep(-.6,-.2,own.y)*(1.-smoothstep(.2,.5,own.y));
          // 든 팔의 좌표: 어깨 관절에서 바깥쪽(x), 팔을 따라(y), 앞(z) 몇 cm인지
          float s=rest.x<0.?-1.:1.; mat4 H=getBoneMatrix(rest.x<0.?${sides[0]}.:${sides[1]}.); vec3 along=normalize(mat3(H)*vec3(s*${AX[0]},-${AX[1]},0.)), ahd=mat3(A)*vec3(0.,0.,1.); ahd=normalize(ahd-along*dot(ahd,along)+vec3(0.,1e-4,0.)); vec3 out1=cross(along,ahd)*s;
          vec3 d=(modelMatrix*vec4(transformed,1.)).xyz-(H*vec4(s*${f(SH[0] * K)},${f((FLOOR - SH[1]) * K)},${f(ARMZ * K)},1.)).xyz; pr=vec3(dot(d,out1),dot(d,along),dot(d,ahd)); rx=mat3(viewMatrix)*out1; ry=mat3(viewMatrix)*along; rising=smoothstep(.4,.75,own.y); }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`,
      fragmentShader: `uniform sampler2D ${pic}; varying vec3 p; varying vec3 n; varying vec3 vn; varying float bare; varying float nl; varying float gap; varying float low; varying float raised; varying float ahead; varying float lifted; varying float shade; varying float lead; varying vec3 dent; varying vec3 pc; varying float wideness; varying mat3 chestView; varying vec3 tn; varying vec3 pr; varying float rising; varying vec3 rx; varying vec3 ry;
      ${SKIN}
      ${FAN}
      ${yoga ? 'uniform sampler2D map2;' + YOGA() + (arm ? `float stitch(float d){ return (1.-smoothstep(.3,1.1,abs(d)))-.45*(1.-smoothstep(.3,1.2,abs(d+1.6))); }` : RAGLAN()) : arm ? '' : pure ? 'uniform sampler2D map2;' + PURE() : SPORT}
      float ink(vec3 c){ return smoothstep(.05,.12,distance(c,vec3(.850,.815,.805))); }
      float fleshy(vec3 c){ return smoothstep(.12,.2,c.r-c.b); }
      vec3 look(float x, float y){ return texture2D(${pic},vec2(x/1536.,1.-y/1024.)).rgb; }
      void add(float deg, float x, float facing, inout vec4 sum){ float y=${FLOOR}.-p.y/${K}, ax2=abs(p.x)/${K}; ${arm ? '' : 'if(mod(deg,180.)==0.) y+=8.*(1.-smoothstep(3.,13.,y-169.-.4*(ax2-43.)))*smoothstep(40.,50.,ax2); // 어깨 위는 그림 가장자리 대신 바로 안쪽을 읽는다'}
        vec3 c=look(x,y); if(mod(deg,180.)==0.&&y>450.&&y<640.) c=mix(c,vec3(.135,.148,.245),smoothstep(.12,.25,c.g-c.r)); // 바지 옆줄은 옆 그림만
        ${arm ? `float a=(fleshy(look(x-12.,y))+fleshy(look(x-8.,y))+fleshy(look(x-4.,y))+fleshy(c)+fleshy(look(x+4.,y))+fleshy(look(x+8.,y))+fleshy(look(x+12.,y)))/7.; a=fleshy(c)*smoothstep(.55,1.,a); float w=pow(max(facing,0.),3.)*a; if(abs(deg)==90.) w*=1.-smoothstep(318.,345.,y);`
          : `float a=y<440.&&(mod(deg,180.)==0.?ax2<80.:abs(x-764.)<48.)?1.:ink(c)*ink(look(x-3.,y))*ink(look(x+3.,y)), w=pow(max(facing,0.),bare>2.5?11.:bare>1.5?3.:6.)*(a+1e-5); if(y<186.&&abs(deg)==90.) w*=1e-3; // 목둘레는 앞뒤 그림만
        if(bare<1.5){ if(abs(deg)==90.) w*=1.-smoothstep(439.,442.,y); else w*=(1.-smoothstep(505.,556.,y)*(1.-smoothstep(8.,34.,ax2)))*(1.-smoothstep(446.,450.,y)*max(smoothstep(.66,.9,ax2/(89.+.143*(y-446.))),smoothstep(606.,618.,y))); } if(bare>1.5&&abs(deg)==90.&&deg*p.x>0.) w=0.; // 바지 옆은 색으로 채우고, 다리 안쪽에는 바깥 옆선 그림을 칠하지 않는다`}
        sum+=vec4(c*w,w); }
      void main(){ vec3 q=normalize(vec3(n.x,n.y*.35,n.z)); float y=${FLOOR}.-p.y/${K}, ax=abs(p.x)/${K}; ${arm ? '' : 'if(bare<1.5&&y>530.) q=normalize(mix(q,vec3(0.,0.,sign(n.z)),.9*(1.-smoothstep(25.,60.,ax)))); // 가랑이 안쪽은 앞뒤 그림으로 잇는다'}
        vec3 e=normalize(vn);
        float near=clamp(.5-.5*lead/${WELD},0.,1.)*max(raised,1.-smoothstep(222.,262.,low));${arm ? ' float root=1.-smoothstep(.7+.2*raised,.97+.05*raised,bare); near*=root;' : ' if(bare>1.5) near=0.;'} e=normalize(mix(e,normalize(tn),near)); e=normalize(e-dent); float dark; ${calm ? 'vec3 e0=e; ' : ''}e=carve(e,dark); e=raise(e,dark);${calm ? ` { float skin=${calm}; e=normalize(mix(e0,e,skin)); dark*=skin; }` : ''}
        float t=clamp(dot(e,vec3(-.3,.33,.895)),0.,1.), rim=(1.-smoothstep(.12,.42,e.z))*(1.-.85*ahead); // 팔이 화면 쪽을 향하면 테두리 빛이 고리처럼 겹치므로 줄인다
         vec3 own=man(t,rim)*(1.-vec3(.09,.15,.18)*shade)*(1.-vec3(.11,.18,.21)*dark); vec4 sum=vec4(0.);
        ${yoga && !arm ? '' : views}
        ${yoga && !arm ? 'vec3 c=bare<1.5?wearTee(own,t,rim,y,ax):wearPants(t,y,ax);' : pure && !arm ? wearWhite() : arm ? `vec3 pic=sum.rgb/max(sum.a,1e-4); float on=smoothstep(.05,.45,sum.a)*smoothstep(.5,.62,bare)*(1.-smoothstep(1.,1.5,bare)); // 손목으로 갈수록 손과 같은 피부색으로 바뀐다
        vec3 c=mix(own,mix(pic,own,.35),on*.7*(1.-raised*(1.-smoothstep(.9,1.,bare))));
        c=mix(c,c*vec3(1.05,1.12,1.15),max(nl,0.)*.8); c*=mix(vec3(1.),vec3(.78,.64,.58),max(-nl,0.)); // 손톱과 손가락 사이 그늘
        c*=1.-vec3(.16,.24,.28)*root*(1.-smoothstep(0.,2.2,gap))*smoothstep(215.,262.,low)*(1.-raised); // 겨드랑이 쪽으로 갈수록 접힌 그늘${yoga ? wearSleeve() : pure ? '\n       ' + wearFoot() : ''}`
        : `vec3 navy=vec3(.142,.155,.255)*mix(.72,1.12,smoothstep(.25,1.,t)), base=bare<1.5&&y>444.?navy*.93:bare>2.5?vec3(.90,.88,.90)*mix(.8,1.03,t):bare>1.5?own:navy;
        float pants=(1.-step(1.5,bare))*smoothstep(443.,446.,y), few=mix(3e-5,.06,pants), light=mix(.72,1.06,smoothstep(.2,1.,t)); vec3 c=(sum.rgb+base*few)/(sum.a+few);
        if(bare<1.5) c=mix(c,navy,max(smoothstep(.1,.2,c.g-c.r),smoothstep(.2,.3,min(c.r,min(c.g,c.b))))*(1.-smoothstep(.12,.2,c.r-c.b))); // 그림 속 초록과 흰 선은 지우고 아래에서 다시 그린다
        float flesh=smoothstep(.12,.2,c.r-c.b)*smoothstep(.35,.5,c.r); c=mix(c,mix(c,own,.35),flesh*smoothstep(176.,200.,y));
        if(bare<1.5&&y>440.) c=mix(c,navy,max(max(flesh,smoothstep(.45,.6,min(c.r,min(c.g,c.b)))),(1.-smoothstep(10.,40.,ax))*smoothstep(530.,590.,y))); if(bare>2.5) c=mix(c,base,flesh); if(bare>1.5&&bare<2.5) c=mix(own,c,flesh*smoothstep(.0,.9,sum.a)*smoothstep(640.,668.,y)); // 천에는 살색이, 다리에는 천 색이 묻지 않게 한다
        if(bare<1.5){ if(y<440.) c=shirt(mix(c,navy,flesh),mix(own,c,flesh*.5),navy,light,y,ax);
          float hem=mix(hemB(y),hemF(y),smoothstep(-.35,.35,n.z)); c=mix(c,own,smoothstep(hem-.5,hem+.5,ax)*(1.-step(318.,y)));
          float side=far(${ZX}.-p.z/${K}-726.-.04*(y-446.)); c=mix(c,TEAL*mix(light,1.,.5),(1.-smoothstep(3.6,4.4,abs(side)))*step(60.,ax)*step(448.,y));
          float end=y+5.*clamp((ax-8.)/54.,0.,2.)-626.; c*=1.-.3*pants*(1.-smoothstep(.3,1.3,abs(end)));
          c=mix(c,vec3(.075,.08,.135),(1.-smoothstep(0.,26.,ax))*smoothstep(490.,565.,y)*(1.-smoothstep(596.,628.,y))); } // 가랑이 안쪽 그늘
        else if(bare>3.5) c=WHITE*mix(.70,1.05,smoothstep(.1,1.,t)); else if(bare>2.5) c=shoe(mix(.80,1.05,smoothstep(.1,.95,t)),y);
        c*=1.-vec3(.10,.15,.17)*(1.-smoothstep(622.,662.,y))*step(1.5,bare); // 바지통 안의 다리는 그늘`}
        gl_FragColor=vec4(c,1.); }` });
  }

  // 맨발: 여자 발 모양을 원본 남자 발 크기로 키운다. 왼발 기준 cm
  const FOOT = { size: [1.49, 1.36, 1.27], move: [7.5, 0, .5] };
  // 발등: 앞이 볼록하면 옆에서 삼각형처럼 보인다. 옆 그림 자리마다 [지금 높이 → 낮고 오목한 높이](칸)로 눌러 주고, 복숭아뼈를 조금 내민다
  const INSTEP = curve([[640, 1], [654, .94], [666, .90], [678, .92], [690, .87], [696, .80], [702, .72], [708, .72], [714, .705], [720, .72], [726, .745], [732, .775], [738, .81], [744, .85], [756, .94], [772, 1], [830, 1]]);
  const ANKLE = [[1, 782, 52, .3], [-1, 773, 58, .3]]; // [바깥/안쪽, 옆 자리, 높이, 내미는 cm]
  const dent = ([x, y, z]) => { const X = ZX - z / K, h = y / K; let out = x; for (const [side, cx, cy, high] of ANKLE) out += side * high * Math.exp(-(((X - cx) / 12) ** 2) - ((h - cy) / 14) ** 2) * step(side * (x - 75.4 * K), .5, 2.6);
    return [out, y * (1 - (1 - INSTEP(X)) * (1 - step(h, 60, 105))), z]; };
  const press = (p, n) => { // 모양을 바꾸면서 면의 방향도 같이 돌린다
    const e = .05, o = dent(p), J = [0, 1, 2].map(k => new T.Vector3(...dent(p.map((v, i) => v + (i === k ? e : 0))).map((v, i) => (v - o[i]) / e)));
    const m = new T.Vector3().crossVectors(J[1], J[2]).multiplyScalar(n[0]).add(new T.Vector3().crossVectors(J[2], J[0]).multiplyScalar(n[1])).add(new T.Vector3().crossVectors(J[0], J[1]).multiplyScalar(n[2])).normalize(); return [o, m.toArray()]; };
  function bareFoot(s) {
    const { pos, nor, nail, idx } = footGeometry((FLOOR - (wear === 'white' ? 880 : 928)) * K / FOOT.size[1]), g = new T.BufferGeometry(), v = new T.Vector3(), turned = [];
    for (let i = 0; i < nor.length; i += 3) { v.set(nor[i] / FOOT.size[0], nor[i + 1] / FOOT.size[1], nor[i + 2] / FOOT.size[2]).normalize(); turned.push(s * v.x, v.y, v.z); }
    const P = pos.map((e, i) => e * FOOT.size[i % 3] + FOOT.move[i % 3]), [ax, az, rx, rz] = [75.4 * K, -3.5 * K, 17.6 * K, 25.4 * K], top = (FLOOR - (wear === 'white' ? 902 : 920)) * K, calf = cols(LEG, 4);
    for (let i = 0; i < P.length; i += 3) { if (P[i + 2] > -1) { const f = 1 + .32 * step(P[i + 1], 3, 9); P[i + 2] = -1 + (P[i + 2] + 1) * f; v.set(turned[i], turned[i + 1], turned[i + 2] / f).normalize(); turned[i] = v.x; turned[i + 1] = v.y; turned[i + 2] = v.z; }
      { const [p, n] = press(P.slice(i, i + 3), [s * turned[i], turned[i + 1], turned[i + 2]]); P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2]; turned[i] = s * n[0]; turned[i + 1] = n[1]; turned[i + 2] = n[2]; }
      if (wear === 'white') { // 발목 위는 다리 단면에 맞춘다
        const k = step(P[i + 1], 8, 14), [n0, o, f, b] = calf.map(c => c(FLOOR - P[i + 1] / K) * K), w = (o - n0) / 2, d = (b - f) / 2, mx = (n0 + o) / 2, mz = ZX * K - (f + b) / 2, x = P[i] - mx, z = P[i + 2] - mz;
        if (k) { const q = (Math.abs(x / w) ** 2.08 + Math.abs(z / d) ** 2.08) ** (1 / 2.08), to = T.MathUtils.lerp(1, 1 / Math.max(q, .2), k); P[i] = mx + x * to; P[i + 2] = mz + z * to; const u = new T.Vector3(s * x / w / w, .02, z / d / d).normalize(); v.set(turned[i], turned[i + 1], turned[i + 2]).lerp(u, k).normalize(); turned[i] = v.x; turned[i + 1] = v.y; turned[i + 2] = v.z; }
        continue; }
      const x = P[i] - ax, z = P[i + 2] - az, k = step(P[i + 1], 7.8, 13), out = Math.hypot(x / rx, z / rz); if (k && out > 1) { const to = T.MathUtils.lerp(1, 1 / out, k); P[i] = ax + x * to; P[i + 2] = az + z * to; } }
    g.setAttribute('position', new T.Float32BufferAttribute(P.map((e, i) => e * (i % 3 ? 1 : s)), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(turned, 3));
    g.setAttribute('nail', new T.Float32BufferAttribute(nail, 1)); const keep = []; for (let i = 0; i < idx.length; i += 3) if (Math.min(...[0, 1, 2].map(j => P[idx[i + j] * 3 + 1])) < top) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    g.setIndex(s > 0 ? keep : keep.reverse()); return g;
  }
  // clothes: sport(초록), yoga(팥죽색), white(흰색). 팥죽색과 흰색은 bodyMaps 세 번째에 그 옷의 원본 그림을 넣는다
  function build(maps, bodyMaps, clothes = 'sport') {
    const before = thumbShape; thumbShape = MANTHUMB; wear = clothes;
    try { return make(maps, bodyMaps); } finally { thumbShape = before; wear = 'sport'; }
  }
  function make(maps, bodyMaps) {
    const root = new T.Group(), all = [];
    const make = (parent, name, world) => { const b = new T.Bone(); b.name = name; parent.add(b); root.updateMatrixWorld(true); b.position.copy(parent.worldToLocal(world.clone())); all.push(b); return b; };
    const hips = make(root, 'Hips', at(0, 500, 6)), waist = make(hips, 'Spine', at(0, 392, 12)), chest = make(waist, 'Chest', at(0, 300, 4));
    const neckBone = make(chest, 'Neck', at(0, 174, -4)), head = make(neckBone, "Head", at(0, 147, 1));
    const arms = [-1, 1].map(s => {
      const along = u => at(s * (SH[0] + AX[0] * u), SH[1] + AX[1] * u, ARMZ), side = s > 0 ? 'Left' : 'Right';
      const collar = make(chest, 'Clavicle' + side, at(s * 34, 214, ARMZ)), shoulder = make(collar, 'UpperArm' + side, along(0));
      shoulder.rotation.z = s * Math.atan2(AX[0], AX[1]);
      const cap = make(shoulder, 'Cap' + side, along(0)), swing = make(collar, 'Swing' + side, along(0));
      const elbow = make(shoulder, 'Forearm' + side, along(ELBOW)), hinge = make(shoulder, 'ElbowBend' + side, along(ELBOW));
      const hand = make(elbow, 'Hand' + side, along(WRIST)); hand.rotation.y = s * Math.PI / 2;
      const spot = (x, y, z) => { root.updateMatrixWorld(true); return hand.localToWorld(new T.Vector3(x * HAND[0], y * HAND[1], z * HAND[2])); };
      const fingers = FINGERS.map(([x, len, rad], j) => {
        const finger = make(hand, 'Finger' + j + side, spot(s * x, KNUCKLE, 0)), tip = make(finger, 'Tip' + j + side, spot(s * x, KNUCKLE - len * PIP, 0));
        return { finger, tip, len, rad };
      });
      const thumb = make(hand, 'Thumb' + side, spot(s * MANTHUMB.at[0][0], MANTHUMB.at[0][1], MANTHUMB.at[0][2])), thumbTip = make(thumb, 'ThumbTip' + side, spot(s * MANTHUMB.at[2][0], MANTHUMB.at[2][1], MANTHUMB.at[2][2]));
      return { s, collar, shoulder, cap, swing, elbow, hinge, hand, fingers, thumb, thumbTip };
    });
    root.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(all);
    function skin(g, mat, weigh, plain = 1) { // weigh → [[뼈, 비율], …]
      if (!g.attributes.rest) { g.setAttribute('rest', g.attributes.position.clone()); g.setAttribute('restNormal', g.attributes.normal.clone()); }
      const p = g.attributes.position, si = [], sw = [], fill = v => new T.Float32BufferAttribute(new Float32Array(p.count).fill(v), 1);
      if (!g.attributes.plain) g.setAttribute('plain', fill(plain)); if (!g.attributes.nail) g.setAttribute('nail', fill(0));
      for (let i = 0; i < p.count; i++) {
        const w = weigh(p.getX(i) / K, FLOOR - p.getY(i) / K, p.getZ(i) / K, i).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((a, e) => a + e[1], 0);
        for (let k = 0; k < 4; k++) { si.push(w[k] ? all.indexOf(w[k][0]) : 0); sw.push(w[k] ? w[k][1] / t : 0); }
      }
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
      const m = new T.SkinnedMesh(g, mat); m.frustumCulled = false; root.add(m); m.bind(skeleton, new T.Matrix4()); return m;
    }
    const where = [all.indexOf(chest), arms.map(a => all.indexOf(a.shoulder))], cloth = material(bodyMaps, null, [arms[0].cap, arms[1].cap, arms[0].shoulder, arms[1].shoulder].map(b => all.indexOf(b)), ...where), flesh = material(bodyMaps, [chest, arms[0].collar, arms[1].collar, arms[0].swing, arms[1].swing].map(b => all.indexOf(b)), null, ...where);
    skin(torsoGeometry(), cloth, (x, y) => {
      const h = step(y, 378, 445), c = 1 - step(y, 284, 384), n = 1 - step(y, 158, 178), k = step(Math.abs(x), 44, 92) * (1 - step(y, 230, 300)) * .8, w = pull(Math.abs(x), y), arm = arms[x < 0 ? 0 : 1];
      return [[hips, h], [waist, Math.max(0, 1 - h - c)], [chest, c * (1 - n) * (1 - k) * (1 - w)], [neckBone, n], [arm.collar, c * (1 - n) * k * (1 - w)], [arm.swing, c * (1 - n) * w]];
    });
    for (const s of [-1, 1]) {
      for (const [make, plain] of wear === 'yoga' ? [[pantsGeometry, 2]] : wear === 'white' ? [[trunksGeometry, 1.3], [legGeometry, 2]] : [[shortsGeometry, 1], [legGeometry, 2], [shoeGeometry, 3], [laceGeometry, 4]]) skin(make(s), cloth, () => [[hips, 1]], plain);
      if (wear !== 'sport') skin(bareFoot(s), flesh, () => [[hips, 1]], 3).name = 'foot';
    }
    if (wear === 'white') skin(cordGeometry(), cloth, () => [[hips, 1]], 4);
    for (const arm of arms) {
      const { s, shoulder, cap, elbow, hinge, hand } = arm, g = armGeometry(s), P = g.attributes.position, far = (x, y) => (s * x - SH[0]) * AX[0] + (y - SH[1]) * AX[1];
      g.setAttribute('plain', new T.Float32BufferAttribute(Array.from({ length: P.count }, (_, i) => { const u = far(P.getX(i) / K, FLOOR - P.getY(i) / K); return .5 + .5 * step(u, -8, 100) + step(u, 195, 245); }), 1));
      g.setAttribute('nail', new T.Float32BufferAttribute(Array.from({ length: P.count }, (_, i) => { if (wear === 'yoga' && i < SLEEVE.length * 72) return i < (SLEEVE.length - 3) * 72 ? 9 : 14; const x = P.getX(i) / K, y = FLOOR - P.getY(i) / K, l = (s * x - SH[0]) * AX[1] - (y - SH[1]) * AX[0]; return 3.5 * muscle(far(x, y), Math.atan2(l, P.getZ(i) / K - ARMZ), true); }), 1));
      skin(g, flesh, (x, y) => {
        // 굽힘을 팔꿈치 둘레에 고르게 퍼뜨려, 접히는 안쪽 살이 서로 겹쳐 톱니처럼 보이지 않게 한다
        const u = far(x, y), fold = v => T.MathUtils.lerp(step(v, 0, 38), T.MathUtils.clamp(v / 38, 0, 1), .6), e1 = 1 - fold(ELBOW - u), e2 = fold(u - ELBOW), w = step(u, WRIST - 22 * HAND[1], WRIST + 8 * HAND[1]), c = 1 - step(u, -8, 80);
        return [[cap, c], [shoulder, (1 - e1) * (1 - c)], [hinge, e1 * (1 - e2)], [elbow, e2 * (1 - w)], [hand, w]];
      }).name = 'arm';
      const { pos, nor, nail, idx } = handGeometry(), palm = new T.BufferGeometry(), v = new T.Vector3();
      const spots = pos.map((e, i) => e * HAND[i % 3]);
      for (let i = 0; i < spots.length; i += 3) { // 손목 위쪽은 팔 겉면에 맞춰 붙인다. 위로 갈수록 살짝 안으로 들어가 이음매가 보이지 않는다
        const y = spots[i + 1], k = step(y, -1, .6); if (!k) continue;
        const [w, d, off] = armCols.map(f => f(WRIST - y / K) * K), a = Math.atan2(spots[i + 2] / w, spots[i] / d), r = Math.hypot(spots[i], spots[i + 2]); if (r < .8 * Math.min(w, d)) continue;
        const to = 1.012 - .012 * y; spots[i] = T.MathUtils.lerp(spots[i], d * Math.cos(a) * to, k); spots[i + 2] = T.MathUtils.lerp(spots[i + 2], w * Math.sin(a) * to + off, k);
      }
      for (let i = 0; i < spots.length; i += 3) { // 손 뿌리가 팔보다 갑자기 좁아지지 않게, 손목 아래 약 5cm까지 팔 굵기에서 서서히 줄어든다
        const y = spots[i + 1], k = step(y, -5.5, -.6) * (1 - step(y, .2, .6)); if (!k || pos[i] < -3.4) continue;
        const a = Math.atan2(spots[i + 2], spots[i]), [w, d] = armCols.map(f => f(WRIST) * K * 1.01), arm = 1 / Math.hypot(Math.cos(a) / d, Math.sin(a) / w), r = Math.hypot(spots[i], spots[i + 2]); if (r < 1 || r > arm) continue;
        const grow = T.MathUtils.lerp(1, arm / r, k); spots[i] *= grow; spots[i + 2] *= grow;
      }
      palm.setAttribute('position', new T.Float32BufferAttribute(spots.map((e, i) => e * (i % 3 ? 1 : s)), 3));
      const turned = []; for (let i = 0; i < nor.length; i += 3) { v.set(s * nor[i] / HAND[0], nor[i + 1] / HAND[1], nor[i + 2] / HAND[2]).normalize(); { const k = step(pos[i + 1], -2.2, .2); if (k) { const u = WRIST - Math.max(0, spots[i + 1]) / K, [w, d] = armCols.map(f => f(u) * K), a = Math.atan2(spots[i + 2] / w, spots[i] / d), [sw, sd, so] = armCols.map(f => (f(u + 2) - f(u - 2)) / 4), slope = sd * Math.cos(a) ** 2 + sw * Math.sin(a) ** 2 + so * Math.sin(a); v.lerp(new T.Vector3(s * spots[i] / d / d, 0, spots[i + 2] / w / w).normalize().setY(slope), k).normalize(); } } turned.push(v.x, v.y, v.z); } // 손목에서는 팔과 같은 빛을 받는다
      palm.setAttribute('normal', new T.Float32BufferAttribute(turned, 3)); palm.setIndex(s > 0 ? idx : idx.map((e, i) => idx[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i])); // 좌우를 뒤집으면 면의 앞뒤도 뒤집는다
      palm.setAttribute('nail', new T.Float32BufferAttribute(nail, 1)); root.updateMatrixWorld(true); palm.applyMatrix4(hand.matrixWorld);
      skin(palm, flesh, (a, b, c, i) => handWeights([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], arm), 2).name = 'arm'; // plain 2: 손
    }
    // 머리: 눈 사이 128 단위 = 6.54cm. 목은 목뼈와 가슴에 나눠 묶고, 나머지는 머리뼈에 단단히 붙인다
    const h = ManHead.buildHead(maps), scale = .0511, place = new T.Matrix4().compose(at(0, 92.5 + (H / 2 - 446) * scale / K, 9), new T.Quaternion(), new T.Vector3(scale, scale, scale));
    const [skull, ...others] = [...h.children], src = skull.geometry.attributes.rest.array, neck = skull.geometry.attributes.neck; skull.geometry.applyMatrix4(place);
    const top = skin(skull.geometry, skull.material, (x, y, z, i) => {
      const hy = H / 2 - src[i * 3 + 1], n = step(hy, 585, 668) * (hy < 668 ? neck.getX(i) : 1), c = step(hy, 684, 738);
      return [[head, 1 - n], [neckBone, n * (1 - c)], [chest, n * c]];
    });
    top.renderOrder = 1; // 목 아래 끝이 몸 위로 서서히 사라지므로 몸 다음에 그린다
    const hat = new T.Group(); hat.applyMatrix4(new T.Matrix4().copy(head.matrixWorld).invert().multiply(place)); others.forEach(m => { if (m.renderOrder) m.renderOrder = 2; hat.add(m); }); head.add(hat);
    return { root, hips, waist, chest, neckBone, head, arms, eyes: EYES, male: true, cap: [.6, 0, 0, .08], follow: [.45, 1.4, .5], spread: [3, 1.5] };
  }
  return { build, MOVE: { hip: -.075, ahead: [.75, .27, .18], long: 0, grab: 21, lean: .4, pole: [.4, -1, .5], drop: -5.5, thumb: [.02, .12, .04, .24, .5, .6], up: [.44, -.5, -.38], cross: [-.4, 0, 1], hold: 35.6, press: [1.1, 1.1, 1, 0.7, 0.7, 0.9, 3.5, 5.5, 5.2, 4.3, 2.4, 0.9], low: .175, fore: .3, twist: 1.35 } };
})();

// ===== 앱 연결 =====
const PICS = ['male-face', 'male-side', 'male-head-45', 'male-head-90', 'male-sport-body', 'male-sport-orig', 'male-yoga-orig', 'male-white-orig'];
Object.assign(MOVE, ManBody.MOVE);
function build(scene, wear = 'sport') {
  const names = PICS.filter(n => !n.includes('orig') || n.includes('sport') || n.includes(wear));
  let done, fail;
  const ready = new Promise((ok, no) => { done = ok; fail = no; });
  setTimeout(() => fail(new Error('그림 읽기가 5초를 넘음')), 5000); // 다 읽은 뒤에는 아무 일도 하지 않는다
  const loader = new T.TextureLoader();
  let left = names.length;
  const maps = names.map(n => {
    const t = loader.load(HOME + n + '.png', () => { if (!--left) done(); }, undefined, () => fail(new Error('그림을 읽지 못함: ' + n)));
    t.anisotropy = 8; return t;
  });
  const model = ManBody.build(maps.slice(0, 4), maps.slice(4), wear);
  model.root.visible = false; // 그림을 다 읽은 뒤에 보여 준다
  model.ready = ready.then(() => { model.root.visible = true; });
  model.motion = { pose, animate(...a) { animateTrainer(...a); rollArms(model); } };
  scene.add(model.root);
  return model;
}
return { build };
})();
