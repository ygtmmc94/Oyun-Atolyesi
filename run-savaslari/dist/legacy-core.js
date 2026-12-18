// Normalize the shape in the drawing pad, independent of drawing speed and size.
function pathLength(points) {
    let length = 0;
    for (let i = 1; i < points.length; i++) {
        length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return length;
}

function runeBounds(points) {
    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return {left, top, width:Math.max(...xs) - left, height:Math.max(...ys) - top};
}

const RUNE_SAMPLES = 32;
function normalizedRune(points, closed) {
    const bounds = runeBounds(points);
    const path = points.map(point => ({
        x:(point.x - bounds.left) / Math.max(bounds.width,.001),
        y:(point.y - bounds.top) / Math.max(bounds.height,.001),
    }));
    if (closed) path.push(path[0]);
    const step = pathLength(path) / (closed ? RUNE_SAMPLES : RUNE_SAMPLES - 1);
    let segment = 1;
    let travelled = 0;
    let distance = 0;
    const samples = [];
    for (let i = 0; i < RUNE_SAMPLES; i++) {
        const target = i * step;
        while (segment < path.length) {
            const a = path[segment - 1], b = path[segment];
            distance = Math.hypot(b.x - a.x, b.y - a.y);
            if (distance > 0 && target <= travelled + distance) break;
            travelled += distance;
            segment++;
        }
        const b = path[Math.min(segment, path.length - 1)];
        const a = segment < path.length ? path[segment - 1] : b;
        const fraction = segment < path.length ? (target - travelled) / distance : 0;
        samples.push({
            x:a.x + (b.x - a.x) * fraction,
            y:a.y + (b.y - a.y) * fraction,
        });
    }
    return samples;
}

const runeTemplates = (() => {
    const arc = (start,end) => Array.from({length:49}, (_, i) => {
        const angle = start + (end - start) * i / 48;
        return [Math.cos(angle), Math.sin(angle)];
    });
    const templates = {
        CIRCLE:[true, arc(0, Math.PI * 2)],
        SQUARE:[true, [[0,0],[1,0],[1,1],[0,1]]],
        TRIANGLE:[true, [[.5,0],[1,1],[0,1]]],
        V_SHAPE:[false, [[0,0],[.5,1],[1,0]]],
        Z_SHAPE:[false, [[0,0],[1,0],[0,1],[1,1]]],
        L_SHAPE:[false, [[0,0],[0,1],[1,1]]],
        CRESCENT:[false, arc(Math.PI * .30, Math.PI * 1.70)],
        SERPENT:[false, [[.85,.02],[.61,0],[.28,.06],[.09,.21],[.16,.37],[.43,.48],
                         [.70,.57],[.89,.71],[.84,.86],[.62,.97],[.29,1],[.04,.94]]],
    };
    return Object.fromEntries(Object.entries(templates).map(([key,[closed,coords]]) => {
        const points = coords.map(([x,y]) => ({x,y}));
        return [key, {closed, samples:normalizedRune(points,closed)}];
    }));
})();

function runeDistance(drawn, {closed,samples}) {
    let best = Infinity;
    const count = drawn.length;
    for (const direction of [1,-1]) {
        const offsets = closed ? count : 1;
        for (let offset = 0; offset < offsets; offset++) {
            let error = 0;
            for (let i = 0; i < count; i++) {
                const index = closed ? (offset + i * direction + count) % count : direction === 1 ? i : count - 1 - i;
                const a = drawn[i], b = samples[index];
                error += (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
            }
            best = Math.min(best,error);
        }
    }
    return Math.sqrt(best / count);
}

function straightRuneStroke(points) {
    if (points.length < 2) return null;
    const from = points[0], to = points.at(-1);
    const dx = to.x - from.x, dy = to.y - from.y;
    const distance = Math.hypot(dx,dy);
    if (distance < 15 || distance / pathLength(points) < .85) return null;
    const degrees = Math.atan2(Math.abs(dy),Math.abs(dx)) * 180 / Math.PI;
    const axis = degrees <= 25 ? 'horizontal' : degrees >= 65 ? 'vertical' : 'diagonal';
    return {from,dx,dy,axis};
}

function crossesForPlus(first, second) {
    const a = straightRuneStroke(first), b = straightRuneStroke(second);
    if (!a || !b || a.axis === b.axis || a.axis === 'diagonal' || b.axis === 'diagonal') return false;
    const determinant = a.dx * b.dy - a.dy * b.dx;
    const x = b.from.x - a.from.x, y = b.from.y - a.from.y;
    const alongA = (x * b.dy - y * b.dx) / determinant;
    const alongB = (x * a.dy - y * a.dx) / determinant;
    return alongA > .12 && alongA < .88 && alongB > .12 && alongB < .88;
}

function simplifyRunePath(points,epsilon){
 if(points.length<=2)return points;
 const a=points[0],b=points.at(-1),dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
 let best=0,index=0;
 for(let i=1;i<points.length-1;i++){
  const p=points[i],t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den)):0;
  const d=Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
  if(d>best){best=d;index=i;}
 }
 if(best<=epsilon)return [a,b];
 return [...simplifyRunePath(points.slice(0,index+1),epsilon).slice(0,-1),...simplifyRunePath(points.slice(index),epsilon)];
}
function polygonRune(points){
 const bounds=runeBounds(points),size=Math.max(bounds.width,bounds.height),length=pathLength(points);
 if(size<15||Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)>size*.32)return null;
 let vertices=simplifyRunePath(points,size*.045);
 if(Math.hypot(vertices[0].x-vertices.at(-1).x,vertices[0].y-vertices.at(-1).y)<size*.32)vertices.pop();
 let changed=true;
 while(changed&&vertices.length>3){
  changed=false;
  for(let i=0;i<vertices.length;i++){
   const a=vertices[(i+vertices.length-1)%vertices.length],b=vertices[i],d=vertices[(i+1)%vertices.length];
   const ux=b.x-a.x,uy=b.y-a.y,vx=d.x-b.x,vy=d.y-b.y;
   if((ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy)||1)>.84){vertices.splice(i,1);changed=true;break;}
  }
 }
 const edges=vertices.map((p,i)=>Math.hypot(p.x-vertices[(i+1)%vertices.length].x,p.y-vertices[(i+1)%vertices.length].y));
 const perimeter=edges.reduce((n,x)=>n+x,0);
 if(Math.min(...edges)<size*.25||perimeter/length<.88)return null;
 if(vertices.length===3)return 'TRIANGLE';
 if(vertices.length===4){
  const right=vertices.every((p,i)=>{
   const a=vertices[(i+3)%4],b=vertices[(i+1)%4];
   return Math.abs(((a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y))/(Math.hypot(a.x-p.x,a.y-p.y)*Math.hypot(b.x-p.x,b.y-p.y)))<.45;
  });
  if(right)return 'SQUARE';
 }
 return null;
}
function joinRuneStrokes(strokes){
 let best=null,bestGap=Infinity;
 for(let start=0;start<strokes.length;start++)for(const reverse of [false,true]){
  let joined=reverse?[...strokes[start]].reverse():[...strokes[start]],remaining=strokes.filter((_,i)=>i!==start),gaps=0;
  while(remaining.length){
   let nearest=Infinity,index=0,flip=false;const last=joined.at(-1);
   remaining.forEach((stroke,i)=>{for(const rev of [false,true]){const p=rev?stroke.at(-1):stroke[0],d=Math.hypot(last.x-p.x,last.y-p.y);if(d<nearest){nearest=d;index=i;flip=rev;}}});
   const next=remaining.splice(index,1)[0];joined.push(...(flip?[...next].reverse():next));gaps+=nearest;
  }
  if(gaps<bestGap){best=joined;bestGap=gaps;}
 }
 const bounds=runeBounds(best),size=Math.max(bounds.width,bounds.height);
 return bestGap<=size*.32?best:null;
}
function recognizeRune(strokes, available) {
    if(strokes.length===2&&available.includes('PLUS')&&crossesForPlus(...strokes))return 'PLUS';
    if(strokes.length>4)return null;
    const points=strokes.length>1?joinRuneStrokes(strokes):strokes[0];
    if (!points || points.length < 2 || pathLength(points) < 15) return null;
    const straight = straightRuneStroke(points);
    if (straight) {
        if (straight.axis === 'horizontal' && available.includes('LINE')) return 'LINE';
        if (straight.axis === 'diagonal' && available.includes('SLASH')) return 'SLASH';
        return null;
    }
    const {width,height} = runeBounds(points);
    const size = Math.max(width,height);
    if (size < 14 || Math.min(width,height) < size * .22) return null;
    const polygon=polygonRune(points);
    if(polygon)return available.includes(polygon)?polygon:null;
    const a = points[0], b = points.at(-1);
    const gap = Math.hypot(a.x - b.x,a.y - b.y) / size;
    const open = gap >= .24 ? normalizedRune(points,false) : null;
    const closed = gap <= .43 ? normalizedRune(points,true) : null;
    let best = .16;
    let recognized = null;
    const openVariants=open?[open]:[];
    if(open){
     const bounds=runeBounds(points),cx=bounds.left+bounds.width/2,cy=bounds.top+bounds.height/2;
     for(const degrees of [-22,-12,12,22]){
      const angle=degrees*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
      openVariants.push(normalizedRune(points.map(p=>({x:(p.x-cx)*cos-(p.y-cy)*sin,y:(p.x-cx)*sin+(p.y-cy)*cos})),false));
     }
    }
    for (const key of available) {
        const template = runeTemplates[key];
        if (!template) continue;
        const samples = template.closed ? closed : open;
        if (!samples) continue;
        const score = template.closed?runeDistance(samples,template):Math.min(...openVariants.map(sample=>runeDistance(sample,template)));
        if (score < best) {
            best = score;
            recognized = key;
        }
    }
    return recognized;
}

