'use strict';

const MATH_TIERS = [
 {name:'Kolay',limit:10,factor:3,speed:18,description:'Küçük sayılar · bol düşünme zamanı'},
 {name:'Orta',limit:40,factor:7,speed:30,description:'Daha büyük sayılar · sakin tempo'},
 {name:'Zor',limit:99,factor:12,speed:46,description:'Çarpım tablosu · daha hızlı koşu'},
];
let selectedMathDifficulty=0;
let mathRecognitionTimer=null;
let mathKeyboardTarget=null;
let mathInkLayer=null,mathInkLayerKey=null;
const MATH_READ_DELAY=550;
function mathTier(){return run.mathDifficulty||0;}
function chooseMathDifficulty(index){
 selectedMathDifficulty=index;
 document.querySelectorAll('[data-math-difficulty]').forEach(button=>{
  const active=Number(button.dataset.mathDifficulty)===index;
  button.classList.toggle('selected',active);
  button.setAttribute('aria-pressed',String(active));
 });
}
function cancelMathRecognition(){clearTimeout(mathRecognitionTimer);mathRecognitionTimer=null;}
function generateMath(){
 const tier=MATH_TIERS[mathTier()];
 const operation=['+','−','×','÷'][Math.max(0,run.spawned-1)%4];
 const roll=max=>1+Math.floor(Math.random()*max);
 let a,b,answer;
 if(operation==='+'){a=roll(Math.floor(tier.limit/2));b=roll(Math.floor(tier.limit/2));answer=a+b;}
 if(operation==='−'){a=roll(tier.limit);b=Math.floor(Math.random()*(a+1));answer=a-b;}
 if(operation==='×'){a=roll(tier.factor);b=roll(tier.factor);answer=a*b;}
 if(operation==='÷'){b=roll(tier.factor);answer=roll(tier.factor);a=b*answer;}
 return {mathText:a+' '+operation+' '+b,mathAnswer:answer};
}
function currentMathTarget(){return targetsByThreat()[0]||null;}
function resetMathAnswer(){
 if(!run)return;
 cancelMathRecognition();
 run.mathInk=[];
 run.mathInkRevision=(run.mathInkRevision||0)+1;
 run.mathDigits=[];
 closeMathKeyboard();
 mathInputBuffer='';
 updateMathAnswer();
}
function updateMathAnswer(){
 if(!run||run.mode!=='math')return;
 const value=run.mathDigits.length?run.mathDigits.map(n=>n===null?'?':n).join(''):'—';
 setText('mathBuffer',value);
 const target=currentMathTarget();
 setText('mathQuestion',target?target.mathText+' = ?':'Yeni soru…');
 setText('mathTier',MATH_TIERS[mathTier()].name+' · dört işlem');
 setText('mathNext',run.kills+' doğru cevap');
}
function submitMathAnswer(digits=run?.mathDigits){
 if(!playing||paused||run?.mode!=='math'||run.finished||run.countdown>0||isDrawing)return;
 const target=currentMathTarget();
 if(!target)return;
 if(!digits.length)return;
 // A partial answer stays on the canvas while the next digit is being written.
 if(digits.length<String(target.mathAnswer).length){
  $('recognizedBadge').textContent='Sonraki rakamı yanına yaz';
  return;
 }
 if(digits.some(n=>n===null)){
  $('recognizedBadge').textContent='Yazını tam okuyamadım. İstersen klavyeyle yaz.';
  return;
 }
 const written=digits.join('');
 const answer=Number(written);
 if(answer!==target.mathAnswer){
  $('recognizedBadge').textContent='Ben '+digits.join('')+' okudum. Yeniden çiz veya klavyeyle yaz';
  flashDrawPad('#e7c995');
  return;
 }
 if(!launchShot(target,'#b5edff'))return;
 recordCast();
 clearDrawPad();
 resetMathAnswer();
 $('recognizedBadge').textContent='✓ Harika! Doğru cevap';
 flashDrawPad('#9ef1ce');
}
function clearMathDigit(){clearDrawPad();resetMathAnswer();}
function undoMathStroke(){
 if(run?.mode!=='math'||!run.mathInk.length)return;
 cancelMathRecognition();clearDrawPad();run.mathInk.pop();run.mathInkRevision++;
 run.mathDigits=recognizeMathInk(run.mathInk);updateMathAnswer();
 $('recognizedBadge').textContent='Son çizgi geri alındı · yazmaya devam edebilirsin';
}
function pressKeypad(n){
 if(!playing||paused||run?.mode!=='math'||run.finished||run.countdown>0)return;
 cancelMathRecognition();
 if(mathInputBuffer.length>=3)mathInputBuffer='';
 mathInputBuffer+=String(n);
 run.mathDigits=[...mathInputBuffer].map(Number);
 updateMathAnswer();
 mathRecognitionTimer=setTimeout(submitMathAnswer,650);
}

