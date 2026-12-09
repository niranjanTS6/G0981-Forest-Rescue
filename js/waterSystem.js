(function (FR) {
  'use strict';

  class WaterSystem {
    constructor(game) {
      this.game = game;
      this.enabled = Boolean(game.level.waterEnabled);
      this.maxWater = game.level.maxWater || 100;
      this.water = this.enabled ? this.maxWater : 0;
      this.stations = (game.level.waterStations || []).map(ws => ({
        ...ws,
        wx: ws.x * FR.Levels.TILE_SIZE + FR.Levels.TILE_SIZE / 2,
        wy: ws.y * FR.Levels.TILE_SIZE + FR.Levels.TILE_SIZE / 2
      }));
      this.sprays = [];
      this.animTime = 0;
    }

    update(dt) {
      this.animTime += dt;

      if (this.enabled) {
        // Refill automatically if any alive unit is standing near a water station
        for (const unit of this.game.units) {
          if (!unit.alive) continue;
          for (const st of this.stations) {
            const dist = Math.hypot(unit.x - st.wx, unit.y - st.wy);
            if (dist < 46 && this.water < this.maxWater) {
              this.water = Math.min(this.maxWater, this.water + 38 * dt);
            }
          }
        }
      }

      for (let i = this.sprays.length - 1; i >= 0; i--) {
        this.sprays[i].life -= dt;
        if (this.sprays[i].life <= 0) {
          this.sprays.splice(i, 1);
        }
      }
    }

    useWater(unit) {
      if (!this.enabled) {
        this.game.showAlert('Water suppression is not equipped in this training/sector level.', 'info');
        return false;
      }

      // Check if standing near a water station to instant-boost refill
      for (const st of this.stations) {
        if (Math.hypot(unit.x - st.wx, unit.y - st.wy) < 52 && this.water < this.maxWater) {
          this.water = this.maxWater;
          FR.Audio.playWater();
          this.game.showAlert(`Refilled water tank at ${st.name}!`, 'info');
          return true;
        }
      }

      if (this.water < 15) {
        this.game.showAlert('Water tank empty! Refill at a blue Water Station.', 'warn');
        FR.Audio.playWarn();
        return false;
      }

      const ug = FR.Navigation.worldToGrid(unit.x, unit.y);
      const targets = [];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const tx = ug.gx + dx;
          const ty = ug.gy + dy;
          const state = this.game.fire.getState(tx, ty);
          if (state > 0) {
            const c = FR.Navigation.gridToWorldCenter(tx, ty);
            const d = Math.hypot(c.x - unit.x, c.y - unit.y);
            if (d <= 88) {
              targets.push({ gx: tx, gy: ty, cx: c.x, cy: c.y, dist: d, state });
            }
          }
        }
      }

      if (targets.length === 0) {
        this.game.showAlert('Move closer to active fire or smoke to spray water.', 'info');
        return false;
      }

      targets.sort((a, b) => a.dist - b.dist);
      const maxHit = targets.slice(0, 3);
      for (const t of maxHit) {
        this.game.fire.suppressTile(t.gx, t.gy, 14);
        this.sprays.push({
          x1: unit.x,
          y1: unit.y,
          x2: t.cx,
          y2: t.cy,
          life: 0.45,
          maxLife: 0.45
        });
      }

      this.water = Math.max(0, this.water - 20);
      FR.Audio.playWater();
      unit.setStatus('Extinguishing');
      return true;
    }

    render(ctx) {
      const ts = FR.Levels.TILE_SIZE;
      const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 3.5);

      for (const st of this.stations) {
        // Blue supply pad
        ctx.fillStyle = 'rgba(34, 152, 255, 0.22)';
        ctx.beginPath();
        ctx.arc(st.wx, st.wy, 18 + pulse * 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#43BDE8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(st.wx, st.wy, 15, 0, Math.PI * 2);
        ctx.stroke();

        // Water tank / hydrant icon
        ctx.fillStyle = '#1E88E5';
        ctx.fillRect(st.wx - 8, st.wy - 8, 16, 16);
        ctx.fillStyle = '#E1F5FE';
        ctx.beginPath();
        ctx.arc(st.wx, st.wy + 1, 4.5, 0, Math.PI * 2);
        ctx.moveTo(st.wx, st.wy - 6);
        ctx.lineTo(st.wx - 4.2, st.wy);
        ctx.lineTo(st.wx + 4.2, st.wy);
        ctx.fill();

        ctx.fillStyle = '#B8EAFF';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('WATER', st.wx, st.wy + ts * 0.46);
      }

      // Active water spray streams
      for (const s of this.sprays) {
        const alpha = s.life / s.maxLife;
        ctx.strokeStyle = `rgba(67, 189, 232, ${alpha * 0.9})`;
        ctx.lineWidth = 6 * alpha + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();

        ctx.fillStyle = `rgba(210, 245, 255, ${alpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(s.x2, s.y2, 12 * (1.2 - alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  FR.WaterSystem = WaterSystem;
})(window.FR = window.FR || {});
