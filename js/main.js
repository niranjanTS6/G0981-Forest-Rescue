(function (FR) {
  'use strict';

  let game = null;
  let menuRaf = null;

  function init() {
    FR.Audio.init();

    const gameCanvas = document.getElementById('game-canvas');
    game = new FR.GameEngine(gameCanvas, showMainMenu);

    bindMenuEvents();
    updateMenuUI();
    startMenuBackgroundAnimation();
  }

  function bindMenuEvents() {
    document.getElementById('btn-play').addEventListener('click', () => {
      FR.Audio.playClick();
      const save = FR.Storage.load();
      launchLevel(save.unlockedLevel || 1);
    });

    document.getElementById('btn-levels').addEventListener('click', () => {
      FR.Audio.playClick();
      openLevelSelectModal();
    });

    document.getElementById('btn-howto').addEventListener('click', () => {
      FR.Audio.playClick();
      openHowToModal();
    });

    document.getElementById('btn-briefing').addEventListener('click', () => {
      FR.Audio.playClick();
      openBriefingModal();
    });

    document.getElementById('btn-credits').addEventListener('click', () => {
      FR.Audio.playClick();
      openCreditsModal();
    });

    document.getElementById('btn-sound-menu').addEventListener('click', () => {
      FR.Audio.toggle();
      updateMenuUI();
    });

    document.getElementById('modal-close').addEventListener('click', () => {
      FR.Audio.playClick();
      closeModal();
    });

    document.getElementById('menu-modal').addEventListener('click', (e) => {
      if (e.target.id === 'menu-modal') closeModal();
    });
  }

  function updateMenuUI() {
    const save = FR.Storage.load();
    document.getElementById('menu-sound-label').textContent = FR.Audio.isEnabled() ? 'ON' : 'OFF';
    document.getElementById('menu-progress').textContent = `${save.completedLevels.length} / 5`;
    document.getElementById('menu-total-score').textContent = String(FR.Storage.getTotalHighScore());
  }

  function showMainMenu() {
    document.getElementById('game-screen').classList.remove('active');
    document.getElementById('main-menu').classList.add('active');
    updateMenuUI();
    startMenuBackgroundAnimation();
  }

  function launchLevel(levelId) {
    closeModal();
    stopMenuBackgroundAnimation();
    document.getElementById('main-menu').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    game.loadLevel(levelId);
    game.startLoop();
  }

  function openModal(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('menu-modal').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('menu-modal').classList.add('hidden');
  }

  function openLevelSelectModal() {
    const save = FR.Storage.load();
    const cardsHtml = FR.Levels.LEVELS.map(lvl => {
      const unlocked = lvl.id <= save.unlockedLevel || save.completedLevels.includes(lvl.id);
      const best = save.highScores[lvl.id] || 0;
      const rating = save.ratings[lvl.id] || '-';
      return `
        <div class="level-card ${unlocked ? '' : 'locked'}">
          <div class="level-card-top">
            <span>LEVEL ${lvl.id}</span>
            <span>${unlocked ? (rating !== '-' ? 'RANK ' + rating : 'READY') : 'LOCKED'}</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${lvl.briefing}</p>
          <div class="level-meta">
            <span>${lvl.difficulty}</span>
            <span>Best: ${best}</span>
          </div>
          <button class="btn ${unlocked ? 'btn-primary' : 'btn-outline'} btn-select-lvl" data-lvl="${lvl.id}" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? '▶ Deploy' : '🔒 Locked'}
          </button>
        </div>
      `;
    }).join('');

    openModal('LEVEL SELECTION', `<div class="level-grid">${cardsHtml}</div>`);

    document.querySelectorAll('.btn-select-lvl').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-lvl'));
        FR.Audio.playClick();
        launchLevel(id);
      });
    });
  }

  function openHowToModal() {
    openModal('HOW TO PLAY', `
      <div class="guide-grid">
        <div class="guide-box">
          <h3>Keyboard Controls</h3>
          <ul>
            <li><b>W A S D / Arrow Keys</b>: Move selected rescue unit</li>
            <li><b>E</b>: Rescue nearby stranded civilian</li>
            <li><b>Space</b>: Spray water on nearby fire / refill at station</li>
            <li><b>Q</b>: Switch between active rescue units</li>
            <li><b>ESC</b>: Pause / Resume mission</li>
            <li><b>R</b>: Instant level restart</li>
          </ul>
        </div>
        <div class="guide-box">
          <h3>Mouse & Tactical Controls</h3>
          <ul>
            <li><b>Click Unit</b>: Select a rescue team</li>
            <li><b>Click Clear Ground</b>: Auto-navigate around hazards</li>
            <li><b>Click Civilian</b>: Inspect status & move/rescue</li>
            <li><b>Click Evac Zone</b>: Highlight & route to safe zone</li>
            <li><b>Smoke Warning</b>: Yellow/Grey border signals imminent fire</li>
            <li><b>Moving Hazards</b>: Watch warning rings before trees fall!</li>
          </ul>
        </div>
      </div>
    `);
  }

  function openBriefingModal() {
    const rows = FR.Levels.LEVELS.map(l => `
      <div style="padding:10px 0;border-bottom:1px solid rgba(135,147,154,0.2);">
        <strong style="color:#FFD166;">Level ${l.id}: ${l.name}</strong>
        <span style="color:#43BDE8;font-size:0.82rem;margin-left:8px;">[${l.difficulty}]</span>
        <p style="margin-top:4px;color:#CFE2D8;font-size:0.88rem;">${l.briefing}</p>
      </div>
    `).join('');
    openModal('MISSION BRIEFING // G0981', `
      <p style="margin-bottom:12px;">As Emergency Rescue Coordinator, guide your fire-rescue teams through active wildfire zones, locate stranded civilians, and escort everyone to blue Evacuation Zones before escape routes are sealed.</p>
      ${rows}
    `);
  }

  function openCreditsModal() {
    openModal('CREDITS', `
      <div class="guide-box">
        <h3>G0981: FOREST RESCUE</h3>
        <p style="margin-bottom:10px;">Every Second Matters — 2D Emergency Strategy & Rescue Game built with HTML5 Canvas, Vanilla JavaScript, CSS, and procedural Web Audio.</p>
        <ul>
          <li>Game Architecture & Simulation Engine: HTML5 Canvas + A* Pathfinding</li>
          <li>Wildfire Spread & Particle Physics: Grid-based Dynamic Propagation</li>
          <li>Audio Synthesis: Built-in Web Audio API Emergency Sound Effects</li>
          <li>Persistence: LocalStorage Campaign Progress & High Scores</li>
        </ul>
      </div>
    `);
  }

  // ==================== ANIMATED MAIN MENU BACKGROUND ====================
  function startMenuBackgroundAnimation() {
    const canvas = document.getElementById('menu-bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const embers = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: 0.05 + Math.random() * 0.12,
      vx: 0.015 + Math.random() * 0.03,
      size: 2 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2
    }));

    const trees = Array.from({ length: 24 }, (_, i) => ({
      x: (i + 0.5) / 24,
      y: 0.72 + (i % 3) * 0.08,
      r: 36 + (i % 4) * 14
    }));

    let time = 0;
    let last = performance.now();

    function draw(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Night forest sky glow from wildfire
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0D1915');
      grad.addColorStop(0.6, '#153B2B');
      grad.addColorStop(1, '#2D1A12');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Rescue vehicle emergency lights (left & right horizon glow)
      const sirenRed = 0.5 + 0.5 * Math.sin(time * 9);
      const sirenBlue = 0.5 + 0.5 * Math.cos(time * 9);

      const leftGlow = ctx.createRadialGradient(w * 0.14, h * 0.82, 10, w * 0.14, h * 0.82, w * 0.28);
      leftGlow.addColorStop(0, `rgba(230, 57, 70, ${0.28 * sirenRed})`);
      leftGlow.addColorStop(1, 'rgba(230, 57, 70, 0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, w, h);

      const rightGlow = ctx.createRadialGradient(w * 0.86, h * 0.82, 10, w * 0.86, h * 0.82, w * 0.28);
      rightGlow.addColorStop(0, `rgba(67, 189, 232, ${0.28 * sirenBlue})`);
      rightGlow.addColorStop(1, 'rgba(67, 189, 232, 0)');
      ctx.fillStyle = rightGlow;
      ctx.fillRect(0, 0, w, h);

      // Animated distant flame silhouettes
      for (let i = 0; i < 16; i++) {
        const fx = (i / 15) * w;
        const fh = 65 + Math.sin(time * 5 + i * 1.7) * 24;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 122, 36, 0.28)' : 'rgba(255, 209, 102, 0.22)';
        ctx.beginPath();
        ctx.moveTo(fx - 45, h);
        ctx.quadraticCurveTo(fx, h - fh * 1.4, fx + 45, h);
        ctx.fill();
      }

      // Forest tree silhouettes
      for (const tr of trees) {
        const sway = Math.sin(time * 1.5 + tr.x * 10) * 4;
        ctx.fillStyle = '#0F2A1E';
        ctx.beginPath();
        ctx.arc(tr.x * w + sway, tr.y * h, tr.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising ember sparks & smoke
      for (const e of embers) {
        e.y -= e.vy * dt;
        e.x += e.vx * dt;
        if (e.y < -0.05) {
          e.y = 1.05;
          e.x = Math.random();
        }
        if (e.x > 1.05) e.x = -0.05;

        const flicker = 0.5 + 0.5 * Math.sin(time * 8 + e.phase);
        ctx.fillStyle = `rgba(255, 209, 102, ${0.4 + 0.5 * flicker})`;
        ctx.beginPath();
        ctx.arc(e.x * w, e.y * h, e.size, 0, Math.PI * 2);
        ctx.fill();
      }

      menuRaf = requestAnimationFrame(draw);
    }

    if (menuRaf) cancelAnimationFrame(menuRaf);
    menuRaf = requestAnimationFrame(draw);
  }

  function stopMenuBackgroundAnimation() {
    if (menuRaf) {
      cancelAnimationFrame(menuRaf);
      menuRaf = null;
    }
  }

  window.addEventListener('DOMContentLoaded', init);
})(window.FR = window.FR || {});