const DIGIT_FORMS = {
 0:[[[[.5,0],[.15,.08],[0,.5],[.14,.92],[.5,1],[.86,.9],[1,.5],[.85,.1],[.5,0]]]],
 1:[[[[.5,0],[.5,1]]],[[[.2,.2],[.55,0],[.55,1]]],[[[.2,.2],[.55,0],[.55,1],[.1,1],[.95,1]]]],
 2:[[[[0,.18],[.25,0],[.7,0],[1,.2],[.9,.38],[0,1],[1,1]]]],
 3:[
  [[[0,.08],[.45,0],[.95,.16],[.85,.35],[.4,.48],[.88,.56],[1,.78],[.68,1],[0,.94]]],
  [[[0,0],[.7,0],[1,.18],[.9,.36],[.05,.5],[.85,.54],[1,.75],[.85,.95],[0,1]]],
  [[[.08,0],[.98,.02],[.48,.45],[.98,.6],[.95,.86],[.62,1],[.04,.95]]],
 ],
 4:[[[[.72,0],[0,.65],[1,.65]],[[.72,.05],[.72,1]]],[[[0,0],[0,.62],[1,.62]],[[.75,0],[.75,1]]],[[[.75,0],[0,.62],[1,.62],[.75,.62],[.75,1]]]],
 5:[[[[1,0],[.08,0],[.03,.48],[.56,.42],[.97,.58],[1,.8],[.65,1],[0,.92]]],[[[.08,0],[.03,.48],[.56,.42],[.97,.58],[1,.8],[.65,1],[0,.92]],[[.08,0],[1,0]]]],
 6:[[[[.92,.05],[.52,0],[.12,.34],[0,.7],[.18,.97],[.6,1],[1,.78],[.9,.54],[.55,.42],[.08,.62]]]],
 7:[[[[0,0],[1,0],[.3,1]]],[[[0,0],[1,0],[.3,1]],[[.22,.5],[.82,.5]]]],
 8:[[[[.5,.48],[.05,.2],[.3,0],[.75,0],[1,.2],[.5,.5],[.02,.76],[.25,1],[.75,1],[1,.76],[.5,.48]]]],
 9:[[[[.9,.4],[.48,.52],[.04,.36],[0,.14],[.34,0],[.76,.03],[1,.3],[.86,.68],[.45,1]]]],
};
// Independent handwriting styles: rounded, angular, open and multi-stroke.
// The recognizer never receives the expected arithmetic answer.
const SOFT_DIGIT_FORMS={
 0:[[[[.48,0],[.12,.14],[0,.56],[.2,.94],[.65,1],[1,.68],[.91,.2],[.48,0]]]],
 1:[[[[.25,.16],[.6,0],[.58,1]],[[.25,1],[.95,1]]]],
 2:[[[[.02,.22],[.16,.04],[.65,0],[.96,.18],[.94,.4],[.62,.65],[0,.94],[.98,1]]],[[[.06,.05],[.72,0],[1,.23],[.83,.5],[.1,.96],[.95,.94]]]],
 3:[[[[0,.02],[.78,0],[1,.2],[.82,.4],[.2,.49],[.85,.55],[1,.8],[.7,1],[.02,.98]]],[[[0,0],[.9,.05],[.6,.43],[.35,.5],[.82,.56],[1,.83],[.68,1],[0,.96]]]],
 4:[[[[.2,0],[0,.53],[.95,.57]],[[.72,.06],[.7,1]]]],
 5:[
  [[[1,0],[.08,.03],[.02,.5],[.92,.5],[.96,1],[0,.98]]],
  [[[.96,.05],[.18,0],[0,.42],[.42,.4],[.84,.52],[1,.77],[.82,.97],[.45,1],[.04,.86]]],
  [[[1,.02],[.14,.08],[.05,.55],[.48,.46],[.92,.57],[1,.8],[.7,.98],[.23,1],[0,.85]]],
  [[[.95,.04],[.1,0],[.06,.4],[.54,.39],[.96,.54],[1,.84],[.68,1],[.1,.98]]],
  [[[.18,0],[.04,.44],[.62,.42],[.98,.65],[.87,.91],[.48,1],[0,.88]],[[.16,.02],[.96,.08]]],
  [[[.08,.06],[.03,.51],[.63,.48],[1,.72],[.83,.96],[.26,1]],[[0,.04],[1,0]]],
  [[[1,0],[.1,0]],[[.1,.05],[.08,.48]],[[.08,.48],[.85,.5],[1,.75],[.78,1],[0,.94]]],
 ],
 6:[[[[.88,0],[.46,.12],[.08,.44],[0,.76],[.24,.99],[.7,1],[.98,.77],[.85,.51],[.44,.46],[.04,.65]]]],
 7:[[[[0,.04],[.95,0],[.88,.25],[.22,1]]],[[[.02,0],[1,.05],[.65,.5],[.29,1]],[[.22,.54],[.8,.5]]]],
 8:[[[[.5,.48],[.08,.31],[.1,.06],[.65,0],[.96,.21],[.75,.44],[.18,.62],[0,.84],[.34,1],[.84,.96],[1,.71],[.5,.48]]]],
 9:[[[[.95,.42],[.57,.51],[.12,.39],[0,.12],[.44,0],[.89,.1],[1,.49],[.91,.8],[.62,1]]]],
};
for(const [digit,forms]of Object.entries(SOFT_DIGIT_FORMS))DIGIT_FORMS[digit].push(...forms);
function digitSamples(strokes){
 const bounds=runeBounds(strokes.flat());
 const points=[];
 for(const stroke of strokes){
  const length=pathLength(stroke);
  const count=Math.max(2,Math.min(64,Math.round(length/4)));
  let segment=1,covered=0;
  for(let i=0;i<count;i++){
   const distance=length*i/(count-1);
   while(segment<stroke.length-1&&covered+Math.hypot(stroke[segment].x-stroke[segment-1].x,stroke[segment].y-stroke[segment-1].y)<distance){
    covered+=Math.hypot(stroke[segment].x-stroke[segment-1].x,stroke[segment].y-stroke[segment-1].y);segment++;
   }
   const a=stroke[segment-1],b=stroke[segment];
   const ratio=(distance-covered)/(Math.hypot(b.x-a.x,b.y-a.y)||1);
   points.push({x:(a.x+(b.x-a.x)*ratio-bounds.left)/Math.max(bounds.width,1),y:(a.y+(b.y-a.y)*ratio-bounds.top)/Math.max(bounds.height,1)});
  }
 }
 return points;
}
const digitClouds=Object.entries(DIGIT_FORMS).flatMap(([digit,forms])=>forms.flatMap(form=>[-.16,0,.16].map(slant=>{
 const strokes=form.map(path=>path.map(([x,y])=>({x:(x+slant*(1-y))*70,y:y*100})));
 return {digit:Number(digit),samples:digitSamples(strokes)};
})));
const DIGIT_GRID=32;
function digitDistanceField(points){
 const field=new Float32Array(DIGIT_GRID*DIGIT_GRID),last=DIGIT_GRID-1;
 for(let y=0;y<DIGIT_GRID;y++)for(let x=0;x<DIGIT_GRID;x++){
  const px=x/last,py=y/last;let best=Infinity;
  for(let i=0;i<points.length;i++){const dx=px-points[i].x,dy=py-points[i].y,d=dx*dx+dy*dy;if(d<best)best=d;}
  field[y*DIGIT_GRID+x]=best;
 }
 return field;
}
function fieldDistance(samples,field){
 let total=0;const last=DIGIT_GRID-1;
 for(let i=0;i<samples.length;i++){
  const fx=samples[i].x*last,fy=samples[i].y*last;
  const x=Math.max(0,Math.min(last-1,Math.floor(fx))),y=Math.max(0,Math.min(last-1,Math.floor(fy)));
  const dx=fx-x,dy=fy-y,index=y*DIGIT_GRID+x;
  total+=(field[index]*(1-dx)+field[index+1]*dx)*(1-dy)+(field[index+DIGIT_GRID]*(1-dx)+field[index+DIGIT_GRID+1]*dx)*dy;
 }
 return total/samples.length;
}
for(const candidate of digitClouds)candidate.field=digitDistanceField(candidate.samples);
function rankMathDigit(strokes){
 const valid=strokes.filter(s=>s.length>=2&&pathLength(s)>3);
 if(!valid.length||valid.reduce((n,s)=>n+pathLength(s),0)<16)return [];
 const bounds=runeBounds(valid.flat());
 if(bounds.height<12)return [];
 const total=valid.reduce((n,s)=>n+pathLength(s),0);
 if(bounds.width/bounds.height<.24&&total<bounds.height*1.65)return [[1,0]];
 const samples=digitSamples(valid);
 const field=digitDistanceField(samples);
 const scores=new Map();
 for(const candidate of digitClouds){
  const score=Math.sqrt((fieldDistance(samples,candidate.field)+fieldDistance(candidate.samples,field))*.5);
  scores.set(candidate.digit,Math.min(score,scores.get(candidate.digit)??Infinity));
 }
 return [...scores].sort((a,b)=>a[1]-b[1]);
}
function recognizeDigit(strokes){
 return mathDigitFromRanks(rankMathDigit(strokes));
}
function mathDigitFromRanks(ranked){
 if(!ranked.length)return null;
 const [digit,error]=ranked[0],margin=(ranked[1]?.[1]??1)-error;
 if(error>.175||margin<(error<.065?.0025:.005))return null;
 return digit;
}

