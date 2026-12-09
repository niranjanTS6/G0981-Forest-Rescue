(function (FR) {
  'use strict';

  class GameEngine {
    constructor(canvas, onExitToMenu) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onExitToMenu = onExitToMenu;

      this.state = 'idle'; // idle | playing | paused | won | lost
      this.activeScreen = false;
      this.currentLevelId = 1;
      this.level = null;
      this.map = [];

      this.units = [];
      this.selectedUnitId = null;
      this.fire = null;
      this.water = null;
      this.obstacles = null;
      this.civilians = null;
      this.evacuation = null;
      this.player = null;
      this.hud = new FR.HUDManager(this);
      this.input = new FR.InputManager(canvas, this);

      this.timeRemaining = 0;
      this.elapsedTime = 0;
      this.score = 0;
      this.unitsLost = 0;
      this.damageTaken = 0;
      this.safeRouteBonusAwarded = false;
      this.animTime = 0;
      this.blockedMarkers = [];
      this.reachabilityTimer = 0;
      this.blockedDuration = 0;
      this.tutorialStep = 0;
      this.tutorialTimer = 0;

      this._rafId = null;
      this._lastTimestamp = 0;
      this._bindHudButtons();
    }

    _bindHudButtons() {
      document.getElementById('btn-hud-pause').addEventListener('click', () => this.togglePause());
      document.getElementById('btn-hud-restart').addEventListener('click', () => this.restart());
      document.getElementById('btn-hud-sound').addEventListener('click', () => {
        FR.Audio.toggle();
        this.hud.updateSoundIcon();
      });
      document.getElementById('btn-action-rescue').addEventListener('click', () => {
        if (this.state === 'playing') this.player.tryRescue();
      });
      document.getElementById('btn-action-water').addEventListener('click', () => {
        if (this.state === 'playing') this.player.tryUseEquipment();
      });

      document.getElementById('btn-resume').addEventListener('click', () => this.togglePause());
      document.getElementById('btn-pause-restart').addEventListener('click', () => this.restart());
      document.getElementById('btn-pause-menu').addEventListener('click', () => this.exitToMenu());

      document.getElementById('btn-next-level').addEventListener('click', () => {
        if (this.currentLevelId < 5) {
          this.loadLevel(this.currentLevelId + 1);
        }
      });
      document.getElementById('btn-win-replay').addEventListener('click', () => this.restart());
      document.getElementById('btn-win-menu').addEventListener('click', () => this.exitToMenu());

      document.getElementById('btn-lose-restart').addEventListener('click', () => this.restart());
      document.getElementById('btn-lose-menu').addEventListener('click', () => this.exitToMenu());
    }

    startLoop() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this._lastTimestamp = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - this._lastTimestamp) / 1000));
        this._lastTimestamp = now;
        this.update(dt);
        this.render();
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }

    stopLoop() {
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    }

    loadLevel(levelId) {
      this.currentLevelId = Number(levelId);
      this.level = FR.Levels.getLevel(this.currentLevelId);
      this.map = this.level.map.slice();

      this.units = this.level.units.map((u, idx) => new FR.RescueUnit(u, idx));
      this.selectedUnitId = this.units[0] ? this.units[0].id : null;

      this.fire = new FR.FireSystem(this);
      this.water = new FR.WaterSystem(this);
      this.obstacles = new FR.ObstacleSystem(this);
      this.civilians = new FR.CivilianSystem(this);
      this.evacuation = new FR.EvacuationSystem(this);
      this.player = new FR.PlayerController(this);

      this.timeRemaining = this.level.timeLimit || 0;
      this.elapsedTime = 0;
      this.score = 0;
      this.unitsLost = 0;
      this.damageTaken = 0;
      this.safeRouteBonusAwarded = false;
      this.blockedMarkers = [];
      this.reachabilityTimer = 0;
      this.blockedDuration = 0;
      this.tutorialStep = this.level.tutorial ? 1 : 0;
      this.tutorialTimer = 0;

      this.state = 'playing';
      this.activeScreen = true;
      this.hud.initLevel(this.level);
      this._updateTutorial();
    }

    restart() {
      if (!this.activeScreen) return;
      FR.Audio.playClick();
      this.loadLevel(this.currentLevelId);
    }

    togglePause() {
      if (!this.activeScreen) return;
      if (this.state === 'playing') {
        this.state = 'paused';
        this.hud.showPause(true);
        FR.Audio.playClick();
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.hud.showPause(false);
        FR.Audio.playClick();
      }
    }

    exitToMenu() {
      this.state = 'idle';
      this.activeScreen = false;
      this.hud.hideOverlays();
      this.stopLoop();
      FR.Audio.playClick();
      if (this.onExitToMenu) this.onExitToMenu();
    }

    getSelectedUnit() {
      return this.units.find(u => u.id === this.selectedUnitId) || this.units.find(u => u.alive) || null;
    }

    selectUnit(unitId) {
      const target = this.units.find(u => u.id === unitId && u.alive);
      if (!target) return;
      this.selectedUnitId = target.id;
      for (const u of this.units) {
        u.selected = u.id === target.id;
      }
    }

    showAlert(message, kind = 'warn') {
      this.hud.showAlert(message, kind);
    }

    addBlockedMarker(wx, wy) {
      this.blockedMarkers.push({ x: wx, y: wy, life: 1.0 });
    }

    onCivilianRescued(civ, unit) {
      this.score += 200;
      FR.Audio.playRescue();
      this.showAlert(`Rescued ${civ.name} (+200)! Escort to Evacuation Zone.`, 'info');
    }

    onCivilianEvacuated(civ, unit, zone) {
      this.score += 300;
      FR.Audio.playEvacuate();
      this.showAlert(`${civ.name} safely evacuated at ${zone.name} (+300)!`, 'info');
    }

    damageUnit(unit, amount, reason, isSmoke = false) {
      if (!unit.alive || this.state !== 'playing') return;
      unit.health = Math.max(0, unit.health - amount);
      this.damageTaken += amount;
      if (!isSmoke) {
        this.score = Math.max(0, this.score - 15);
        FR.Audio.playDamage();
        this.showAlert(`${unit.name}: ${reason} (-${amount} HP)`, 'warn');
      }

      if (unit.health <= 0) {
        unit.alive = false;
        unit.selected = false;
        this.unitsLost += 1;
        this.score = Math.max(0, this.score - 250);

        if (unit.carriedCivilians.length > 0) {
          this.score = Math.max(0, this.score - 200 * unit.carriedCivilians.length);
          for (const c of unit.carriedCivilians) {
            c.status = 'stranded';
            c.escortUnit = null;
          }
          unit.carriedCivilians = [];
        }

        this.showAlert(`Unit ${unit.name} incapacitated!`, 'warn');
        FR.Audio.playWarn();

        const nextAlive = this.units.find(u => u.alive);
        if (nextAlive) {
          this.selectUnit(nextAlive.id);
        } else {
          this._triggerLose('All rescue teams have been incapacitated.');
        }
      }
    }

    update(dt) {
      this.animTime += dt;

      if (this.state === 'won') {
        this.evacuation.update(dt);
        return;
      }

      if (this.state !== 'playing') return;

      this.elapsedTime += dt;

      // Countdown timer
      if (this.level.timeLimit > 0) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          this._triggerLose('Mission timer expired before evacuation completed.');
          return;
        }
      }

      // Update subsystems
      this.player.update(dt, this.input.keys);
      for (const u of this.units) {
        u.update(dt, this);
      }
      this.fire.update(dt);
      this.water.update(dt);
      this.obstacles.update(dt);
      this.civilians.update(dt, this.animTime);
      this.evacuation.update(dt);

      // Check safe alternative route bonus
      if (!this.safeRouteBonusAwarded && this.level.safeDetourTiles && this.level.safeDetourTiles.length > 0) {
        for (const u of this.units) {
          if (!u.alive) continue;
          const g = FR.Navigation.worldToGrid(u.x, u.y);
          if (this.level.safeDetourTiles.some(t => t.x === g.gx && t.y === g.gy)) {
            this.safeRouteBonusAwarded = true;
            this.score += 100;
            this.showAlert('Alternative Safe Route Bonus (+100)!', 'info');
            break;
          }
        }
      }

      // Blocked click markers fade
      for (let i = this.blockedMarkers.length - 1; i >= 0; i--) {
        this.blockedMarkers[i].life -= dt;
        if (this.blockedMarkers[i].life <= 0) this.blockedMarkers.splice(i, 1);
      }

      // Level 1 Tutorial Progression
      if (this.level.tutorial) {
        this.tutorialTimer += dt;
        this._updateTutorial();
      }

      // Periodic check for unreachable civilians / blocked evacuation routes
      if (this.level.fireSpreadEnabled) {
        this.reachabilityTimer += dt;
        if (this.reachabilityTimer >= 1.5) {
          this.reachabilityTimer = 0;
          this._checkEvacuationReachability(1.5);
        }
      }

      // Check win condition
      this._checkWinCondition();

      // Update HUD
      this.hud.update(dt);
    }

    _checkEvacuationReachability(elapsedStep) {
      const aliveStarts = this.units
        .filter(u => u.alive)
        .map(u => FR.Navigation.worldToGrid(u.x, u.y));
      if (aliveStarts.length === 0) return;

      const allowWater = this.level.waterEnabled && (this.water.water >= 20 || this.water.stations.length > 0);
      const reachableFromUnits = FR.Navigation.getReachableSet(this, aliveStarts, {
        ignoreObstacles: true,
        allowSuppressible: allowWater
      });

      const cols = FR.Levels.GRID_COLS;
      const evacStarts = [];
      for (const z of this.evacuation.zones) {
        for (let dy = 0; dy < z.h; dy++) {
          for (let dx = 0; dx < z.w; dx++) {
            evacStarts.push({ gx: z.x + dx, gy: z.y + dy });
          }
        }
      }
      const reachableFromEvac = FR.Navigation.getReachableSet(this, evacStarts, {
        ignoreObstacles: true,
        allowSuppressible: allowWater
      });

      // Check if any unit carrying a civilian cannot reach any Evac Zone
      let blockedCritical = false;
      for (const u of this.units) {
        if (!u.alive || u.carriedCivilians.length === 0) continue;
        const ug = FR.Navigation.worldToGrid(u.x, u.y);
        if (!reachableFromEvac.has(ug.gy * cols + ug.gx)) {
          blockedCritical = true;
          break;
        }
      }

      // Check if any stranded civilian is unreachable from both units and evac zones
      if (!blockedCritical) {
        for (const civ of this.civilians.list) {
          if (civ.status !== 'stranded') continue;
          const cg = FR.Navigation.worldToGrid(civ.x, civ.y);
          const key = cg.gy * cols + cg.gx;
          if (!reachableFromUnits.has(key) || !reachableFromEvac.has(key)) {
            blockedCritical = true;
            break;
          }
        }
      }

      if (blockedCritical) {
        this.blockedDuration += elapsedStep;
        if (this.blockedDuration >= 3.0) {
          this._triggerLose('Critical evacuation routes were permanently cut off by wildfire.');
        }
      } else {
        this.blockedDuration = 0;
      }
    }

    _checkWinCondition() {
      const allEvacuated = this.civilians.getEvacuatedCount() === this.civilians.list.length;
      if (!allEvacuated) return;

      if (this.level.requireAllUnitsAtEvac) {
        const aliveUnits = this.units.filter(u => u.alive);
        const allUnitsSafe = aliveUnits.length === this.units.length &&
          aliveUnits.every(u => this.evacuation.isUnitInAnyZone(u));
        if (!allUnitsSafe) {
          this.hud.el.objective.textContent = 'All civilians safe! Now move ALL 3 rescue teams into Evacuation Zones!';
          return;
        }
      }

      this._triggerWin();
    }

    _triggerWin() {
      this.state = 'won';
      const breakdown = [];
      let total = Math.max(0, Math.round(this.score));
      breakdown.push({ label: 'Rescue & Evacuation Actions', value: `+${total}` });

      total += 1000;
      breakdown.push({ label: 'Mission Completed Bonus', value: '+1000' });

      if (this.unitsLost === 0) {
        total += 300;
        breakdown.push({ label: 'All Rescue Units Safe', value: '+300' });
      }

      if (this.level.timeLimit > 0 && this.timeRemaining > 0) {
        total += 200;
        breakdown.push({ label: 'Time Remaining Bonus', value: '+200' });
      }

      this.score = total;

      // Efficiency & Rating
      const avgHp = this.units.reduce((s, u) => s + (u.alive ? u.health : 0), 0) / this.units.length;
      const timeFactor = this.level.timeLimit > 0 ? Math.min(100, 60 + (this.timeRemaining / this.level.timeLimit) * 40) : 100;
      const efficiency = Math.max(40, Math.min(100, Math.round((avgHp * 0.6) + (timeFactor * 0.4) - this.unitsLost * 25)));
      let rating = 'C';
      if (efficiency >= 90 && this.unitsLost === 0) rating = 'S';
      else if (efficiency >= 78) rating = 'A';
      else if (efficiency >= 62) rating = 'B';

      FR.Storage.recordLevelWin(this.level.id, this.score, this.timeRemaining, rating);
      FR.Audio.playWin();
      this.evacuation.triggerVictoryCelebration();
      this.hud.setTutorial(null, null);
      this.hud.update();
      this.hud.showWin({
        levelId: this.level.id,
        evacuated: this.civilians.getEvacuatedCount(),
        totalCivilians: this.civilians.list.length,
        hasTimer: this.level.timeLimit > 0,
        timeRemaining: this.timeRemaining,
        efficiency,
        rating,
        finalScore: this.score,
        breakdown
      });
    }

    _triggerLose(reason) {
      this.state = 'lost';
      FR.Audio.playFail();
      this.hud.setTutorial(null, null);
      this.hud.update();
      this.hud.showLose(reason);
    }

    _updateTutorial() {
      const c1 = this.civilians.list[0];
      const c2 = this.civilians.list[1];
      const u = this.units[0];
      if (!c1 || !c2 || !u) return;

      const evacCount = this.civilians.getEvacuatedCount();
      if (evacCount === 2) {
        this.hud.setTutorial(null, null);
        return;
      }

      const nearC1 = Math.hypot(u.x - c1.x, u.y - c1.y) <= c1.interactionRadius;
      const nearC2 = Math.hypot(u.x - c2.x, u.y - c2.y) <= c2.interactionRadius;

      if (c1.status === 'stranded' && evacCount === 0) {
        if (this.tutorialTimer < 3.5 && !this.player.movedByKeyboard && u.path.length === 0) {
          this.hud.setTutorial('STEP 1-3 // TEAM & MOVEMENT', 'Welcome Coordinator! Unit Alpha is selected (click Alpha or HUD card anytime). Use WASD / Arrow keys or Click a clear forest path to move.');
        } else if (!nearC1) {
          this.hud.setTutorial('STEP 4 // APPROACH CIVILIAN', `Guide Unit Alpha along the northern trail toward ${c1.name} (yellow SOS marker). Avoid orange wildfire tiles!`);
        } else {
          this.hud.setTutorial('STEP 5 // RESCUE INTERACTION', `You reached ${c1.name}! Press E (or click Rescue Civilian) to bring them under escort.`);
        }
      } else if (c1.status === 'rescued') {
        this.hud.setTutorial('STEP 6 // EVACUATE TO SAFETY', `Great! Guide ${c1.name} down to the glowing blue Evacuation Zone at the bottom-left.`);
      } else if (c2.status === 'stranded') {
        if (!nearC2) {
          this.hud.setTutorial('STEP 7 // SECOND RESCUE', `Excellent evacuation! Now navigate East around the fire to reach ${c2.name} and press E.`);
        } else {
          this.hud.setTutorial('STEP 7 // RESCUE SECOND CIVILIAN', `Press E to rescue ${c2.name}!`);
        }
      } else if (c2.status === 'rescued') {
        this.hud.setTutorial('FINAL STEP // COMPLETE EVACUATION', `Bring ${c2.name} back to the blue Evacuation Zone to complete training!`);
      }
    }

    render() {
      const ctx = this.ctx;
      const ts = FR.Levels.TILE_SIZE;
      const cols = FR.Levels.GRID_COLS;
      const rows = FR.Levels.GRID_ROWS;

      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      // 1. Render Terrain Tiles
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const tile = this.map[y][x];
          const px = x * ts;
          const py = y * ts;
          this._renderTile(ctx, tile, x, y, px, py, ts);
        }
      }

      // 2. Render Safe Alternative Route subtle markers if not yet collected
      if (!this.safeRouteBonusAwarded && this.level && this.level.safeDetourTiles) {
        for (const t of this.level.safeDetourTiles) {
          const cx = t.x * ts + ts / 2;
          const cy = t.y * ts + ts / 2;
          ctx.fillStyle = 'rgba(82, 224, 155, 0.22)';
          ctx.beginPath();
          ctx.arc(cx, cy, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Render Evacuation Zones & Rescue Stations
      if (this.evacuation) this.evacuation.render(ctx, this.animTime);

      // 4. Render Water Supply Stations
      if (this.water) this.water.render(ctx);

      // 5. Render Fire & Smoke cells
      if (this.fire) this.fire.renderCells(ctx);

      // 6. Render Obstacles
      if (this.obstacles) this.obstacles.render(ctx);

      // 7. Render Civilians
      const selected = this.getSelectedUnit();
      if (this.civilians) this.civilians.render(ctx, this.animTime, selected);

      // 8. Render Rescue Units
      for (const u of this.units) {
        u.render(ctx, this.animTime);
      }

      // 9. Render Fire & Smoke Particles on top
      if (this.fire) this.fire.renderParticles(ctx);

      // 10. Render Blocked Route Click Markers
      for (const m of this.blockedMarkers) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, m.life);
        ctx.strokeStyle = '#E63946';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(m.x - 10, m.y - 10);
        ctx.lineTo(m.x + 10, m.y + 10);
        ctx.moveTo(m.x + 10, m.y - 10);
        ctx.lineTo(m.x - 10, m.y + 10);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderTile(ctx, tile, gx, gy, px, py, ts) {
      // Base forest floor
      const checker = (gx + gy) % 2 === 0;
      ctx.fillStyle = checker ? '#194531' : '#153B2B';
      ctx.fillRect(px, py, ts, ts);

      if (tile === '=') {
        // Forest dirt trail
        ctx.fillStyle = '#4B4436';
        ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
        ctx.fillStyle = 'rgba(255, 224, 178, 0.08)';
        ctx.fillRect(px + 6, py + 6, ts - 12, ts - 12);
      } else if (tile === '~') {
        // Animated river water
        const wave = Math.sin(this.animTime * 2.6 + gx * 0.7 + gy * 0.9) * 8;
        ctx.fillStyle = '#145C7A';
        ctx.fillRect(px, py, ts, ts);
        ctx.strokeStyle = 'rgba(67, 189, 232, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + 12 + wave * 0.25);
        ctx.quadraticCurveTo(px + ts / 2, py + 8 - wave * 0.25, px + ts - 6, py + 12);
        ctx.moveTo(px + 8, py + 28 - wave * 0.2);
        ctx.quadraticCurveTo(px + ts / 2, py + 32 + wave * 0.2, px + ts - 8, py + 28);
        ctx.stroke();
      } else if (tile === 'B') {
        // Wooden bridge over river
        ctx.fillStyle = '#145C7A';
        ctx.fillRect(px, py, ts, ts);
        ctx.fillStyle = '#7F5539';
        ctx.fillRect(px, py + 4, ts, ts - 8);
        ctx.strokeStyle = '#3E2723';
        ctx.lineWidth = 1.5;
        for (let p = 4; p < ts; p += 8) {
          ctx.beginPath();
          ctx.moveTo(px + p, py + 4);
          ctx.lineTo(px + p, py + ts - 4);
          ctx.stroke();
        }
        ctx.fillStyle = '#B08968';
        ctx.fillRect(px, py + 3, ts, 3);
        ctx.fillRect(px, py + ts - 6, ts, 3);
      } else if (tile === 'X') {
        // Collapsed bridge / barricaded road
        ctx.fillStyle = '#145C7A';
        ctx.fillRect(px, py, ts, ts);
        ctx.fillStyle = '#4A2C18';
        ctx.fillRect(px + 2, py + 6, 12, ts - 12);
        ctx.fillRect(px + ts - 14, py + 6, 12, ts - 12);
        ctx.strokeStyle = '#E63946';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 10, py + 10);
        ctx.lineTo(px + ts - 10, py + ts - 10);
        ctx.moveTo(px + ts - 10, py + 10);
        ctx.lineTo(px + 10, py + ts - 10);
        ctx.stroke();
      } else if (tile === '^') {
        // Rock / cliff boulder
        ctx.fillStyle = '#536068';
        ctx.beginPath();
        ctx.moveTo(px + 8, py + ts - 6);
        ctx.lineTo(px + 14, py + 9);
        ctx.lineTo(px + 28, py + 8);
        ctx.lineTo(px + ts - 6, py + ts - 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#87939A';
        ctx.beginPath();
        ctx.moveTo(px + 14, py + 9);
        ctx.lineTo(px + 28, py + 8);
        ctx.lineTo(px + 23, py + 21);
        ctx.closePath();
        ctx.fill();
      } else if (tile === '#') {
        // Dense green tree canopy
        const sway = Math.sin(this.animTime * 1.6 + gx * 0.8 + gy * 0.5) * 1.2;
        const cx = px + ts / 2 + sway;
        const cy = py + ts / 2;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.arc(cx + 2, cy + 4, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1B5637';
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#236B45';
        ctx.beginPath();
        ctx.arc(cx - 2, cy - 2, 11.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#2E8557';
        ctx.beginPath();
        ctx.arc(cx - 4, cy - 4, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  FR.GameEngine = GameEngine;
})(window.FR = window.FR || {});
