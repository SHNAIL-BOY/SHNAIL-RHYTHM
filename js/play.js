const $ = id => document.getElementById(id);
const laneNames = ['left', 'up', 'diamond', 'down', 'right'];
const keyToLane = {
    ArrowLeft: 0,
    ArrowUp: 1,
    Space: 2,
    ArrowDown: 3,
    ArrowRight: 4,
    'a': 0,
    'w': 1,
    ' ': 2,
    's': 3,
    'd': 4
};
const noteImages = [],
    receptorImages = [];
for (let i = 0; i < 5; i++) {
    const n = new Image();
    n.src = `assets/sprites/notes/${laneNames[i]}.png`;
    noteImages.push(n);
    const r = new Image();
    r.src = `assets/sprites/receptors/${laneNames[i]}.png`;
    receptorImages.push(r);
}
const canvas = $('stage'),
    ctx = canvas.getContext('2d');
let state = null,
    raf = 0,
    lastFrame = 0,
    countdownTimer = null,
    keysDown = new Set();
const W = 1200,
    H = 760,
    TARGET = 650,
    LANES = [145, 372, 600, 828, 1055];

export function startGame({
    song,
    audio,
    onResults,
    onToast
}) {
    cancelAnimationFrame(raf);
    clearInterval(countdownTimer);
    keysDown.clear();
    state = {
        song,
        audio,
        onResults,
        onToast,
        active: false,
        paused: false,
        finished: false,
        notes: song.notes.map(n => ({
            ...n,
            hit: false,
            missed: false
        })),
        score: 0,
        combo: 0,
        maxCombo: 0,
        perfect: 0,
        good: 0,
        miss: 0,
        judged: 0,
        offset: 0,
        startAt: 0,
        held: new Set(),
        lastJudge: '',
        particles: [],
        startWall: 0
    };
    $('score').textContent = '0000000';
    $('combo').textContent = '0';
    $('accuracy').textContent = '100.0%';
    $('progress-fill').style.width = '0%';
    $('judgement').className = 'judgement';
    $('pause-overlay').classList.add('hidden');
    $('start-overlay').classList.remove('hidden');
    audio.currentTime = 0;
    audio.muted = true;
    audio.play().catch(() => {
        onToast('Tap the screen to enable audio.');
    });
    let count = 3;
    $('start-overlay').querySelector('.start-ring').textContent = count;
    countdownTimer = setInterval(() => {
        count--;
        if (count > 0) {
            $('start-overlay').querySelector('.start-ring').textContent = count;
        } else {
            clearInterval(countdownTimer);
            $('start-overlay').querySelector('.start-ring').textContent = 'GO';
            audio.currentTime = 0;
            audio.muted = false;
            state.active = true;
            state.startWall = performance.now();
            setTimeout(() => {
                if (state) $('start-overlay').classList.add('hidden');
            }, 350);
        }
    }, 1000);
    lastFrame = performance.now();
    raf = requestAnimationFrame(loop);
}

function currentTime() {
    return state?.audio.currentTime || 0;
}

function loop(now) {
    if (!state || state.finished) return;
    const dt = Math.min(.04, (now - lastFrame) / 1000);
    lastFrame = now;
    if (state.active && !state.paused) {
        update(dt);
        draw(now);
    } else if (!state.paused) {
        draw(now);
    }
    raf = requestAnimationFrame(loop);
}

function update(dt) {
    const t = currentTime();
    for (const note of state.notes) {
        if (!note.hit && !note.missed && t - note.t > .19) {
            note.missed = true;
            judge('MISS', note.l);
            state.combo = 0;
            state.miss++;
            state.judged++;
        }
    }
    $('score').textContent = String(state.score).padStart(7, '0');
    $('combo').textContent = state.combo;
    const acc = state.judged ? ((state.perfect + state.good * .72) / state.judged) * 100 : 100;
    $('accuracy').textContent = acc.toFixed(1) + '%';
    $('progress-fill').style.width = Math.min(100, t / state.song.duration * 100) + '%';
    $('time-label').textContent = `${formatTime(t)} / ${formatTime(state.song.duration)}`;
    if (t >= state.song.duration || state.audio.ended) {
        finish();
    }
}

function formatTime(s) {
    let n = Math.max(0, Math.floor(s));
    return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
}