function mathDigitGroups(strokes){
 const valid=strokes.filter(stroke=>stroke.length>=2&&pathLength(stroke)>5);
 const sorted=valid.map(stroke=>({stroke,bounds:runeBounds(stroke)})).sort((a,b)=>a.bounds.left-b.bounds.left);
 const groups=[];
 for(const {stroke,bounds} of sorted){
  const last=groups.at(-1);
  const gap=0;
  if(last&&bounds.left<last.right+gap){
   last.strokes.push(stroke);
   last.right=Math.max(last.right,bounds.left+bounds.width);
  }else{
   groups.push({right:bounds.left+bounds.width,strokes:[stroke]});
  }
 }
 return groups;
}
function recognizeMathInk(strokes){return mathDigitGroups(strokes).map(group=>recognizeDigit(group.strokes));}
function openMathKeyboard(){
 if(!playing||paused||run?.mode!=='math'||run.finished||run.countdown>0||isDrawing)return;
 const target=currentMathTarget();
 if(!target)return;
 cancelMathRecognition();
 mathKeyboardTarget=target;
 $('mathKeyboardQuestion').textContent=target.mathText+' = ?';
 $('mathKeyboard').hidden=false;
 const input=$('mathKeyboardInput');
 input.value='';
 $('mathKeyboardStatus').textContent='Cevabını yaz';
 $('mathKeyboardClose').focus({preventScroll:true});
}
function closeMathKeyboard(){
 if(!mathKeyboardTarget)return;
 mathKeyboardTarget=null;
 $('mathKeyboardInput').value='';
 $('mathKeyboard').hidden=true;
}
function enterMathKey(key){
 if(!mathKeyboardTarget)return;
 const target=currentMathTarget();
 if(!playing||paused||run?.finished||target!==mathKeyboardTarget){
  closeMathKeyboard();
  return;
 }
 const input=$('mathKeyboardInput');
 if(key==='Backspace'){
  input.value=input.value.slice(0,-1);
 }else if(/^[0-9]$/.test(key)&&input.value.length<3){
  input.value+=key;
 }
 const written=input.value;
 const status=$('mathKeyboardStatus');
 if(!written||written.length<String(target.mathAnswer).length){
  status.textContent='Cevabını yaz';
 }else if(Number(written)===target.mathAnswer){
  submitMathAnswer([...written].map(Number));
 }else{
  status.textContent='Bir daha dene';
 }
}
$('mathKeyboardOpen').addEventListener('click',openMathKeyboard);
$('mathKeyboardClose').addEventListener('click',closeMathKeyboard);
$('mathKeyboardKeys').addEventListener('click',event=>{
 const key=event.target.closest('[data-math-key]')?.dataset.mathKey;
 if(key)enterMathKey(key);
});
function finishMathStroke(){
 if(currentStroke.length>=2&&pathLength(currentStroke)>5&&run.mathInk.length<24){
  run.mathInk.push(currentStroke);
  run.mathInkRevision=(run.mathInkRevision||0)+1;
 }
 currentStroke=[];
 strokePoints=[];
 padVisible=[];
 queueMathRecognition();
}
function queueMathRecognition(){
 cancelMathRecognition();
 const state=run,target=currentMathTarget();
 mathRecognitionTimer=setTimeout(()=>{
  if(run!==state||!playing||paused||run.finished||isDrawing||mathKeyboardTarget||currentMathTarget()!==target)return;
  run.mathDigits=recognizeMathInk(run.mathInk);
  updateMathAnswer();
  submitMathAnswer();
 },MATH_READ_DELAY);
}

