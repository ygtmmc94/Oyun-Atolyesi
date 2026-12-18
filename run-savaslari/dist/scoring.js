'use strict';
// All reaction times use active game seconds. Pauses, countdowns and projectile flight add no delay.
const SCORE_MODES={campaign:'Sefer',endless:'Sonsuz Ayin',tower:'Mühür Savunması',math:'Matematik Koşusu',practice:'Rün Talimi'};
const SCORE_KEYS=[...Array.from({length:9},(_,i)=>'campaign:'+(i+1)),'endless','tower','practice','math:0','math:1','math:2'];
const scoreInt=n=>Number.isFinite(Number(n))?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.round(Number(n)))):0;
function cleanScoreProfile(saved){
 const best={};for(const key of SCORE_KEYS)if(saved?.best?.[key])best[key]=scoreInt(saved.best[key]);
 if(!saved&&profile.high>0)best.endless=scoreInt(profile.high);
 return {version:1,total:scoreInt(saved?.total),sessions:scoreInt(saved?.sessions),best};
}
profile.scoring=cleanScoreProfile(profile.scoring);
function scoreKey(candidate=run){return candidate.mode==='campaign'?'campaign:'+candidate.level:candidate.mode==='math'?'math:'+(candidate.mathDifficulty||0):candidate.mode;}
function scoreFormat(n){return scoreInt(n).toLocaleString('tr-TR');}
function scoreTime(seconds){const n=Math.max(0,Math.ceil(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function initRunScoring(){
 run.points={base:0,speed:0,combo:0,completion:0,time:0,clean:0,reactions:0,reactionTotal:0,fast:0};
 run.scoreDeadline=run.mode==='campaign'?90+run.goal*6+(LEVELS[run.level-1].boss?45:0):run.mode==='tower'?420:0;
 run.scorePreviousBest=profile.scoring.best[scoreKey()]||0;
 run.scoreFinalized=false;run.scoreFeedbackUntil=0;run.scoreFeedback='';
}
function scoreReactionWindow(){return run.mode==='math'?[24,18,14][run.mathDifficulty||0]:run.mode==='tower'?12:8;}
function stampScoreTarget(target){target.scoreBorn=run.time;target.scoreIntent=null;return target;}
function scoreIntent(target,kind='rune'){
 if(!target||!run||run.finished)return;
 target.scoreIntent={age:Math.round(Math.max(0,run.time-(target.scoreBorn??run.time))*1000)/1000,source:kind==='rune'?'spell':kind};
}
function consumeScoreReaction(target,source){
 const intent=target.scoreIntent;
 if(!intent||intent.source!==source||!['spell','fire','storm','bridge'].includes(source))return null;
 target.scoreIntent=null;target.scoreBorn=run.time;
 return intent.age;
}
function addRunPoints(parts,label=''){
 if(!run?.points||run.scoreFinalized)return 0;
 let gain=0;for(const key of ['base','speed','combo','completion','time','clean']){const n=scoreInt(parts[key]);run.points[key]+=n;gain+=n;}
 run.score+=gain;
 if(gain&&label){run.scoreFeedback='+'+scoreFormat(gain)+' · '+label+(parts.speed?' · Hız +'+scoreFormat(parts.speed):'');run.scoreFeedbackUntil=run.time+2.3;}
 return gain;
}
function awardCombatScore(target,source,{boss=false,defense=false,defeated=true}={}){
 const age=consumeScoreReaction(target,source),manual=age!==null;
 if(!defeated&&!manual)return 0;
 const speed=manual?Math.round((boss||defense?100:150)*Math.max(0,1-age/scoreReactionWindow())):0;
 if(manual){run.points.reactions++;run.points.reactionTotal+=age;if(speed>0)run.points.fast++;}
 const combo=manual&&defeated?Math.min(run.combo,10)*10:0;
 const base=boss?75:defeated?100:35;
 return addRunPoints({base,speed,combo},boss?'Muhafız mührü':defense&&!defeated?'Büyü isabeti':run.mode==='math'?'Doğru cevap':'Mühür kırıldı');
}
function settleRunScore(win){
 if(!run?.points||run.scoreFinalized)return;
 if(run.kills>0||run.points.base>0){
  const completion=win?(run.mode==='campaign'?500+run.level*50:run.mode==='tower'?1000:0):['endless','math','practice'].includes(run.mode)?Math.min(2000,run.kills*20)+scoreInt(run.checkpoints)*200:0;
  const time=win&&run.scoreDeadline?Math.ceil(Math.max(0,run.scoreDeadline-(run.scoreClearTime??run.time)))*(run.mode==='tower'?8:12):0;
  const clean=run.kills>=3&&run.hits===0?250:0;
  addRunPoints({completion,time,clean});
 }
 run.scoreFinalized=true;
 const key=scoreKey(),previous=profile.scoring.best[key]||0;
 run.scorePreviousBest=previous;run.scoreNewBest=run.score>previous;
 if(run.score>0){profile.scoring.best[key]=Math.max(previous,run.score);profile.scoring.total=scoreInt(profile.scoring.total+run.score);profile.scoring.sessions++;}
}
function updateScoreHUD(){
 if(!run?.points)return;
 setText('scoreText',scoreFormat(run.score));
 setText('scoreFeedback',run.scoreFeedbackUntil>run.time?run.scoreFeedback:'Hızlı isabet · daha çok puan');
 const timed=run.scoreDeadline>0;
 $('scoreDeadline').hidden=!timed;
 if(timed){const remaining=run.scoreDeadline-run.time;setText('scoreDeadline',remaining>0?'Süre bonusu · '+scoreTime(remaining):'Süre bonusu doldu · oynamaya devam');}
}
function scoreResultHTML(){
 if(!run?.points)return '';
 const p=run.points;
 const average=p.reactions?(p.reactionTotal/p.reactions).toLocaleString('tr-TR',{maximumFractionDigits:1})+' sn':'—';
 const progressName=run.mode==='campaign'||run.mode==='tower'?'Tamamlama bonusu':'Tur bonusu';
 return `<section class="score-result" aria-label="Puan dökümü"><span class="score-kicker">${SCORE_MODES[run.mode]} · ${run.mode==='math'?MATH_TIERS[run.mathDifficulty||0].name:run.mode==='campaign'?'Bölüm '+run.level:'Tur sonucu'}</span><strong class="score-total">${scoreFormat(run.score)}<small>TOPLAM PUAN</small></strong>${run.scoreNewBest?'<span class="score-record">✦ Yeni kişisel rekor!</span>':`<span class="score-record">Kişisel rekor · ${scoreFormat(Math.max(run.scorePreviousBest||0,run.score))}</span>`}<dl class="score-breakdown"><div><dt>İsabet puanı</dt><dd>${scoreFormat(p.base)}</dd></div><div><dt>Hızlı çözüm bonusu</dt><dd>+${scoreFormat(p.speed)}</dd></div><div><dt>Kombo bonusu</dt><dd>+${scoreFormat(p.combo)}</dd></div><div><dt>${progressName}</dt><dd>+${scoreFormat(p.completion)}</dd></div>${run.scoreDeadline?`<div><dt>Kalan süre bonusu</dt><dd>+${scoreFormat(p.time)}</dd></div>`:''}<div><dt>Hasarsız tur bonusu</dt><dd>+${scoreFormat(p.clean)}</dd></div></dl><p class="score-details">${p.fast} hızlı isabet · Ortalama çözüm ${average}${run.scoreDeadline?' · Hedef '+scoreTime(run.scoreDeadline):''}</p></section>`;
}
function scoreHomeHTML(){return `<button class="score-home" data-action="scoreboard"><span>✦ Toplam puanın<strong>${scoreFormat(profile.scoring.total)}</strong></span><span>Rekorlarım</span></button>`;}
function scoreStartHTML(mode,level){
 const timed=mode==='campaign'?90+LEVELS[level-1].goal*6+(LEVELS[level-1].boss?45:0):mode==='tower'?420:0;
 return `<p class="score-start">${mode==='math'?'Doğru cevap her zaman puan kazandırır. Hızlı çözersen ek bonus alırsın; acele etmen gerekmez.':'Doğru büyüyü erken gönder: isabet, hız ve kombo puanı kazan.'}${timed?' Hedef süre '+scoreTime(timed)+'. Erken bitir, kalan süreni bonus puana çevir. Süre dolsa da oynamaya devam edebilirsin.':''} Turu bitirince puan dökümünü görebilirsin.</p>`;
}
function showScoreboard(){
 const rows=SCORE_KEYS.filter(key=>!KIDS_APP||key.startsWith('math:')).map(key=>{const [mode,n]=key.split(':');const label=SCORE_MODES[mode]+(mode==='campaign'?' · Bölüm '+n:mode==='math'?' · '+MATH_TIERS[Number(n)].name:'');return `<div><dt>${label}</dt><dd>${scoreFormat(profile.scoring.best[key]||0)}</dd></div>`;}).join('');
 showModal(`<span class="eyebrow">KİŞİSEL PUANLARIN</span><h2 id="modalTitle">Her ayin bir adım ileri.</h2><p>Toplam ${scoreFormat(profile.scoring.total)} puan · ${scoreFormat(profile.scoring.sessions)} tur. Rekorların bu cihazda saklanır.</p><dl class="score-breakdown score-records">${rows}</dl><p>Hedef görünür olduğunda süre başlar. Doğru büyüyü hızlı gönder, ek puanı isabette kazan. Duraklatırken sayaç işlemez.</p><div class="modalactions"><button class="primary" data-action="close">Tamam</button></div>`);
}
function endScoredRun(){if(!run||run.finished)return;run.scoreEnded=true;finishRun(false);}