function draw(now) {
    const t = currentTime();
    ctx.clearRect(0, 0, W, H);
    // Five subtly separated lanes and the note highway.
    for (let i = 0; i < 5; i++) {
        const x = LANES[i];
        ctx.fillStyle = i === 2 ? 'rgba(155,165,185,.045)' : 'rgba(80,110,150,.035)';
        ctx.fillRect(x - 104, 0, 208, H);
        ctx.strokeStyle = 'rgba(110,145,190,.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 104, 0);
        ctx.lineTo(x - 104, H);
        ctx.moveTo(x + 104, 0);
        ctx.lineTo(x + 104, H);
        ctx.stroke();
    }
    // Background beat pulse, intentionally restrained so notes remain clear.
    const pulse = state.active ? Math.max(0, 1 - (t * 2 % 1)) * .08 : 0;
    ctx.fillStyle = `rgba(18,150,255,${pulse})`;
    ctx.fillRect(0, 0, W, H);
    const bpmScale = Math.max(0.65, Math.min(1.65, (Number(state.song.bpm) || 120) / 120));
    const speed = (330 + Math.min(150, t / state.song.duration * 150)) * bpmScale; // faster songs scroll faster in proportion to their BPM
    for (const note of state.notes) {
        if (note.hit || note.missed) continue;
        const delta = note.t - t;
        const y = TARGET - delta * speed;
        if (y < -100 || y > H + 100) continue;
        const x = LANES[note.l];
        if (note.h > 0) {
            const len = note.h / 1000 * speed;
            ctx.save();
            ctx.shadowColor = note.l === 0 || note.l === 4 ? '#ff263e' : '#08baff';
            ctx.shadowBlur = 14;
            const grad = ctx.createLinearGradient(0, y - len, 0, y);
            grad.addColorStop(0, 'rgba(255,255,255,.08)');
            grad.addColorStop(1, note.l === 0 || note.l === 4 ? 'rgba(255,40,65,.78)' : 'rgba(0,165,255,.8)');
            ctx.fillStyle = grad;
            ctx.fillRect(x - 15, y - len + 8, 30, len);
            ctx.restore();
        }
        const img = noteImages[note.l];
        if (img.complete && img.naturalWidth) {
            ctx.save();
            ctx.shadowColor = note.l === 0 || note.l === 4 ? '#ff263e' : '#0bbcff';
            ctx.shadowBlur = 16;
            ctx.drawImage(img, x - 43, y - 43, 86, 86);
            ctx.restore();
        }
    }
    // Grey receptor gems are the targets; glow when the matching key is held.
    for (let i = 0; i < 5; i++) {
        const x = LANES[i],
            img = receptorImages[i],
            pressed = keysDown.has(i);
        ctx.save();
        if (pressed) {
            ctx.shadowColor = i === 0 || i === 4 ? '#ff324b' : '#16caff';
            ctx.shadowBlur = 25;
        }
        if (img.complete && img.naturalWidth) ctx.drawImage(img, x - 49, TARGET - 49, 98, 98);
        if (pressed) {
            ctx.globalAlpha = .22;
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(x, TARGET, 45, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
    // Judge line and tiny travelling sparks
    ctx.strokeStyle = 'rgba(45,190,255,.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, TARGET + 54);
    ctx.lineTo(W - 30, TARGET + 54);
    ctx.stroke();
}

function keyDown(e) {
    if (!state || state.finished) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        state.paused ? resumeGame() : pauseGame();
        return;
    }
    const lane = keyToLane[e.code] ?? keyToLane[e.key];
    if (lane === undefined) return;
    e.preventDefault();
    if (keysDown.has(lane) || !state.active || state.paused) return;
    keysDown.add(lane);
    hitLane(lane);
}

function keyUp(e) {
    const lane = keyToLane[e.code] ?? keyToLane[e.key];
    if (lane !== undefined) keysDown.delete(lane);
}

function hitLane(lane) {
    const t = currentTime();
    let candidate = null,
        best = .2;
    for (const n of state.notes) {
        if (n.hit || n.missed || n.l !== lane) continue;
        const d = Math.abs(n.t - t);
        if (d < best) {
            best = d;
            candidate = n;
        }
    }
    if (!candidate) {
        return;
    }
    candidate.hit = true;
    if (best <= .075) {
        judge('PERFECT', lane);
        state.score += 1000;
        state.perfect++;
    } else {
        judge('GOOD', lane);
        state.score += 650;
        state.good++;
    }
    state.combo++;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.judged++;
    $('score').textContent = String(state.score).padStart(7, '0');
    $('combo').textContent = state.combo;
}

function judge(label, lane) {
    const el = $('judgement');
    el.textContent = label;
    el.style.color = label === 'MISS' ? '#ff4b61' : label === 'PERFECT' ? '#23d9ff' : '#e4ecff';
    el.className = 'judgement';
    void el.offsetWidth;
    el.classList.add('show');
    $('hit-flash').style.opacity = label === 'MISS' ? .08 : .6;
    setTimeout(() => $('hit-flash').style.opacity = 0, 90);
}

function finish() {
    if (!state || state.finished) return;
    state.finished = true;
    state.audio.pause();
    cancelAnimationFrame(raf);
    const accuracy = state.judged ? ((state.perfect + state.good * .72) / state.judged) * 100 : 100;
    state.onResults({
        score: state.score,
        accuracy,
        perfect: state.perfect,
        good: state.good,
        miss: state.miss,
        maxCombo: state.maxCombo
    });
}
export function pauseGame() {
    if (!state || state.paused || !state.active) return;
    state.paused = true;
    state.audio.pause();
    $('pause-overlay').classList.remove('hidden');
}
export function resumeGame() {
    if (!state || !state.paused) return;
    state.paused = false;
    state.audio.play().catch(() => {});
    $('pause-overlay').classList.add('hidden');
    lastFrame = performance.now();
}
export function restartGame() {
    if (!state) return;
    const {
        song,
        audio,
        onResults,
        onToast
    } = state;
    startGame({
        song,
        audio,
        onResults,
        onToast
    });
}
export function stopGame() {
    if (!state) return;
    state.audio.pause();
    state.audio.currentTime = 0;
    state.finished = true;
    state = null;
    cancelAnimationFrame(raf);
    clearInterval(countdownTimer);
}
window.addEventListener('keydown', keyDown);
window.addEventListener('keyup', keyUp);
window.addEventListener('blur', () => {
    if (state?.active && !state.paused) pauseGame();
});