function renderMathInk(c){
 const canCache=typeof document.createElement==='function';
 if(canCache){
  const key=run.mathInkRevision+'|'+PW+'|'+PH+'|'+drawCanvas.width;
  if(!mathInkLayer)mathInkLayer=document.createElement('canvas');
  if(mathInkLayerKey?.run!==run||mathInkLayerKey.key!==key){
   const ratio=drawCanvas.width/PW;
   mathInkLayer.width=drawCanvas.width;mathInkLayer.height=drawCanvas.height;
   const layer=mathInkLayer.getContext('2d');layer.setTransform(ratio,0,0,ratio,0,0);
   renderMathBaseline(layer);
   for(const stroke of run.mathInk)drawMathStroke(layer,stroke);
   mathInkLayerKey={run,key};
  }
  c.drawImage(mathInkLayer,0,0,PW,PH);
 }else{
  renderMathBaseline(c);for(const stroke of run.mathInk)drawMathStroke(c,stroke);
 }
 if(!run.mathInk.length&&!isDrawing){
  c.save();c.fillStyle='#aabecb';c.font='16px system-ui';c.textAlign='center';
  c.fillText('Rakamları yan yana yaz',PW/2,PH/2);c.restore();
 }
 if(isDrawing)drawMathStroke(c,currentStroke);
}
function renderMathBaseline(c){
 c.save();c.strokeStyle='#688d9b66';c.lineWidth=1;c.setLineDash([3,7]);
 c.beginPath();c.moveTo(18,PH*.8);c.lineTo(PW-18,PH*.8);c.stroke();c.restore();
}
function drawMathStroke(c,stroke){
 c.strokeStyle='#ebf8e8';c.lineWidth=3.2;c.lineCap='round';c.lineJoin='round';
 c.beginPath();
 stroke.forEach((point,i)=>i?c.lineTo(point.x,point.y):c.moveTo(point.x,point.y));
 c.stroke();
}
