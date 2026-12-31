/* ═══════════════════════════════════════════
   Daily Spark (QPD) — Static Edition
   Ported from question-per-day for GitHub Pages
   ═══════════════════════════════════════════ */
(function () {
    'use strict';

    const KEYS = {
        challenges: 'ds_qpd_challenges_v1',
        users: 'ds_qpd_users_v1',
        activeUser: 'ds_qpd_active_user_v1',
        theme: 'nk_theme',
    };

    const BADGE_DEFS = [
        { id: 'first_spark', name: 'First Spark', icon: '⚡', desc: 'Solved your first daily challenge' },
        { id: 'consistent_thinker', name: 'Consistent Thinker', icon: '🔥', desc: 'Maintained a 3-day streak' },
        { id: 'grandmaster', name: 'Grandmaster', icon: '🏆', desc: 'Solved 100 challenges' },
    ];

    /* Seeded from /Users/nikhil/github/question-per-day (dev.db + prisma/seed.js) */
    const DEFAULT_CHALLENGES = [
        {
            id: 'seed-rewound',
            question: "In a certain house, a detective finds a body. The man was shot. The detective finds a cassette recorder. He presses play and hears: 'I have no reason to live anymore. I am going to end it all.' Then a gunshot is heard. The detective immediately knows it was murder. Why?",
            answer: 'Rewound',
            aliases: ['it was rewound', 'someone rewound it', 'the tape was rewound', 'tape was rewound', 'rewind'],
            explanation: "If the man had shot himself while recording, he wouldn't have been able to rewind the tape after he was dead. The detective knew someone else must have rewound it.",
            difficulty: 'Medium',
            topic: 'Lateral Thinking',
            publishedAt: '2026-01-17',
        },
        {
            id: 'cmklwc8rk0000a7v3eje6l8ty',
            question: 'What has keys but no locks, space but no room, and allows you to enter but never leave?',
            answer: 'Keyboard',
            aliases: ['computer keyboard'],
            explanation: "A keyboard has keys (letters/numbers) and a space bar. You use the 'Enter' key to input data, but it's not a physical room you can leave.",
            difficulty: 'Easy',
            topic: 'Logic',
            publishedAt: '2026-01-18',
        },
        {
            id: 'seed-echo',
            question: 'I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?',
            answer: 'Echo',
            aliases: ['an echo'],
            explanation: "An echo is a sound that is repeated because the sound waves are reflected back from a surface. It 'speaks' by reflecting sound and 'hears' by receiving it, requiring no physical body.",
            difficulty: 'Easy',
            topic: 'Riddle',
            publishedAt: '2026-01-19',
        },
        {
            id: 'cmkngihyb001manv37tmarz8k',
            question: 'People make me, save me, change me, raise me. What am I?',
            answer: 'Money',
            aliases: ['cash', 'dollars'],
            explanation: 'You make money in your job, you save money at work or in a bank, you change money for smaller bills, and you raise money at a fundraiser.',
            difficulty: 'Medium',
            topic: 'Logic',
            publishedAt: '2026-01-20',
        },
        {
            id: 'cmkov86ya0001ccv3b3ygvt98',
            question: 'I have no feet, no hands, and no wings, but I climb to the sky. What am I?',
            answer: 'Smoke',
            aliases: [],
            explanation: 'Smoke has no limbs or wings, yet warm smoke rises upward into the sky.',
            difficulty: 'Medium',
            topic: 'Logic',
            publishedAt: '2026-01-21',
        },
    ];

    /* ── State ── */
    let currentRoute = 'home';
    let lbMetric = 'streak';
    let timerInterval = null;
    let timerSeconds = 0;
    let activeChallengeId = null;
    let modalReturnFocus = null;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ── Storage helpers ── */
    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            return JSON.parse(raw);
        } catch (e) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    }

    function getChallenges() {
        const stored = readJSON(KEYS.challenges, null);
        if (Array.isArray(stored) && stored.length > 0) return stored;
        const seeded = DEFAULT_CHALLENGES.map((c) => ({ ...c }));
        writeJSON(KEYS.challenges, seeded);
        return seeded;
    }

    function saveChallenges(list) {
        writeJSON(KEYS.challenges, list);
    }

    function getUsers() {
        const stored = readJSON(KEYS.users, null);
        return Array.isArray(stored) ? stored : [];
    }

    function saveUsers(list) {
        writeJSON(KEYS.users, list);
    }

    function getActiveUser() {
        let name = '';
        try { name = localStorage.getItem(KEYS.activeUser) || ''; } catch (e) { name = ''; }
        if (!name) return null;
        return getUsers().find((u) => u.nickname.toLowerCase() === name.toLowerCase()) || null;
    }

    function setActiveUser(nickname) {
        try {
            if (nickname) localStorage.setItem(KEYS.activeUser, nickname);
            else localStorage.removeItem(KEYS.activeUser);
        } catch (e) { /* ignore */ }
    }

    /* ── PST Date Helpers ── */
    function getPSTDateString(date = new Date()) {
        return date.toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
    }

    function shiftDateString(dateStr, days) {
        const d = new Date(dateStr + 'T12:00:00Z');
        d.setUTCDate(d.getUTCDate() + days);
        return d.toISOString().slice(0, 10);
    }

    function formatPST(dateStr) {
        if (!dateStr) return '';
        const clean = String(dateStr).slice(0, 10);
        const d = new Date(clean + 'T00:00:00Z');
        return d.toLocaleDateString('en-US', {
            timeZone: 'UTC',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    }

    function getCountdownToMidnightPST() {
        const now = new Date();
        const pstNowStr = now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' });
        const pstNow = new Date(pstNowStr);
        const tomorrow = new Date(pstNow);
        tomorrow.setHours(24, 0, 0, 0);
        const diff = Math.max(0, Math.floor((tomorrow - pstNow) / 1000));
        const h = String(Math.floor(diff / 3600)).padStart(2, '0');
        const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
        const s = String(diff % 60).padStart(2, '0');
        return `${h}:${m}:${s}`;
    }

    function hashString(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function getTodayChallenge() {
        const today = getPSTDateString();
        const all = getChallenges().slice().sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
        if (all.length === 0) return null;

        const exact = all.find((c) => c.publishedAt === today);
        if (exact) return { challenge: exact, isClassic: false, dateKey: today };

        const past = all.filter((c) => c.publishedAt < today);
        const pool = past.length > 0 ? past : all;
        const idx = hashString(today) % pool.length;
        return { challenge: pool[idx], isClassic: true, dateKey: today };
    }

    /* ── Matching & formatting ── */
    function normalize(str) {
        return String(str || '')
            .trim()
            .toLowerCase()
            .replace(/^(a|an|the)\s+/i, '')
            .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()'"?]/g, '')
            .replace(/\s+/g, ' ');
    }

    function isCorrectAnswer(challenge, guess) {
        const g = normalize(guess);
        if (!g) return false;
        if (g === normalize(challenge.answer)) return true;
        if (Array.isArray(challenge.aliases)) {
            return challenge.aliases.some((alias) => normalize(alias) === g);
        }
        return false;
    }

    function formatTime(seconds) {
        const total = Math.max(0, Math.round(seconds || 0));
        const m = Math.floor(total / 60);
        const s = total % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function diffClass(diff) {
        const d = String(diff || '').toLowerCase();
        if (d === 'easy') return 'easy';
        if (d === 'hard') return 'hard';
        return 'medium';
    }

    function getSubmission(user, challengeId, dateKey) {
        if (!user || !Array.isArray(user.submissions)) return null;
        if (dateKey) {
            const keyed = user.submissions.find((s) => s.challengeId === challengeId && s.dateKey === dateKey);
            if (keyed) return keyed;
        }
        return user.submissions.find((s) => s.challengeId === challengeId) || null;
    }

    /* ── Stats & Badges ── */
    function computeStats(user) {
        const subs = Array.isArray(user.submissions) ? user.submissions : [];
        const totalSolved = subs.length;
        const correctAnswers = subs.filter((s) => s.isCorrect).length;
        const totalSolveTime = subs.reduce((acc, s) => acc + (Number(s.solvedTime) || 0), 0);
        const accuracy = totalSolved > 0 ? correctAnswers / totalSolved : 0;
        const averageSolveTime = totalSolved > 0 ? totalSolveTime / totalSolved : 0;

        // Compute streaks from unique correct PST dates
        const correctDates = Array.from(
            new Set(subs.filter((s) => s.isCorrect && s.dateKey).map((s) => s.dateKey))
        ).sort();

        let longestStreak = 0;
        let run = 0;
        let prev = null;
        for (const d of correctDates) {
            if (prev && shiftDateString(prev, 1) === d) run += 1;
            else run = 1;
            if (run > longestStreak) longestStreak = run;
            prev = d;
        }

        const today = getPSTDateString();
        const yesterday = shiftDateString(today, -1);
        let currentStreak = 0;
        if (correctDates.length > 0) {
            const last = correctDates[correctDates.length - 1];
            if (last === today || last === yesterday) {
                currentStreak = 1;
                let cursor = last;
                for (let i = correctDates.length - 2; i >= 0; i--) {
                    if (correctDates[i] === shiftDateString(cursor, -1)) {
                        currentStreak += 1;
                        cursor = correctDates[i];
                    } else {
                        break;
                    }
                }
            }
        }

        const badges = [];
        if (totalSolved >= 1) badges.push('first_spark');
        if (longestStreak >= 3) badges.push('consistent_thinker');
        if (totalSolved >= 100) badges.push('grandmaster');

        return { totalSolved, correctAnswers, totalSolveTime, accuracy, averageSolveTime, currentStreak, longestStreak, badges };
    }

    /* ── Toast ── */
    function toast(message, kind) {
        const region = document.getElementById('toast-region');
        if (!region) return;
        const el = document.createElement('div');
        el.className = 'toast' + (kind ? ' ' + kind : '');
        el.textContent = message;
        region.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transition = 'opacity 0.25s ease';
            setTimeout(() => el.remove(), 260);
        }, 3200);
    }

    /* ── Confetti ── */
    function launchConfetti() {
        if (reduceMotion) return;
        const canvas = document.getElementById('confetti-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const colors = ['#38BDF8', '#60A5FA', '#818CF8', '#34D399', '#FBBF24', '#F8FAFC'];
        const particles = Array.from({ length: 120 }, () => ({
            x: canvas.width / 2 + (Math.random() - 0.5) * 120,
            y: canvas.height * 0.45,
            vx: (Math.random() - 0.5) * 14,
            vy: -Math.random() * 14 - 5,
            size: Math.random() * 7 + 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 0.3,
            life: 1,
        }));

        let frame = 0;
        function tick() {
            frame += 1;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            let alive = false;
            for (const p of particles) {
                p.vy += 0.35;
                p.x += p.vx;
                p.y += p.vy;
                p.rot += p.vr;
                p.life -= 0.011;
                if (p.life > 0 && p.y < canvas.height + 40) {
                    alive = true;
                    ctx.save();
                    ctx.globalAlpha = Math.max(0, p.life);
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
                    ctx.restore();
                }
            }
            if (alive && frame < 180) requestAnimationFrame(tick);
            else ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        requestAnimationFrame(tick);
    }

    /* ── Modal ── */
    const modalBackdrop = document.getElementById('modal-backdrop');
    const modalContent = document.getElementById('modal-content');
    const modalCloseBtn = document.getElementById('modal-close');

    function openModal(html) {
        modalReturnFocus = document.activeElement;
        modalContent.innerHTML = html;
        modalBackdrop.hidden = false;
        modalCloseBtn.focus();
    }

    function closeModal() {
        modalBackdrop.hidden = true;
        modalContent.innerHTML = '';
        if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') {
            modalReturnFocus.focus();
        }
    }

    modalCloseBtn.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
        if (e.target === modalBackdrop) closeModal();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modalBackdrop.hidden) closeModal();
    });

    /* ── Timer ── */
    function stopTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function startTimer(displayId) {
        stopTimer();
        timerSeconds = 0;
        const update = () => {
            const el = document.getElementById(displayId);
            if (el) el.textContent = formatTime(timerSeconds);
        };
        update();
        timerInterval = setInterval(() => {
            timerSeconds += 1;
            update();
        }, 1000);
    }

    /* ── Nav user pill ── */
    function updateNavUser() {
        const user = getActiveUser();
        const pill = document.getElementById('user-pill');
        const avatar = document.getElementById('nav-avatar');
        const nameEl = document.getElementById('nav-nickname');
        if (user) {
            pill.hidden = false;
            avatar.textContent = user.nickname.charAt(0).toUpperCase();
            nameEl.textContent = user.nickname;
        } else {
            pill.hidden = true;
        }
    }

    document.getElementById('user-pill').addEventListener('click', () => navigate('profile'));

    /* ── Referral helper ── */
    function getRefParam() {
        try {
            return new URLSearchParams(window.location.search).get('ref') || '';
        } catch (e) {
            return '';
        }
    }

    /* ── User creation / rename / switch ── */
    function createOrSelectUser(rawName, mode) {
        const nickname = String(rawName || '').trim();
        if (nickname.length < 2) {
            toast('Please enter a nickname of at least 2 characters.', 'error');
            return false;
        }
        if (nickname.length > 24) {
            toast('Nickname must be 24 characters or fewer.', 'error');
            return false;
        }

        const users = getUsers();
        const active = getActiveUser();

        if (mode === 'rename' && active) {
            const clash = users.find(
                (u) => u.nickname.toLowerCase() === nickname.toLowerCase() && u.id !== active.id
            );
            if (clash) {
                toast('That nickname is already taken on this device.', 'error');
                return false;
            }
            active.nickname = nickname;
            const idx = users.findIndex((u) => u.id === active.id);
            users[idx] = active;
            saveUsers(users);
            setActiveUser(nickname);
            updateNavUser();
            toast(`Renamed to ${nickname}!`, 'success');
            return true;
        }

        const existing = users.find((u) => u.nickname.toLowerCase() === nickname.toLowerCase());
        if (existing) {
            setActiveUser(existing.nickname);
            updateNavUser();
            toast(`Welcome back, ${existing.nickname}!`, 'success');
            return true;
        }

        const newUser = {
            id: 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            nickname,
            referredBy: getRefParam() || null,
            createdAt: new Date().toISOString(),
            submissions: [],
        };
        users.push(newUser);
        saveUsers(users);
        setActiveUser(nickname);
        updateNavUser();
        toast(`Welcome, ${nickname}!`, 'success');
        return true;
    }

    /* ── Routing ── */
    const VALID_ROUTES = ['home', 'today', 'archive', 'leaderboard', 'profile', 'manage'];

    function parseRouteFromHash() {
        const hash = (window.location.hash || '#home').replace(/^#/, '').split('?')[0].toLowerCase();
        return VALID_ROUTES.includes(hash) ? hash : 'home';
    }

    function navigate(route) {
        if (!VALID_ROUTES.includes(route)) route = 'home';
        if (window.location.hash !== '#' + route) {
            window.location.hash = '#' + route;
        } else {
            renderRoute(route);
        }
    }

    function renderRoute(route) {
        currentRoute = route;
        stopTimer();

        document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
        const activeView = document.getElementById('view-' + route);
        if (activeView) activeView.classList.add('active');

        document.querySelectorAll('.nav-links a').forEach((a) => {
            a.classList.toggle('active', a.dataset.route === route);
        });

        updateNavUser();

        if (route === 'home') renderHome();
        else if (route === 'today') renderToday();
        else if (route === 'archive') renderArchive();
        else if (route === 'leaderboard') renderLeaderboard();
        else if (route === 'profile') renderProfile();
        else if (route === 'manage') renderManage();

        window.scrollTo({ top: 0, behavior: 'auto' });
    }

    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-route]');
        if (link) {
            e.preventDefault();
            navigate(link.dataset.route);
        }
    });

    window.addEventListener('hashchange', () => renderRoute(parseRouteFromHash()));

    /* ── Render: Home ── */
    function renderHome() {
        const el = document.getElementById('home-pulse');
        const todayInfo = getTodayChallenge();
        if (!todayInfo) {
            el.innerHTML = `<div class="empty-state"><h3>No puzzles yet</h3><p>Add your first riddle in Manage Sparks.</p></div>`;
            return;
        }
        const { challenge, isClassic } = todayInfo;
        const user = getActiveUser();
        const sub = getSubmission(user, challenge.id, todayInfo.dateKey);

        el.innerHTML = `
            <div class="pulse-top">
                <span class="pulse-label"><span class="pulse-dot" aria-hidden="true"></span> ${isClassic ? "Today's Classic Spark" : "Today's Pulse"}</span>
                <div class="today-badges">
                    <span class="badge">${esc(challenge.topic)}</span>
                    <span class="badge ${diffClass(challenge.difficulty)}">${esc(challenge.difficulty)}</span>
                    ${sub ? `<span class="badge ${sub.isCorrect ? 'solved' : 'missed'}">${sub.isCorrect ? 'Solved' : 'Attempted'}</span>` : ''}
                </div>
            </div>
            <h2 class="pulse-q">&ldquo;${esc(challenge.question)}&rdquo;</h2>
            <div class="pulse-foot">
                <span>${sub ? `You answered in ${formatTime(sub.solvedTime)}. Check back at midnight PST.` : 'Think you know it? Start the timer and lock in your answer.'}</span>
                <a href="#today" data-route="today" class="btn btn-primary btn-sm">${sub ? 'View Result' : 'Solve Now →'}</a>
            </div>
        `;
    }

    /* ── Render: Today ── */
    function renderToday() {
        const container = document.getElementById('today-container');
        const user = getActiveUser();
        const todayInfo = getTodayChallenge();

        if (!todayInfo) {
            container.innerHTML = `
                <div class="glass card-pad empty-state">
                    <h3>No Sparks available</h3>
                    <p style="margin-bottom:16px">Create a challenge in Manage Sparks to get started.</p>
                    <a href="#manage" data-route="manage" class="btn btn-primary btn-sm">Open Manage Sparks</a>
                </div>`;
            return;
        }

        if (!user) {
            const users = getUsers();
            const ref = getRefParam();
            container.innerHTML = `
                <div class="glass gate-card">
                    <div class="gate-icon" aria-hidden="true">✦</div>
                    <h1 id="today-title">Who's sparking today?</h1>
                    <p>${ref ? `Invited by <strong>${esc(ref)}</strong>! ` : ''}Pick a nickname to track your streak, badges, and solve time on this device.</p>
                    <form id="gate-form" class="form-stack">
                        <input id="gate-nickname" class="field answer-input" type="text" maxlength="24" placeholder="Enter your nickname..." required autofocus>
                        <button type="submit" class="btn btn-primary btn-block">Start Today's Challenge →</button>
                    </form>
                    ${users.length > 0 ? `
                        <div class="existing-players">
                            <small>Or continue as a saved player:</small>
                            <div class="chip-row">
                                ${users.map((u) => `<button type="button" class="chip-btn" data-pick-user="${esc(u.nickname)}">${esc(u.nickname)}</button>`).join('')}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;
            document.getElementById('gate-form').addEventListener('submit', (e) => {
                e.preventDefault();
                const val = document.getElementById('gate-nickname').value;
                if (createOrSelectUser(val, 'create')) renderToday();
            });
            container.querySelectorAll('[data-pick-user]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    setActiveUser(btn.dataset.pickUser);
                    updateNavUser();
                    renderToday();
                });
            });
            return;
        }

        const { challenge, isClassic, dateKey } = todayInfo;
        activeChallengeId = challenge.id;
        const sub = getSubmission(user, challenge.id, dateKey);

        if (!sub) {
            container.innerHTML = `
                <div class="today-meta">
                    <div class="today-badges">
                        <span class="badge">${esc(challenge.topic)}</span>
                        <span class="badge ${diffClass(challenge.difficulty)}">${esc(challenge.difficulty)}</span>
                        ${isClassic ? `<span class="badge">Classic Pick · ${esc(formatPST(dateKey))}</span>` : `<span class="badge">${esc(formatPST(dateKey))}</span>`}
                    </div>
                    <div class="timer-pill" aria-live="off">
                        <span aria-hidden="true">⏱</span>
                        <span id="solve-timer">0:00</span>
                    </div>
                </div>
                <div class="glass challenge-card">
                    <h1 class="challenge-q" id="today-title">${esc(challenge.question)}</h1>
                    <form id="answer-form" class="form-stack">
                        <div>
                            <input id="answer-input" class="field answer-input" type="text" placeholder="Type your answer here..." autocomplete="off" required autofocus>
                            <p class="hint-text">Tip: Articles like "a", "an", "the" and punctuation are ignored.</p>
                        </div>
                        <button type="submit" class="btn btn-primary btn-block">Submit Answer</button>
                    </form>
                </div>
            `;

            startTimer('solve-timer');

            document.getElementById('answer-form').addEventListener('submit', (e) => {
                e.preventDefault();
                const rawAnswer = document.getElementById('answer-input').value.trim();
                if (!rawAnswer) return;
                stopTimer();
                const correct = isCorrectAnswer(challenge, rawAnswer);
                const newSub = {
                    challengeId: challenge.id,
                    dateKey,
                    question: challenge.question,
                    answer: rawAnswer,
                    isCorrect: correct,
                    solvedTime: Math.max(1, timerSeconds),
                    createdAt: new Date().toISOString(),
                };

                const users = getUsers();
                const idx = users.findIndex((u) => u.id === user.id);
                if (idx !== -1) {
                    users[idx].submissions = users[idx].submissions || [];
                    users[idx].submissions.unshift(newSub);
                    saveUsers(users);
                }

                if (correct) {
                    launchConfetti();
                    toast("Correct! You're a spark!", 'success');
                } else {
                    toast('Not quite right. Check the explanation below!', 'error');
                }
                renderToday();
            });
            return;
        }

        // Result view
        container.innerHTML = `
            <div class="glass result-card ${sub.isCorrect ? 'correct' : 'incorrect'}">
                <div class="result-icon" aria-hidden="true">${sub.isCorrect ? '✓' : '✕'}</div>
                <h1 class="result-title" id="today-title">${sub.isCorrect ? 'Brilliant Work!' : 'Maybe Tomorrow...'}</h1>
                <p class="result-sub">
                    ${sub.isCorrect
                        ? `You solved it in ${formatTime(sub.solvedTime)}!`
                        : `Good try! You answered in ${formatTime(sub.solvedTime)}.`}
                </p>
                <div class="result-compare">
                    <div class="compare-box">
                        <div class="compare-label">Your Answer</div>
                        <div class="compare-val">${esc(sub.answer)}</div>
                    </div>
                    <div class="compare-box">
                        <div class="compare-label">Correct Answer</div>
                        <div class="compare-val good">${esc(challenge.answer)}</div>
                    </div>
                </div>
                <div class="result-actions">
                    <button type="button" class="btn btn-glass" id="share-btn">Share Challenge</button>
                    <a href="#leaderboard" data-route="leaderboard" class="btn btn-primary">View Rankings</a>
                </div>
                <p class="countdown-note">Next Spark in <span id="result-countdown">${getCountdownToMidnightPST()}</span> (midnight PST)</p>
            </div>

            <details class="glass accordion" open>
                <summary>Explanation</summary>
                <div class="accordion-body">${esc(challenge.explanation)}</div>
            </details>
        `;

        document.getElementById('share-btn').addEventListener('click', () => {
            const url = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(user.nickname)}#today`;
            const text = sub.isCorrect
                ? `I solved today's Daily Spark in ${formatTime(sub.solvedTime)}! Try it: ${url}`
                : `Can you solve today's Daily Spark? Try it: ${url}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(
                    () => toast('Challenge link copied to clipboard!', 'success'),
                    () => toast('Could not copy automatically — copy the URL from your address bar.', 'error')
                );
            } else {
                toast('Copy the URL from your address bar to share!', 'success');
            }
        });
    }

    /* ── Render: Archive ── */
    function renderArchive() {
        const all = getChallenges().slice().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
        const topicSel = document.getElementById('archive-topic');
        const diffSel = document.getElementById('archive-difficulty');
        const searchEl = document.getElementById('archive-search');

        const prevTopic = topicSel.value || 'all';
        const topics = Array.from(new Set(all.map((c) => c.topic))).sort();
        topicSel.innerHTML = `<option value="all">All Topics</option>` +
            topics.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
        topicSel.value = topics.includes(prevTopic) ? prevTopic : 'all';

        const draw = () => {
            const q = searchEl.value.trim().toLowerCase();
            const t = topicSel.value;
            const d = diffSel.value;
            const user = getActiveUser();

            const filtered = all.filter((c) => {
                if (t !== 'all' && c.topic !== t) return false;
                if (d !== 'all' && c.difficulty !== d) return false;
                if (q) {
                    const hay = `${c.question} ${c.topic} ${c.answer} ${c.explanation}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });

            const grid = document.getElementById('archive-grid');
            if (filtered.length === 0) {
                grid.innerHTML = `<div class="glass empty-state" style="grid-column:1/-1"><h3>No matching Sparks</h3><p>Try clearing your search or filters.</p></div>`;
                return;
            }

            grid.innerHTML = filtered.map((c) => {
                const sub = getSubmission(user, c.id);
                return `
                    <article class="glass arc-card">
                        <div class="arc-top">
                            <span class="arc-date">${esc(formatPST(c.publishedAt))}</span>
                            <span class="badge ${diffClass(c.difficulty)}">${esc(c.difficulty)}</span>
                        </div>
                        <h3 class="arc-q">&ldquo;${esc(c.question)}&rdquo;</h3>
                        <div class="arc-foot">
                            <span class="arc-topic">#${esc(c.topic)}</span>
                            <div style="display:flex;align-items:center;gap:8px">
                                ${sub ? `<span class="badge ${sub.isCorrect ? 'solved' : 'missed'}">${sub.isCorrect ? 'Solved' : 'Tried'}</span>` : ''}
                                <button type="button" class="btn btn-glass btn-sm" data-open-arc="${esc(c.id)}">View Solution</button>
                            </div>
                        </div>
                    </article>
                `;
            }).join('');

            grid.querySelectorAll('[data-open-arc]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const c = all.find((x) => x.id === btn.dataset.openArc);
                    if (!c) return;
                    openModal(`
                        <div class="today-badges" style="margin-bottom:12px">
                            <span class="badge">${esc(c.topic)}</span>
                            <span class="badge ${diffClass(c.difficulty)}">${esc(c.difficulty)}</span>
                            <span class="badge">${esc(formatPST(c.publishedAt))}</span>
                        </div>
                        <h2 class="modal-title" id="modal-title">${esc(c.question)}</h2>
                        <div class="solution-box">
                            <div class="compare-label">Answer</div>
                            <strong>${esc(c.answer)}</strong>
                            <p style="color:var(--muted);font-size:15px">${esc(c.explanation)}</p>
                        </div>
                    `);
                });
            });
        };

        searchEl.oninput = draw;
        topicSel.onchange = draw;
        diffSel.onchange = draw;
        draw();
    }

    /* ── Render: Leaderboard ── */
    function renderLeaderboard() {
        document.querySelectorAll('[data-lb]').forEach((btn) => {
            const active = btn.dataset.lb === lbMetric;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', String(active));
            btn.onclick = () => {
                lbMetric = btn.dataset.lb;
                renderLeaderboard();
            };
        });

        const activeUser = getActiveUser();
        const rows = getUsers()
            .map((u) => ({ user: u, stats: computeStats(u) }))
            .filter((r) => r.stats.totalSolved > 0);

        rows.sort((a, b) => {
            if (lbMetric === 'streak') return b.stats.currentStreak - a.stats.currentStreak || b.stats.longestStreak - a.stats.longestStreak;
            if (lbMetric === 'accuracy') return b.stats.accuracy - a.stats.accuracy || b.stats.totalSolved - a.stats.totalSolved;
            if (lbMetric === 'total') return b.stats.totalSolved - a.stats.totalSolved || b.stats.correctAnswers - a.stats.correctAnswers;
            return a.stats.averageSolveTime - b.stats.averageSolveTime;
        });

        const body = document.getElementById('lb-body');
        if (rows.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="3">
                        <div class="empty-state">
                            <h3>No rankings yet</h3>
                            <p style="margin-bottom:14px">Solve today's challenge to claim the #1 spot on this device.</p>
                            <a href="#today" data-route="today" class="btn btn-primary btn-sm">Take Today's Challenge</a>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        body.innerHTML = rows.map((r, i) => {
            const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1);
            let metric = '';
            if (lbMetric === 'streak') metric = `🔥 ${r.stats.currentStreak}d`;
            else if (lbMetric === 'accuracy') metric = `🎯 ${Math.round(r.stats.accuracy * 100)}%`;
            else if (lbMetric === 'total') metric = `🏆 ${r.stats.totalSolved} solved`;
            else metric = `⏱ ${r.stats.averageSolveTime.toFixed(1)}s avg`;

            const isMe = activeUser && activeUser.id === r.user.id;
            return `
                <tr class="${isMe ? 'is-me' : ''}">
                    <td><span class="mono" style="font-weight:700;font-size:16px">${medal}</span></td>
                    <td>
                        <div class="lb-player">
                            <span class="user-avatar" aria-hidden="true">${esc(r.user.nickname.charAt(0).toUpperCase())}</span>
                            <span>${esc(r.user.nickname)}${isMe ? ' <span class="badge" style="margin-left:6px">You</span>' : ''}</span>
                        </div>
                    </td>
                    <td class="right"><span class="lb-metric">${metric}</span></td>
                </tr>
            `;
        }).join('');
    }

    /* ── Render: Profile ── */
    function renderProfile() {
        const container = document.getElementById('profile-container');
        const user = getActiveUser();

        if (!user) {
            container.innerHTML = `
                <div class="glass empty-state">
                    <h3>No active player yet</h3>
                    <p style="margin-bottom:16px">Pick a nickname in Today's Challenge to start tracking your stats.</p>
                    <a href="#today" data-route="today" class="btn btn-primary btn-sm">Get Started</a>
                </div>
            `;
            return;
        }

        const stats = computeStats(user);
        const today = getPSTDateString();
        const subs = Array.isArray(user.submissions) ? user.submissions : [];

        // Real 28-day heatmap from actual submissions
        const byDate = {};
        for (const s of subs) {
            if (!s.dateKey) continue;
            if (!byDate[s.dateKey] || s.isCorrect) byDate[s.dateKey] = s.isCorrect ? 'hit' : 'miss';
        }
        const cells = [];
        for (let i = 27; i >= 0; i--) {
            const dk = shiftDateString(today, -i);
            const state = byDate[dk] || '';
            const isToday = i === 0;
            cells.push(`<div class="heat-cell ${state} ${isToday ? 'today' : ''}" title="${esc(formatPST(dk))}: ${state === 'hit' ? 'Solved' : state === 'miss' ? 'Attempted' : 'No attempt'}"></div>`);
        }

        container.innerHTML = `
            <div class="glass profile-head">
                <div class="profile-id">
                    <div class="profile-avatar" aria-hidden="true">${esc(user.nickname.charAt(0).toUpperCase())}</div>
                    <div>
                        <h1 class="profile-name" id="profile-title">${esc(user.nickname)}</h1>
                        <p class="profile-since">Member since ${esc(formatPST(user.createdAt))}${user.referredBy ? ` · Invited by ${esc(user.referredBy)}` : ''}</p>
                        <div class="badge-list">
                            ${BADGE_DEFS.map((b) => {
                                const unlocked = stats.badges.includes(b.id);
                                return `<span class="award ${unlocked ? '' : 'locked'}" title="${esc(b.desc)}">${b.icon} ${esc(b.name)}</span>`;
                            }).join('')}
                        </div>
                    </div>
                </div>
                <div class="profile-actions">
                    <button type="button" class="btn btn-glass btn-sm" id="rename-btn">Rename</button>
                    <button type="button" class="btn btn-glass btn-sm" id="switch-btn">Switch Player</button>
                </div>
            </div>

            <div class="stats-grid">
                <div class="glass stat-card">
                    <div class="stat-label">Current Streak</div>
                    <div class="stat-val">${stats.currentStreak}d</div>
                </div>
                <div class="glass stat-card">
                    <div class="stat-label">Max Streak</div>
                    <div class="stat-val">${stats.longestStreak}d</div>
                </div>
                <div class="glass stat-card">
                    <div class="stat-label">Accuracy</div>
                    <div class="stat-val">${Math.round(stats.accuracy * 100)}%</div>
                </div>
                <div class="glass stat-card">
                    <div class="stat-label">Avg Time</div>
                    <div class="stat-val">${stats.totalSolved ? stats.averageSolveTime.toFixed(1) + 's' : '—'}</div>
                </div>
            </div>

            <div class="profile-lower">
                <div class="glass card-pad">
                    <h2 class="card-heading">Recent Sparks</h2>
                    ${subs.length === 0 ? `<p style="color:var(--muted)">No attempts yet. Solve today's challenge to fill this list.</p>` : `
                        <div class="recent-list">
                            ${subs.slice(0, 10).map((s) => `
                                <div class="recent-item">
                                    <div style="min-width:0">
                                        <div class="recent-q">${esc(s.question || 'Daily Spark')}</div>
                                        <div class="recent-date">${esc(formatPST(s.dateKey || s.createdAt))} · You wrote: ${esc(s.answer)}</div>
                                    </div>
                                    <div class="recent-meta">
                                        <span>${formatTime(s.solvedTime)}</span>
                                        <span class="badge ${s.isCorrect ? 'solved' : 'missed'}">${s.isCorrect ? '✓' : '✕'}</span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>

                <div class="glass card-pad">
                    <h2 class="card-heading">Brain Heatmap</h2>
                    <div class="heatmap" aria-label="Last 28 days of activity">${cells.join('')}</div>
                    <p class="heat-note">Last 28 days (PST). Highlighted border = today.</p>
                </div>
            </div>
        `;

        document.getElementById('rename-btn').addEventListener('click', () => {
            openModal(`
                <h2 class="modal-title" id="modal-title">Rename Player</h2>
                <p style="color:var(--muted);margin-bottom:16px">Your stats, streak, and badges stay with you.</p>
                <form id="rename-form" class="form-stack">
                    <input id="rename-input" class="field" type="text" maxlength="24" value="${esc(user.nickname)}" required>
                    <button type="submit" class="btn btn-primary btn-block">Save Nickname</button>
                </form>
            `);
            document.getElementById('rename-form').addEventListener('submit', (e) => {
                e.preventDefault();
                if (createOrSelectUser(document.getElementById('rename-input').value, 'rename')) {
                    closeModal();
                    renderProfile();
                }
            });
        });

        document.getElementById('switch-btn').addEventListener('click', () => {
            setActiveUser('');
            updateNavUser();
            navigate('today');
        });
    }

    /* ── Render: Manage Sparks ── */
    function renderManage() {
        const pstToday = getPSTDateString();
        document.getElementById('manage-pst-date').textContent = pstToday;
        const dateInput = document.getElementById('m-date');
        if (!dateInput.value) dateInput.value = pstToday;

        const challenges = getChallenges().slice().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
        document.getElementById('manage-count').textContent = String(challenges.length);

        const list = document.getElementById('manage-list');
        if (challenges.length === 0) {
            list.innerHTML = `<div class="glass empty-state"><p>No challenges scheduled.</p></div>`;
        } else {
            list.innerHTML = challenges.map((c) => `
                <article class="glass manage-item">
                    <div class="manage-item-top">
                        <div>
                            <div class="arc-date">${esc(formatPST(c.publishedAt))}</div>
                            <div class="manage-item-q">${esc(c.question)}</div>
                        </div>
                        <div class="manage-item-actions">
                            <button type="button" class="btn btn-glass btn-sm" data-edit-id="${esc(c.id)}">Edit</button>
                            <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(c.id)}">Delete</button>
                        </div>
                    </div>
                    <div class="manage-item-meta">
                        <span class="badge ${diffClass(c.difficulty)}">${esc(c.difficulty)}</span>
                        <span class="badge">${esc(c.topic)}</span>
                        <span style="margin-left:auto">Answer: <strong>${esc(c.answer)}</strong></span>
                    </div>
                </article>
            `).join('');

            list.querySelectorAll('[data-edit-id]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const c = challenges.find((x) => x.id === btn.dataset.editId);
                    if (!c) return;
                    document.getElementById('m-question').value = c.question;
                    document.getElementById('m-answer').value = c.answer;
                    document.getElementById('m-explanation').value = c.explanation;
                    document.getElementById('m-difficulty').value = c.difficulty;
                    document.getElementById('m-topic').value = c.topic;
                    document.getElementById('m-date').value = c.publishedAt;
                    document.getElementById('m-question').focus();
                });
            });

            list.querySelectorAll('[data-del-id]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (!confirm('Delete this challenge?')) return;
                    const next = getChallenges().filter((x) => x.id !== btn.dataset.delId);
                    saveChallenges(next);
                    toast('Challenge deleted.', 'success');
                    renderManage();
                });
            });
        }
    }

    document.getElementById('manage-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const question = document.getElementById('m-question').value.trim();
        const answer = document.getElementById('m-answer').value.trim();
        const explanation = document.getElementById('m-explanation').value.trim();
        const difficulty = document.getElementById('m-difficulty').value;
        const topic = document.getElementById('m-topic').value.trim() || 'Logic';
        const publishedAt = document.getElementById('m-date').value;

        if (!question || !answer || !explanation || !publishedAt) return;

        const list = getChallenges();
        const existingIdx = list.findIndex((c) => c.publishedAt === publishedAt);
        if (existingIdx !== -1) {
            if (!confirm(`A challenge already exists for ${publishedAt}. Overwrite it?`)) return;
            list[existingIdx] = {
                ...list[existingIdx],
                question,
                answer,
                aliases: [],
                explanation,
                difficulty,
                topic,
                publishedAt,
            };
        } else {
            list.push({
                id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                question,
                answer,
                aliases: [],
                explanation,
                difficulty,
                topic,
                publishedAt,
            });
        }

        saveChallenges(list);
        toast('Challenge saved!', 'success');
        document.getElementById('m-question').value = '';
        document.getElementById('m-answer').value = '';
        document.getElementById('m-explanation').value = '';
        renderManage();
    });

    document.getElementById('reset-defaults-btn').addEventListener('click', () => {
        if (!confirm('Reset the challenge list back to the default Daily Spark riddles? Your player stats will be kept.')) return;
        saveChallenges(DEFAULT_CHALLENGES.map((c) => ({ ...c })));
        toast('Default riddles restored!', 'success');
        renderManage();
    });

    /* ── Sticky nav ── */
    const navEl = document.getElementById('nav');
    const onScroll = () => navEl.classList.toggle('stuck', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ── Theme toggle (shares nk_theme with nikhilkannankara.com) ── */
    const themeBtn = document.getElementById('theme-btn');
    function currentTheme() {
        return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    }
    function applyTheme(t) {
        if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
        else document.documentElement.removeAttribute('data-theme');
        try { localStorage.setItem(KEYS.theme, t); } catch (e) { /* ignore */ }
        themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    }
    applyTheme(currentTheme());
    themeBtn.addEventListener('click', () => {
        applyTheme(currentTheme() === 'light' ? 'dark' : 'light');
    });

    /* ── Live PST countdown tick ── */
    function updateCountdowns() {
        const text = getCountdownToMidnightPST();
        const heroCd = document.getElementById('hero-countdown');
        const resCd = document.getElementById('result-countdown');
        if (heroCd) heroCd.textContent = text;
        if (resCd) resCd.textContent = text;
    }
    updateCountdowns();
    setInterval(updateCountdowns, 1000);

    /* ── Boot ── */
    renderRoute(parseRouteFromHash());
})();