function processDrawing() {
    const strokes = allStrokes.length ? allStrokes : [strokePoints];
    const detected = recognizeRune(strokes,getActiveRuneKeys());
    const badge = $('recognizedBadge');
    if (!detected) {
        badge.textContent = 'Rün okunamadı · tekrar çiz';
        flashDrawPad('#ffc5ae');
    } else {
        const rune = RUNES[detected];
        const cast = triggerSpellHit(detected);
        badge.textContent = cast ? `✓ ${rune.name}` : `${rune.glyph} ${rune.name} · hedef yok`;
        flashDrawPad(cast ? rune.color : '#ffc5ae');
    }
    if(run?.mode==='tower'&&detected&&run.tower.feedback)badge.textContent=run.tower.feedback;
    scheduleDrawClear();
    return detected;
}

    function renderEnchantedWizard(cx, cy) {
        const time = performance.now() * 0.005;
        const runCycle = Math.sin(time * 3);
        const bobY = Math.abs(Math.sin(time * 3)) * 4;

        gameCtx.save();
        gameCtx.translate(cx, cy - bobY);

        // Baş Üstündeki Rünik Hare
        gameCtx.save();
        gameCtx.strokeStyle = "rgba(250, 204, 21, 0.5)";
        gameCtx.lineWidth = 1.5;
        gameCtx.beginPath();
        gameCtx.ellipse(0, -38, 16, 5, 0, 0, Math.PI * 2);
        gameCtx.stroke();
        gameCtx.restore();

        // Dalgalanan İpek Pelerin
        const capeWave = Math.sin(time * 4) * 8;
        const capeGrad = gameCtx.createLinearGradient(0, -15, 0, 36);
        capeGrad.addColorStop(0, (profile.skin === "founder" ? "#947143" : profile.skin === "ember" ? "#a84a32" : profile.skin === "moon" ? "#6172b6" : "#215768"));
        capeGrad.addColorStop(1, "#102631");
        gameCtx.fillStyle = capeGrad;
        gameCtx.beginPath();
        gameCtx.moveTo(-12, -15);
        gameCtx.quadraticCurveTo(-26 + capeWave, 10, -20 + capeWave * 1.3, 38);
        gameCtx.lineTo(20 + capeWave * 1.3, 38);
        gameCtx.quadraticCurveTo(26 + capeWave, 10, 12, -15);
        gameCtx.closePath();
        gameCtx.fill();

        // Büyücü Cübbesi
        const robeGrad = gameCtx.createLinearGradient(-10, -20, 10, 35);
        robeGrad.addColorStop(0, "#244352");
        robeGrad.addColorStop(1, "#101e2c");
        gameCtx.fillStyle = robeGrad;
        gameCtx.beginPath();
        gameCtx.moveTo(-10, -20);
        gameCtx.lineTo(10, -20);
        gameCtx.lineTo(15, 35);
        gameCtx.lineTo(-15, 35);
        gameCtx.closePath();
        gameCtx.fill();

        // Altın Kemer
        gameCtx.fillStyle = "#d4af37";
        gameCtx.fillRect(-11, 4, 22, 4);
        gameCtx.fillStyle = "#10b981";
        gameCtx.fillRect(-3, 3, 6, 6);

        // Kukuleta
        gameCtx.fillStyle = "#1e3c4a";
        gameCtx.beginPath();
        gameCtx.arc(0, -24, 11, 0, Math.PI * 2);
        gameCtx.fill();

        // Sivri Şapka
        gameCtx.fillStyle = "#142b39";
        gameCtx.beginPath();
        gameCtx.moveTo(-14, -22);
        gameCtx.lineTo(14, -22);
        gameCtx.lineTo(0, -52);
        gameCtx.closePath();
        gameCtx.fill();
        gameCtx.strokeStyle = "#d4af37";
        gameCtx.lineWidth = 2;
        gameCtx.beginPath();
        gameCtx.ellipse(0, -22, 16, 4, 0, 0, Math.PI * 2);
        gameCtx.stroke();

        // Parlayan Gözler
        gameCtx.fillStyle = "#38bdf8";
        gameCtx.shadowColor = "#38bdf8";
        gameCtx.shadowBlur = 8;
        gameCtx.beginPath();
        gameCtx.arc(-3, -24, 1.8, 0, Math.PI * 2);
        gameCtx.arc(3, -24, 1.8, 0, Math.PI * 2);
        gameCtx.fill();

        // Kristal Asa
        const staffX = 22;
        const staffY = -8 + runCycle * 2;
        gameCtx.save();
        gameCtx.strokeStyle = "#78350f";
        gameCtx.lineWidth = 3.5;
        gameCtx.beginPath();
        gameCtx.moveTo(staffX, staffY + 36);
        gameCtx.lineTo(staffX, staffY - 26);
        gameCtx.stroke();
        gameCtx.strokeStyle = "#d4af37";
        gameCtx.lineWidth = 2;
        gameCtx.beginPath();
        gameCtx.arc(staffX, staffY - 26, 7, Math.PI, 0);
        gameCtx.stroke();

        // Turkuaz Büyü Kristali
        const orbPulse = 6 + Math.sin(time * 6) * 1.5;
        gameCtx.fillStyle = "#38bdf8";
        gameCtx.shadowColor = "#00f0ff";
        gameCtx.shadowBlur = 18;
        gameCtx.beginPath();
        gameCtx.arc(staffX, staffY - 32, orbPulse, 0, Math.PI * 2);
        gameCtx.fill();
        gameCtx.fillStyle = "#ffffff";
        gameCtx.beginPath();
        gameCtx.arc(staffX, staffY - 32, orbPulse * 0.45, 0, Math.PI * 2);
        gameCtx.fill();
        gameCtx.restore();

        gameCtx.restore();
    }

