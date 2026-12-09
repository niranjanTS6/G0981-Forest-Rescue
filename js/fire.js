(function (FR) {
  'use strict';

  const FIRE_STATE = {
    SAFE: 0,
    SMOKE_WARNING: 1,
    ACTIVE: 2,
    HIGH_INTENSITY: 3
  };

  const WIND_VECTORS = {
    N:  { dx: 0, dy: -1, label: 'NORTH ↑' },
    NE: { dx: 1, dy: -1, label: 'NE ↗' },
    E:  { dx: 1, dy: 0,  label: 'EAST →' },
    SE: { dx: 1, dy: 1,  label: 'SE ↘' },
    S:  { dx: 0, dy: 1,  label: 'SOUTH ↓' },
    SW: { dx: -1, dy: 1, label: 'SW ↙' },
    W:  { dx: -1, dy: 0, label: 'WEST ←' },
    NW: { dx: -1, dy: -1, label: 'NW ↖' }
  };

  const WIND_KEYS = Object.keys(WIND_VECTORS);

  class FireSystem {
    constructor(game) {
      this.game = game;
      this.cols = FR.Levels.GRID_COLS;
      this.rows = FR.Levels.GRID_ROWS;
      this.grid = Array.from({ length: this.rows }, () => new Uint8Array(this.cols));
      this.suppressed = Array.from({ length: this.rows }, () => new Float32Array(this.cols));
      this.fireproof = Array.from({ length: this.rows }, () => new Uint8Array(this.cols));
      this.particles = [];
      this.spreadTimer = 0;
      this.windTimer = 0;
      this.wind = game.level.wind || 'E';
      this.animTime = 0;

      this._markFireproofZones();
      this._initFires(game.level.initialFires || []);
    }

    _markFireproofZones() {
      const level = this.game.level;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const tile = level.map[y][x];
          if (tile === '~' || tile === '^' || tile === 'B' || tile === 'X') {
            this.fireproof[y][x] = 1;
          }
        }
      }
      for (const ez of level.evacZones || []) {
        for (let dy = 0; dy < ez.h; dy++) {
          for (let dx = 0; dx < ez.w; dx++) {
            this._setFireproof(ez.x + dx, ez.y + dy);
          }
        }
      }
      for (const st of level.rescueStations || []) {
        this._setFireproof(st.x, st.y);
      }
      for (const ws of level.waterStations || []) {
        this._setFireproof(ws.x, ws.y);
      }
    }

    _setFireproof(gx, gy) {
      if (gx >= 0 && gx < this.cols && gy >= 0 && gy < this.rows) {
        this.fireproof[gy][gx] = 1;
      }
    }

    _initFires(initialFires) {
      for (const f of initialFires) {
        if (f.x >= 0 && f.x < this.cols && f.y >= 0 && f.y < this.rows) {
          if (!this.fireproof[f.y][f.x]) {
            this.grid[f.y][f.x] = f.state || FIRE_STATE.ACTIVE;
          }
        }
      }
    }

    getState(gx, gy) {
      if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return 0;
      return this.grid[gy][gx];
    }

    isSuppressed(gx, gy) {
      if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return false;
      return this.suppressed[gy][gx] > 0;
    }

    suppressTile(gx, gy, duration = 14) {
      if (gx < 0 || gx >= this.cols || gy < 0 || gy >= this.rows) return false;
      const hadFire = this.grid[gy][gx] > 0;
      this.grid[gy][gx] = FIRE_STATE.SAFE;
      this.suppressed[gy][gx] = duration;

      // Spawn steam puffs
      const center = FR.Navigation.gridToWorldCenter(gx, gy);
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: center.x + (Math.random() - 0.5) * 24,
          y: center.y + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 26,
          vy: -18 - Math.random() * 24,
          life: 0.7 + Math.random() * 0.4,
          maxLife: 1.1,
          size: 5 + Math.random() * 6,
          kind: 'steam'
        });
      }
      return hadFire;
    }

    getWindInfo() {
      return WIND_VECTORS[this.wind] || WIND_VECTORS.E;
    }

    update(dt) {
      this.animTime += dt;

      // Decay suppression timers
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          if (this.suppressed[y][x] > 0) {
            this.suppressed[y][x] = Math.max(0, this.suppressed[y][x] - dt);
          }
        }
      }

      // Dynamic wind shifts (Level 5)
      if (this.game.level.dynamicWind) {
        this.windTimer += dt;
        const interval = this.game.level.windShiftInterval || 26;
        if (this.windTimer >= interval) {
          this.windTimer = 0;
          const curIdx = WIND_KEYS.indexOf(this.wind);
          const nextIdx = (curIdx + 2) % WIND_KEYS.length;
          this.wind = WIND_KEYS[nextIdx];
          this.game.showAlert(`Wind shifted ${this.getWindInfo().label}!`, 'info');
          FR.Audio.playWarn();
        }
      }

      // Wildfire grid propagation
      if (this.game.level.fireSpreadEnabled) {
        this.spreadTimer += dt;
        const interval = this.game.level.fireSpreadInterval || 7.0;
        if (this.spreadTimer >= interval) {
          this.spreadTimer = 0;
          this._propagateStep();
        }
      }

      // Emit ambient fire & smoke particles
      this._emitParticles(dt);
      this._updateParticles(dt);
    }

    _propagateStep() {
      const next = this.grid.map(row => new Uint8Array(row));
      const windVec = this.getWindInfo();
      const map = this.game.map;
      const dirs = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1]
      ];

      // Escalate existing smoke warnings and active fires gradually
      for (let y = 1; y < this.rows - 1; y++) {
        for (let x = 1; x < this.cols - 1; x++) {
          const cur = this.grid[y][x];
          if (cur === FIRE_STATE.SMOKE_WARNING) {
            // Smoke warning turns into Active Fire unless on dirt trail (takes 50% chance)
            const tile = map[y][x];
            if (tile !== '=' || Math.random() < 0.55) {
              next[y][x] = FIRE_STATE.ACTIVE;
            }
          } else if (cur === FIRE_STATE.ACTIVE) {
            if (Math.random() < 0.45) {
              next[y][x] = FIRE_STATE.HIGH_INTENSITY;
            }
          }

          if (cur >= FIRE_STATE.ACTIVE) {
            for (const [dx, dy] of dirs) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx <= 0 || nx >= this.cols - 1 || ny <= 0 || ny >= this.rows - 1) continue;
              if (this.fireproof[ny][nx] || this.suppressed[ny][nx] > 0) continue;
              if (this.grid[ny][nx] !== FIRE_STATE.SAFE) continue;

              // Never ignite directly on top of a unit or unrescued civilian instantly; warn via smoke first
              const tile = map[ny][nx];
              if (tile !== '#' && tile !== '.' && tile !== '=') continue;

              const isDiagonal = dx !== 0 && dy !== 0;
              if (isDiagonal && cur < FIRE_STATE.HIGH_INTENSITY) continue;

              let chance = tile === '#' ? 0.36 : (tile === '.' ? 0.24 : 0.12);
              // Wind boost along wind direction
              const dot = dx * windVec.dx + dy * windVec.dy;
              if (dot > 0) chance += 0.28;
              else if (dot < 0) chance -= 0.14;

              if (cur === FIRE_STATE.HIGH_INTENSITY) chance += 0.12;

              if (Math.random() < chance) {
                next[ny][nx] = FIRE_STATE.SMOKE_WARNING;
              }
            }
          }
        }
      }

      this.grid = next;
    }

    _emitParticles(dt) {
      if (this.particles.length > 260) return;
      const ts = FR.Levels.TILE_SIZE;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const state = this.grid[y][x];
          if (state === 0) continue;
          const rate = state === 1 ? 1.5 : state === 2 ? 3.5 : 5.5;
          if (Math.random() < rate * dt) {
            const wind = this.getWindInfo();
            const px = x * ts + 8 + Math.random() * (ts - 16);
            const py = y * ts + 10 + Math.random() * (ts - 16);
            const isSmoke = state === 1 || Math.random() < 0.55;
            this.particles.push({
              x: px,
              y: py,
              vx: wind.dx * (12 + Math.random() * 14) + (Math.random() - 0.5) * 10,
              vy: -14 - Math.random() * 18 + wind.dy * 6,
              life: isSmoke ? 1.1 + Math.random() * 0.6 : 0.45 + Math.random() * 0.3,
              maxLife: isSmoke ? 1.7 : 0.75,
              size: isSmoke ? 5 + Math.random() * 6 : 2 + Math.random() * 3,
              kind: isSmoke ? 'smoke' : 'ember'
            });
          }
        }
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    getDangerMetrics() {
      let activeCount = 0;
      let smokeCount = 0;
      for (let y = 1; y < this.rows - 1; y++) {
        for (let x = 1; x < this.cols - 1; x++) {
          const s = this.grid[y][x];
          if (s === 1) smokeCount++;
          else if (s >= 2) activeCount += (s === 3 ? 1.5 : 1);
        }
      }
      const ratio = Math.min(100, Math.round(((activeCount * 1.4 + smokeCount * 0.4) / 55) * 100));
      let level = 'SAFE';
      let colorClass = 'danger-green';
      if (ratio >= 65) {
        level = 'CRITICAL';
        colorClass = 'danger-red';
      } else if (ratio >= 40) {
        level = 'HIGH RISK';
        colorClass = 'danger-orange';
      } else if (ratio >= 18) {
        level = 'WARNING';
        colorClass = 'danger-yellow';
      }
      return { percent: Math.max(8, ratio), level, colorClass, activeCount };
    }

    renderCells(ctx) {
      const ts = FR.Levels.TILE_SIZE;
      const t = this.animTime;

      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const state = this.grid[y][x];
          const px = x * ts;
          const py = y * ts;

          if (this.suppressed[y][x] > 0 && state === 0) {
            ctx.fillStyle = 'rgba(67, 189, 232, 0.16)';
            ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
            continue;
          }

          if (state === FIRE_STATE.SAFE) continue;

          if (state === FIRE_STATE.SMOKE_WARNING) {
            ctx.fillStyle = 'rgba(135, 147, 154, 0.34)';
            ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
            continue;
          }

          // Active or High-Intensity fire glow
          const pulse = 0.8 + 0.2 * Math.sin(t * 7 + x * 0.9 + y * 1.3);
          const cx = px + ts / 2;
          const cy = py + ts / 2;

          ctx.fillStyle = state === FIRE_STATE.HIGH_INTENSITY
            ? `rgba(230, 57, 70, ${0.42 * pulse})`
            : `rgba(255, 122, 36, ${0.34 * pulse})`;
          ctx.fillRect(px, py, ts, ts);

          // Draw layered animated flames
          const flameCount = state === FIRE_STATE.HIGH_INTENSITY ? 3 : 2;
          for (let f = 0; f < flameCount; f++) {
            const offset = (f - (flameCount - 1) / 2) * 10;
            const flicker = Math.sin(t * 11 + x * 2 + y * 3 + f * 2.1) * 3;
            const fh = (state === FIRE_STATE.HIGH_INTENSITY ? 17 : 13) + flicker;

            // Outer orange-red flame
            ctx.beginPath();
            ctx.moveTo(cx + offset - 8, cy + 10);
            ctx.quadraticCurveTo(cx + offset - 10, cy - 2, cx + offset + flicker * 0.5, cy - fh);
            ctx.quadraticCurveTo(cx + offset + 10, cy - 2, cx + offset + 8, cy + 10);
            ctx.closePath();
            ctx.fillStyle = state === FIRE_STATE.HIGH_INTENSITY ? '#E63946' : '#FF7A24';
            ctx.fill();

            // Inner yellow core
            ctx.beginPath();
            ctx.moveTo(cx + offset - 4, cy + 9);
            ctx.quadraticCurveTo(cx + offset - 5, cy + 1, cx + offset, cy - fh * 0.58);
            ctx.quadraticCurveTo(cx + offset + 5, cy + 1, cx + offset + 4, cy + 9);
            ctx.closePath();
            ctx.fillStyle = '#FFD166';
            ctx.fill();
          }
        }
      }
    }

    renderParticles(ctx) {
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        if (p.kind === 'smoke') {
          ctx.fillStyle = `rgba(135, 147, 154, ${alpha * 0.36})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.4 - alpha * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'steam') {
          ctx.fillStyle = `rgba(190, 238, 255, ${alpha * 0.55})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 209, 102, ${alpha * 0.9})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  FR.FIRE_STATE = FIRE_STATE;
  FR.FireSystem = FireSystem;
})(window.FR = window.FR || {});
