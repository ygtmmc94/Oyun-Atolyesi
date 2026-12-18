// Adapted from the user supplied Mistik Rün Koşusu source.
    function pathLength(pts) {
        let d = 0;
        for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        return d;
    }

    // Çizimi eşit aralıklı 32 noktaya dönüştürerek hızdan bağımsız hale getirme
    function resamplePoints(pts, n = 32) {
        const totalLen = pathLength(pts);
        if (totalLen === 0 || pts.length < 2) return pts;
        const interval = totalLen / (n - 1);
        const resampled = [{ x: pts[0].x, y: pts[0].y }];
        let distCovered = 0;

        for (let i = 1; i < pts.length; i++) {
            const segDist = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
            if (distCovered + segDist >= interval) {
                const t = (interval - distCovered) / (segDist || 1);
                const nx = pts[i - 1].x + t * (pts[i].x - pts[i - 1].x);
                const ny = pts[i - 1].y + t * (pts[i].y - pts[i - 1].y);
                resampled.push({ x: nx, y: ny });
                pts.splice(i, 0, { x: nx, y: ny });
                distCovered = 0;
            } else {
                distCovered += segDist;
            }
            if (resampled.length >= n) break;
        }
        while (resampled.length < n) resampled.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
        return resampled;
    }

    function processDrawing() {
        if (strokePoints.length < 4) {
            clearDrawPad();
            return;
        }

        // RÜN MODU: 32 Noktalı Normalizasyon ve Geometrik Puanlama Motoru
        const pts = resamplePoints(strokePoints.map(p => ({...p})), 32);
        const N = pts.length;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        let cx = 0, cy = 0;
        for (const p of pts) {
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
            cx += p.x; cy += p.y;
        }
        cx /= N; cy /= N;

        const w = Math.max(1, maxX - minX);
        const h = Math.max(1, maxY - minY);
        const aspect = w / h;
        const distSE = Math.hypot(pts[N - 1].x - pts[0].x, pts[N - 1].y - pts[0].y);
        const maxDim = Math.max(w, h);
        const closure = distSE / maxDim;
        const totalPath = pathLength(pts);
        const straightness = distSE / (totalPath || 1);

        let sweep = 0;
        let radSum = 0;
        const rads = [];
        for (let i = 0; i < N; i++) {
            const r = Math.hypot(pts[i].x - cx, pts[i].y - cy);
            rads.push(r);
            radSum += r;
            if (i > 0) {
                const a1 = Math.atan2(pts[i - 1].y - cy, pts[i - 1].x - cx);
                const a2 = Math.atan2(pts[i].y - cy, pts[i].x - cx);
                let diff = a2 - a1;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                sweep += diff;
            }
        }
        const avgR = radSum / N;
        let rVariance = 0;
        for (const r of rads) rVariance += Math.abs(r - avgR);
        const normRadVar = rVariance / (N * (avgR || 1));
        const absSweep = Math.abs(sweep);

        let apexIdx = 0, dipIdx = 0;
        let minPy = Infinity, maxPy = -Infinity;
        for (let i = 0; i < N; i++) {
            if (pts[i].y < minPy) { minPy = pts[i].y; apexIdx = i; }
            if (pts[i].y > maxPy) { maxPy = pts[i].y; dipIdx = i; }
        }

        const corners = [
            { x: minX, y: minY }, { x: maxX, y: minY },
            { x: maxX, y: maxY }, { x: minX, y: maxY }
        ];
        let cornerHits = 0;
        for (const c of corners) {
            let minD = Infinity;
            for (const p of pts) {
                const d = Math.hypot(p.x - c.x, p.y - c.y);
                if (d < minD) minD = d;
            }
            if (minD < maxDim * 0.13) cornerHits++;
        }

        const oncoming = obstacles.find(o => !o.dead) || (activeBoss ? { rune: activeBoss.currentSeal } : null);
        const targetRune = oncoming ? oncoming.rune : null;
        const availableRunes = getActiveRuneKeys();

        const scores = {};
        availableRunes.forEach(r => { scores[r] = 0; });

        // 1. KUTSAL IŞIK HAÇI (✝️ / PLUS)
        if (scores.PLUS !== undefined) {
            if (allStrokes.length >= 2) {
                const s1 = allStrokes[0];
                const s2 = allStrokes[1];
                const s1w = Math.max(...s1.map(p => p.x)) - Math.min(...s1.map(p => p.x));
                const s1h = Math.max(...s1.map(p => p.y)) - Math.min(...s1.map(p => p.y));
                const s2w = Math.max(...s2.map(p => p.x)) - Math.min(...s2.map(p => p.x));
                const s2h = Math.max(...s2.map(p => p.y)) - Math.min(...s2.map(p => p.y));
                if ((s1w > s1h && s2h > s2w) || (s1h > s1w && s2w > s2h)) scores.PLUS += 85;
                else scores.PLUS += 55;
            } else if (distSE < maxDim * 0.4 && absSweep < 3.2) {
                scores.PLUS += 35;
            }
        }

        // 2. GÜNEŞ MÜHRÜ (⭕ / CIRCLE)
        if (scores.CIRCLE !== undefined && allStrokes.length <= 1) {
            if (closure < 0.65 || absSweep > 3.0) scores.CIRCLE += 45;
            if (normRadVar < 0.28) scores.CIRCLE += 35;
            if (aspect > 0.65 && aspect < 1.55) scores.CIRCLE += 20;
            if (cornerHits <= 2) scores.CIRCLE += 15;
            // A closed path touching 3+ box corners is stronger evidence of a polygon.
            if (cornerHits >= 3 && closure < 0.6) scores.CIRCLE -= 35;
            if (closure > 0.75) scores.CIRCLE -= 55;
        }

        // 3. TOPRAK RÜNÜ (□ / SQUARE)
        if (scores.SQUARE !== undefined && allStrokes.length <= 1) {
            if (closure < 0.60 || absSweep > 2.8) scores.SQUARE += 35;
            if (aspect > 0.65 && aspect < 1.50) scores.SQUARE += 25;
            if (cornerHits >= 3) scores.SQUARE += 40;
            else if (cornerHits === 2) scores.SQUARE += 20;
            if (closure > 0.75) scores.SQUARE -= 50;
        }

        // 4. ATEŞ RÜNÜ (△ / TRIANGLE)
        if (scores.TRIANGLE !== undefined && allStrokes.length <= 1) {
            const startsLow = pts[0].y > minY + h * 0.35;
            const endsLow = pts[N - 1].y > minY + h * 0.35;
            const apexMid = apexIdx > N * 0.20 && apexIdx < N * 0.80;
            if (startsLow && endsLow && apexMid && pts[apexIdx].y < minY + h * 0.30) scores.TRIANGLE += 80;
            if (closure < 0.45 && cornerHits <= 3) {
                const topPts = pts.filter(p => p.y < minY + h * 0.4);
                const botPts = pts.filter(p => p.y > maxY - h * 0.4);
                const topW = topPts.length ? Math.max(...topPts.map(p => p.x)) - Math.min(...topPts.map(p => p.x)) : 0;
                const botW = botPts.length ? Math.max(...botPts.map(p => p.x)) - Math.min(...botPts.map(p => p.x)) : 1;
                if (topW < botW * 0.55) scores.TRIANGLE += 60;
            }
        }

        // 5. YILDIRIM PENÇESİ (⚡ / V_SHAPE)
        if (scores.V_SHAPE !== undefined && allStrokes.length <= 1 && closure > 0.35) {
            const startsHigh = pts[0].y < minY + h * 0.65;
            const endsHigh = pts[N - 1].y < minY + h * 0.65;
            const dipMid = dipIdx > N * 0.20 && dipIdx < N * 0.80;
            if (startsHigh && endsHigh && dipMid && pts[dipIdx].y > maxY - h * 0.35) scores.V_SHAPE += 85;
        }

        // 6. RÜZGAR KESİSİ (― / LINE)
        if (scores.LINE !== undefined && allStrokes.length <= 1) {
            if (aspect > 1.8 && straightness > 0.72) scores.LINE += 85;
            if (aspect > 2.5) scores.LINE += 30;
        }

        // 7. ASTRAL KILIÇ (🗡️ / SLASH)
        if (scores.SLASH !== undefined && allStrokes.length <= 1) {
            const angleDeg = Math.abs(Math.atan2(pts[N - 1].y - pts[0].y, pts[N - 1].x - pts[0].x) * 180 / Math.PI);
            if (straightness > 0.75 && ((angleDeg > 22 && angleDeg < 68) || (angleDeg > 112 && angleDeg < 158))) {
                scores.SLASH += 85;
            }
        }

        // 8. KADİM KÖŞE KALKANI (📐 / L_SHAPE)
        if (scores.L_SHAPE !== undefined && allStrokes.length <= 1 && closure > 0.35) {
            const startsTop = pts[0].y < minY + h * 0.50 && pts[0].x < minX + w * 0.65;
            const endsRight = pts[N - 1].x > minX + w * 0.45 && pts[N - 1].y > maxY - h * 0.50;
            const noTopRight = !pts.some(p => p.x > maxX - w * 0.30 && p.y < minY + h * 0.40);
            if (startsTop && endsRight && noTopRight) scores.L_SHAPE += 80;
            const startsBot = pts[0].x > minX + w * 0.45 && pts[0].y > maxY - h * 0.50;
            const endsTop = pts[N - 1].y < minY + h * 0.50 && pts[N - 1].x < minX + w * 0.65;
            if (startsBot && endsTop && noTopRight) scores.L_SHAPE += 75;
        }

        // 9. KADİM ZAMAN RÜNÜ (Ƶ / Z_SHAPE)
        if (scores.Z_SHAPE !== undefined && allStrokes.length <= 1 && closure > 0.25) {
            const hasTopRight = pts.slice(0, Math.floor(N * 0.65)).some(p => p.x > maxX - w * 0.35 && p.y < minY + h * 0.50);
            const hasBottomLeft = pts.slice(Math.floor(N * 0.35)).some(p => p.x < minX + w * 0.45 && p.y > maxY - h * 0.50);
            const startsLeft = pts[0].x < minX + w * 0.55;
            const endsRight = pts[N - 1].x > minX + w * 0.45;
            if (hasTopRight && hasBottomLeft && startsLeft && endsRight) scores.Z_SHAPE += 85;
        }

        // 10. HİLAL AY BÜYÜSÜ (🌙 / CRESCENT)
        if (scores.CRESCENT !== undefined && allStrokes.length <= 1 && closure > 0.35) {
            const midPts = pts.slice(Math.floor(N * 0.25), Math.floor(N * 0.75));
            const midMinX = Math.min(...midPts.map(p => p.x));
            const endsOnRight = pts[0].x > minX + w * 0.35 && pts[N - 1].x > minX + w * 0.35;
            const bulgesLeft = midMinX < minX + w * 0.35;
            if (endsOnRight && bulgesLeft && absSweep > 1.8) scores.CRESCENT += 80;
        }

        // 11. YILAN LANETİ (🐍 / SERPENT)
        if (scores.SERPENT !== undefined && allStrokes.length <= 1 && closure > 0.38) {
            const startsRight = pts[0].x > minX + w * 0.30;
            const endsLeft = pts[N - 1].x < minX + w * 0.70;
            if (startsRight && endsLeft && absSweep > 1.8) scores.SERPENT += 80;
        }

        // Original geometric recognition and intention bias retained from supplied source.
        // OYUNCU NİYET DESTEĞİ (INTENTION BIAS)
        if (targetRune && scores[targetRune] !== undefined) {
            if (scores[targetRune] > 20) scores[targetRune] += 38;
        }
        for (const o of obstacles) {
            if (!o.dead && scores[o.rune] !== undefined && scores[o.rune] > 25) {
                scores[o.rune] += 18;
            }
        }

        let detected = null;
        let maxScore = 32;
        for (const key of availableRunes) {
            if (scores[key] > maxScore) {
                maxScore = scores[key];
                detected = key;
            }
        }

        if (!detected) { document.getElementById("recognizedBadge").textContent = "Rün okunamadı · bir kez daha dene"; }
        if (detected && RUNES[detected]) {
            document.getElementById('recognizedBadge').textContent = RUNES[detected].glyph + " " + RUNES[detected].name;
            flashDrawPad(RUNES[detected].color);
            triggerSpellHit(detected);
        }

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

