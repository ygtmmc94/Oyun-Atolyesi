const fs=require('node:fs'),assert=require('node:assert/strict');
const prefix=fs.readFileSync(__dirname+'/test-game.cjs','utf8').split("check('sefer hedefleri")[0];
const {run,ctx}=new Function('require','__dirname',prefix+';return {run,ctx};')(require,__dirname);
// These samples are separate from the recognizer's template library.
const forms={
0:[[[.49,.03],[.19,.06],[.02,.38],[.06,.78],[.32,.98],[.76,.95],[.98,.6],[.91,.16],[.57,.01],[.49,.03]]],
1:[[[.12,.22],[.5,.01],[.51,.97],[.15,.98],[.88,.98]]],
2:[[[.04,.2],[.22,.02],[.62,.03],[.92,.19],[.87,.39],[.49,.68],[.04,.95],[.97,.94]]],
3:[[[.06,.04],[.7,.01],[.96,.16],[.86,.37],[.36,.49],[.82,.57],[.98,.78],[.75,.97],[.04,.96]]],
4:[[[.21,.04],[.05,.55],[.95,.57]],[[.73,.04],[.72,.97]]],
5:[[[.94,.03],[.15,.04],[.05,.48],[.56,.45],[.94,.6],[.97,.82],[.67,.97],[.08,.93]]],
6:[[[.88,.02],[.49,.1],[.13,.4],[.03,.73],[.23,.95],[.67,.99],[.96,.79],[.87,.55],[.51,.46],[.1,.62]]],
7:[[[.03,.04],[.94,.03],[.72,.45],[.28,.98]]],
8:[[[.51,.47],[.08,.22],[.32,.03],[.76,.02],[.96,.2],[.52,.51],[.05,.75],[.24,.96],[.75,.98],[.96,.76],[.51,.47]]],
9:[[[.92,.41],[.5,.5],[.07,.35],[.03,.16],[.35,.02],[.73,.06],[.97,.31],[.85,.67],[.46,.96]]]
};
const fiveStyles=[forms[5],[[[.97,.02],[.11,.03],[.05,.52],[.91,.51],[.92,.96],[.04,.95]]],[[[.14,.02],[.06,.47],[.61,.46],[.96,.66],[.86,.9],[.51,.99],[.06,.88]],[[.12,.03],[.98,.06]]],[[[.95,.03],[.12,.02]],[[.12,.05],[.08,.49]],[[.08,.49],[.84,.52],[.97,.76],[.77,.96],[.04,.93]]]];
function ink(form,{slant=0,reverse=false,noise=0,scale=1}={}){return form.map((path,stroke)=>{let pts=[];for(let n=1;n<path.length;n++)for(let j=0;j<8;j++){const t=j/8,x=path[n-1][0]*(1-t)+path[n][0]*t,y=path[n-1][1]*(1-t)+path[n][1]*t;pts.push({x:40+(x+slant*(1-y))*65*scale+Math.sin(n*31+j*7+stroke)*noise,y:20+y*100*scale+Math.cos(n*19+j*3)*noise});}const p=path.at(-1);pts.push({x:40+(p[0]+slant*(1-p[1]))*65*scale,y:20+p[1]*100*scale});return reverse?pts.reverse():pts;});}
let checks=0;function check(name,fn){fn();checks++;console.log('PASS '+name);}
check('all ten independent digits accept slant, reverse stroke direction, two scales and light hand jitter',()=>{let cases=0;for(const [n,form]of Object.entries(forms))for(const slant of [-.12,0,.12])for(const reverse of [false,true])for(const scale of [.6,1]){ctx.sample=ink(form,{slant,reverse,scale,noise:.7});assert.equal(run('recognizeDigit(sample)'),Number(n),'digit '+n+' '+JSON.stringify({slant,reverse,scale}));cases++;}console.log(cases+' independent handwritten digit variants');});
check('rounded, angular, two-stroke and three-stroke fives are recognized independently of the answer',()=>{for(const form of fiveStyles)for(const slant of [-.1,.1]){ctx.sample=ink(form,{slant,noise:.8});assert.equal(run('recognizeDigit(sample)'),5);for(const answer of [3,5,8]){ctx.answer=answer;run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=answer;run.mathInk=sample;run.mathDigits=recognizeMathInk(sample);submitMathAnswer()");assert.equal(run('run.shots.length'),answer===5?1:0);}}});
check('rough fives tolerate visible jitter and stronger left and right slant',()=>{for(const form of fiveStyles)for(const noise of [1.5,2.5,3.5])for(const slant of [-.2,0,.2]){ctx.sample=ink(form,{noise,slant});assert.equal(run('recognizeDigit(sample)'),5);}});
check('mixed multi-stroke fives in two and three digit answers remain separate',()=>{for(const value of [15,25,50,55,65,95,105]){const strokes=[...String(value)].flatMap((n,i)=>ink(n==='5'?fiveStyles[2]:forms[n],{noise:.4}).map(path=>path.map(p=>({x:p.x+i*82,y:p.y}))));ctx.sample=strokes;ctx.answer=value;run("startRun('math');run.countdown=0;obstacles[0].mathAnswer=answer;run.mathInk=sample;run.mathDigits=recognizeMathInk(sample);submitMathAnswer()");assert.equal(run('run.shots.length'),1,'answer '+value+' read '+run('JSON.stringify(run.mathDigits)'));}});
check('taps and horizontal scribbles do not become answers',()=>{for(const sample of [[[{x:0,y:0},{x:2,y:2}]],[[{x:0,y:20},{x:150,y:20}]]]){ctx.sample=sample;assert.equal(run('recognizeDigit(sample)'),null);}});
console.log('All '+checks+' independent handwriting and safe fallback checks passed.');
