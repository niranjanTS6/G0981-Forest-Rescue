(function (FR) {
  'use strict';

  class HUDManager {
    constructor(game) {
      this.game = game;
      this.el = {
        levelNum: document.getElementById('hud-level-num'),
        missionName: document.getElementById('hud-mission-name'),
        difficulty: document.getElementById('hud-difficulty'),
        timerBox: document.getElementById('hud-timer-box'),
        timer: document.getElementById('hud-timer'),
        score: document.getElementById('hud-score'),
        wind: document.getElementById('hud-wind'),
        unitsList: document.getElementById('hud-units-list'),
        selName: document.getElementById('sel-unit-name'),
        selHealth: document.getElementById('sel-unit-health'),
        selStatus: document.getElementById('sel-unit-status'),
        selCarry: document.getElementById('sel-unit-carry'),
        evacuated: document.getElementById('hud-evacuated'),
        remaining: document.getElementById('hud-remaining'),
        evacBar: document.getElementById('hud-evac-bar'),
        evacPercent: document.getElementById('hud-evac-percent'),
        dangerBadge: document.getElementById('hud-danger-badge'),
        dangerText: document.getElementById('hud-danger-text'),
        dangerBar: document.getElementById('hud-danger-bar'),
        waterBar: document.getElementById('hud-water-bar'),
        waterText: document.getElementById('hud-water-text'),
        objective: document.getElementById('hud-objective'),
        warningPill: document.getElementById('hud-warning-pill'),
        tutorialBanner: document.getElementById('tutorial-banner'),
        tutorialBadge: document.getElementById('tutorial-step-badge'),
        tutorialText: document.getElementById('tutorial-text'),
        alertToast: document.getElementById('alert-toast'),
        alertToastText: document.getElementById('alert-toast-text'),
        inspectPopup: document.getElementById('inspect-popup'),
        inspectTitle: document.getElementById('inspect-title'),
        inspectDetail: document.getElementById('inspect-detail'),
        btnSound: document.getElementById('btn-hud-sound'),
        btnActionWater: document.getElementById('btn-action-water'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayWin: document.getElementById('overlay-win'),
        overlayLose: document.getElementById('overlay-lose'),
        winTag: document.getElementById('win-tag'),
        winTitle: document.getElementById('win-title'),
        winSubtitle: document.getElementById('win-subtitle'),
        winCivilians: document.getElementById('win-civilians'),
        winTime: document.getElementById('win-time'),
        winEfficiency: document.getElementById('win-efficiency'),
        winRating: document.getElementById('win-rating'),
        winBreakdown: document.getElementById('win-breakdown'),
        winScore: document.getElementById('win-score'),
        btnNextLevel: document.getElementById('btn-next-level'),
        loseReason: document.getElementById('lose-reason')
      };
      this.toastTimer = 0;
      this.inspectTimer = 0;
      this._lastUnitsHash = '';
    }

    initLevel(level) {
      this.el.levelNum.textContent = `LVL ${level.id}`;
      this.el.missionName.textContent = level.name;
      this.el.difficulty.textContent = level.difficulty;
      this.el.objective.textContent = level.objective;
      this.el.btnActionWater.disabled = !level.waterEnabled;
      this._lastUnitsHash = '';
      this.hideOverlays();
      this.hideInspect();
      this.el.alertToast.classList.add('hidden');
      this.updateSoundIcon();
      this.update();
    }

    updateSoundIcon() {
      this.el.btnSound.textContent = FR.Audio.isEnabled() ? '🔊' : '🔇';
    }

    showAlert(message, kind = 'warn') {
      this.el.alertToastText.textContent = message;
      this.el.alertToast.classList.remove('hidden', 'info');
      if (kind === 'info') {
        this.el.alertToast.classList.add('info');
      }
      this.toastTimer = 2.6;
    }

    showInspect(title, detail) {
      this.el.inspectTitle.textContent = title;
      this.el.inspectDetail.textContent = detail;
      this.el.inspectPopup.classList.remove('hidden');
      this.inspectTimer = 4.0;
    }

    hideInspect() {
      this.el.inspectPopup.classList.add('hidden');
      this.inspectTimer = 0;
    }

    setTutorial(stepLabel, text) {
      if (!text) {
        this.el.tutorialBanner.classList.add('hidden');
        return;
      }
      this.el.tutorialBadge.textContent = stepLabel;
      this.el.tutorialText.textContent = text;
      this.el.tutorialBanner.classList.remove('hidden');
    }

    hideOverlays() {
      this.el.overlayPause.classList.add('hidden');
      this.el.overlayWin.classList.add('hidden');
      this.el.overlayLose.classList.add('hidden');
    }

    showPause(isPaused) {
      this.el.overlayPause.classList.toggle('hidden', !isPaused);
    }

    showWin(summary) {
      const isFinal = summary.levelId === 5;
      this.el.winTag.textContent = isFinal ? 'CAMPAIGN VICTORY // ALL SECTORS CLEAR' : 'EMERGENCY OPERATION COMPLETE';
      this.el.winTitle.textContent = isFinal ? 'FOREST RESCUE SUCCESSFUL!' : 'MISSION COMPLETED';
      this.el.winSubtitle.textContent = isFinal
        ? 'All civilians safely evacuated.'
        : `Sector ${summary.levelId} stabilized and evacuated.`;
      this.el.winCivilians.textContent = `${summary.evacuated} / ${summary.totalCivilians}`;
      this.el.winTime.textContent = summary.hasTimer ? formatTime(summary.timeRemaining) : 'TRAINING';
      this.el.winEfficiency.textContent = `${summary.efficiency}%`;
      this.el.winRating.textContent = summary.rating;
      this.el.winScore.textContent = summary.finalScore;

      this.el.winBreakdown.innerHTML = summary.breakdown
        .map(row => `<div class="breakdown-row"><span>${row.label}</span><strong>${row.value}</strong></div>`)
        .join('');

      this.el.btnNextLevel.classList.toggle('hidden', isFinal);
      this.el.overlayWin.classList.remove('hidden');
    }

    showLose(reason) {
      this.el.loseReason.textContent = reason || 'Emergency conditions overwhelmed the rescue operation.';
      this.el.overlayLose.classList.remove('hidden');
    }

    update(dt = 0) {
      const game = this.game;
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.el.alertToast.classList.add('hidden');
        }
      }
      if (this.inspectTimer > 0) {
        this.inspectTimer -= dt;
        if (this.inspectTimer <= 0) {
          this.hideInspect();
        }
      }

      // Timer
      if (game.level.timeLimit > 0) {
        this.el.timer.textContent = formatTime(game.timeRemaining);
        this.el.timerBox.classList.toggle('urgent', game.timeRemaining <= 30);
      } else {
        this.el.timer.textContent = 'NO LIMIT';
        this.el.timerBox.classList.remove('urgent');
      }

      // Score & Wind
      this.el.score.textContent = Math.max(0, Math.round(game.score));
      this.el.wind.textContent = game.fire.getWindInfo().label;

      // Civilians & Evacuation
      const totalCiv = game.civilians.list.length;
      const evacCount = game.civilians.getEvacuatedCount();
      const remCount = totalCiv - evacCount;
      const pct = totalCiv > 0 ? Math.round((evacCount / totalCiv) * 100) : 0;

      this.el.evacuated.textContent = `${evacCount} / ${totalCiv}`;
      this.el.remaining.textContent = String(remCount);
      this.el.evacBar.style.width = `${pct}%`;
      this.el.evacPercent.textContent = `${pct}% Complete`;

      // Danger level
      const danger = game.fire.getDangerMetrics();
      this.el.dangerBadge.className = `danger-badge ${danger.colorClass}`;
      this.el.dangerText.textContent = danger.level;
      this.el.dangerBar.style.width = `${danger.percent}%`;

      // Water supply
      if (game.water.enabled) {
        const wpct = Math.round((game.water.water / game.water.maxWater) * 100);
        this.el.waterBar.style.width = `${wpct}%`;
        this.el.waterText.textContent = `${Math.round(game.water.water)}/${game.water.maxWater}`;
      } else {
        this.el.waterBar.style.width = '0%';
        this.el.waterText.textContent = 'N/A';
      }

      // Emergency status pill
      const pill = this.el.warningPill;
      if (game.obstacles.hasActiveWarning()) {
        pill.className = 'warning-pill crit';
        pill.textContent = 'TREE FALL IMMINENT';
      } else if (game.level.timeLimit > 0 && game.timeRemaining <= 30) {
        pill.className = 'warning-pill crit';
        pill.textContent = 'TIME CRITICAL';
      } else if (danger.level === 'CRITICAL' || danger.level === 'HIGH RISK') {
        pill.className = 'warning-pill warn';
        pill.textContent = 'WILDFIRE ADVANCING';
      } else {
        pill.className = 'warning-pill ok';
        pill.textContent = 'SYSTEM NOMINAL';
      }

      // Selected unit info
      const sel = game.getSelectedUnit();
      if (sel) {
        this.el.selName.textContent = sel.name;
        this.el.selHealth.textContent = sel.alive ? `${Math.round(sel.health)}%` : 'DOWN';
        this.el.selStatus.textContent = sel.alive ? sel.rescueState : 'Incapacitated';
        this.el.selCarry.textContent = `${sel.carriedCivilians.length} / ${sel.capacity}`;
      }

      // Units list (rebuild only when values change)
      const hash = game.units
        .map(u => `${u.id}:${u.selected}:${u.alive}:${Math.round(u.health)}:${u.rescueState}:${u.carriedCivilians.length}`)
        .join('|');
      if (hash !== this._lastUnitsHash) {
        this._lastUnitsHash = hash;
        this._renderUnitsList();
      }
    }

    _renderUnitsList() {
      this.el.unitsList.innerHTML = '';
      for (const u of this.game.units) {
        const card = document.createElement('div');
        card.className = `unit-card${u.selected ? ' selected' : ''}${u.alive ? '' : ' down'}`;
        const hp = Math.max(0, Math.round(u.health));
        const hpColor = hp > 50 ? '#38D399' : (hp > 25 ? '#FFD166' : '#E63946');
        card.innerHTML = `
          <div class="unit-card-head">
            <span>Unit ${u.name}</span>
            <span>${u.alive ? hp + '%' : 'DOWN'}</span>
          </div>
          <div class="unit-hp-bar">
            <div class="unit-hp-fill" style="width:${hp}%;background:${hpColor}"></div>
          </div>
          <div class="unit-card-sub">
            <span>${u.alive ? u.rescueState : 'Incapacitated'}</span>
            <span>Escort: ${u.carriedCivilians.length}/${u.capacity}</span>
          </div>
        `;
        card.addEventListener('click', () => {
          if (u.alive && this.game.state === 'playing') {
            this.game.selectUnit(u.id);
            FR.Audio.playSwitch();
          }
        });
        this.el.unitsList.appendChild(card);
      }
    }
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  FR.HUDManager = HUDManager;
  FR.formatTime = formatTime;
})(window.FR = window.FR || {});
