(function (FR) {
  'use strict';

  class EvacuationSystem {
    constructor(game) {
      this.game = game;
      const ts = FR.Levels.TILE_SIZE;
      this.zones = (game.level.evacZones || []).map(z => ({
        ...z,
        px: z.x * ts,
        py: z.y * ts,
        pw: z.w * ts,
        ph: z.h * ts,
        cx: (z.x + z.w / 2) * ts,
        cy: (z.y + z.h / 2) * ts,
        highlightTimer: 0
      }));
      this.stations = (game.level.rescueStations || []).map(s => ({
        ...s,
        cx: s.x * ts + ts / 2,
        cy: s.y * ts + ts / 2
      }));
      this.evacFlashes = [];
      this.victoryParticles = [];
    }

    isPointInsideZone(wx, wy, zone) {
      return wx >= zone.px - 6 && wx <= zone.px + zone.pw + 6 &&
             wy >= zone.py - 6 && wy <= zone.py + zone.ph + 6;
    }

    isUnitInAnyZone(unit) {
      return this.zones.some(z => this.isPointInsideZone(unit.x, unit.y, z));
    }

    findZoneAtPoint(wx, wy) {
      return this.zones.find(z => this.isPointInsideZone(wx, wy, z)) || null;
    }

    highlightZone(zone) {
      if (zone) zone.highlightTimer = 2.5;
    }

    triggerVictoryCelebration() {
      for (const z of this.zones) {
        for (let i = 0; i < 45; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 40 + Math.random() * 140;
          const colors = ['#43BDE8', '#FFD166', '#52E09B', '#FF7A24', '#FFFFFF'];
          this.victoryParticles.push({
            x: z.cx,
            y: z.cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 40,
            color: colors[i % colors.length],
            size: 3 + Math.random() * 4,
            life: 2.5 + Math.random() * 1.5,
            maxLife: 4.0
          });
        }
      }
    }

    update(dt) {
      for (const z of this.zones) {
        if (z.highlightTimer > 0) {
          z.highlightTimer = Math.max(0, z.highlightTimer - dt);
        }
      }

      // Check units arriving at Evacuation Zones with carried civilians
      for (const unit of this.game.units) {
        if (!unit.alive) continue;
        const zone = this.zones.find(z => this.isPointInsideZone(unit.x, unit.y, z));
        if (zone && unit.carriedCivilians.length > 0) {
          const evacuatedNow = unit.carriedCivilians.splice(0, unit.carriedCivilians.length);
          for (const civ of evacuatedNow) {
            civ.status = 'evacuated';
            civ.escortUnit = null;
            this.game.onCivilianEvacuated(civ, unit, zone);
            this.evacFlashes.push({ x: zone.cx, y: zone.cy, life: 0.9 });
          }
          unit.setStatus('Evacuated!');
        }
      }

      for (let i = this.evacFlashes.length - 1; i >= 0; i--) {
        this.evacFlashes[i].life -= dt;
        if (this.evacFlashes[i].life <= 0) this.evacFlashes.splice(i, 1);
      }

      for (let i = this.victoryParticles.length - 1; i >= 0; i--) {
        const p = this.victoryParticles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 80 * dt;
        p.life -= dt;
        if (p.life <= 0) this.victoryParticles.splice(i, 1);
      }
    }

    render(ctx, animTime) {
      // Draw Rescue Stations
      for (const st of this.stations) {
        ctx.fillStyle = '#2B3A42';
        ctx.strokeStyle = '#FFD166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(st.cx - 16, st.cy - 14, 32, 28, 5);
        ctx.fill();
        ctx.stroke();

        // Roof cross
        ctx.fillStyle = '#E63946';
        ctx.fillRect(st.cx - 3, st.cy - 9, 6, 18);
        ctx.fillRect(st.cx - 9, st.cy - 3, 18, 6);

        ctx.fillStyle = '#FFD166';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BASE', st.cx, st.cy + 22);
      }

      // Draw Evacuation Zones
      for (const z of this.zones) {
        const pulse = 0.5 + 0.5 * Math.sin(animTime * 4);
        const isHighlighted = z.highlightTimer > 0;

        ctx.fillStyle = isHighlighted
          ? 'rgba(67, 189, 232, 0.36)'
          : `rgba(67, 189, 232, ${0.16 + pulse * 0.1})`;
        ctx.beginPath();
        ctx.roundRect(z.px + 2, z.py + 2, z.pw - 4, z.ph - 4, 8);
        ctx.fill();

        ctx.strokeStyle = isHighlighted ? '#FFD166' : '#43BDE8';
        ctx.lineWidth = isHighlighted ? 3.5 : 2.2;
        ctx.setLineDash([7, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Emergency rescue vehicle parked in corner of zone
        const vx = z.px + z.pw - 24;
        const vy = z.py + 15;
        ctx.fillStyle = '#F1F5F9';
        ctx.strokeStyle = '#101E19';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(vx - 12, vy - 8, 24, 16, 4);
        ctx.fill();
        ctx.stroke();

        // Red stripe on vehicle
        ctx.fillStyle = '#E63946';
        ctx.fillRect(vx - 11, vy - 2, 22, 4);

        // Alternating flashing siren lights
        const flashRed = Math.sin(animTime * 12) > 0;
        ctx.fillStyle = flashRed ? '#E63946' : '#43BDE8';
        ctx.beginPath();
        ctx.arc(vx - 3, vy - 4, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flashRed ? '#43BDE8' : '#E63946';
        ctx.beginPath();
        ctx.arc(vx + 3, vy - 4, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Label
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('EVAC', z.cx - 8, z.cy + 14);
      }

      // Evacuate rings
      for (const fl of this.evacFlashes) {
        ctx.strokeStyle = `rgba(67, 189, 232, ${fl.life})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, (1 - fl.life) * 55 + 15, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Victory fireworks
      for (const p of this.victoryParticles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 1.5));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  FR.EvacuationSystem = EvacuationSystem;
})(window.FR = window.FR || {});
