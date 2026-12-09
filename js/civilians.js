(function (FR) {
  'use strict';

  class Civilian {
    constructor(cfg, index) {
      const ts = FR.Levels.TILE_SIZE;
      this.id = cfg.id;
      this.name = cfg.name;
      this.condition = cfg.condition || 'Stranded';
      this.gx = cfg.x;
      this.gy = cfg.y;
      this.x = cfg.x * ts + ts / 2;
      this.y = cfg.y * ts + ts / 2;
      this.index = index;
      this.health = 100;
      this.status = 'stranded'; // stranded | rescued | evacuated
      this.interactionRadius = 50;
      this.escortUnit = null;
      this.rescueAnim = 0;
      this.evacAnim = 0;
    }

    update(dt, animTime) {
      if (this.rescueAnim > 0) {
        this.rescueAnim = Math.max(0, this.rescueAnim - dt);
      }

      if (this.status === 'rescued' && this.escortUnit) {
        if (!this.escortUnit.alive) {
          // Rescuer went down; civilian drops at current location as stranded again
          this.status = 'stranded';
          this.escortUnit = null;
          return;
        }
        // Smooth follow behind escort unit with slight offset per carried index
        const carriedList = this.escortUnit.carriedCivilians;
        const slot = carriedList.indexOf(this);
        const angle = this.escortUnit.facing + Math.PI + (slot - (carriedList.length - 1) / 2) * 0.55;
        const targetX = this.escortUnit.x + Math.cos(angle) * 20;
        const targetY = this.escortUnit.y + Math.sin(angle) * 20;
        this.x += (targetX - this.x) * Math.min(1, 10 * dt);
        this.y += (targetY - this.y) * Math.min(1, 10 * dt);
      } else if (this.status === 'evacuated') {
        this.evacAnim += dt;
      }
    }

    render(ctx, animTime, nearestUnit) {
      if (this.status === 'evacuated') return;

      const isNearUnit = nearestUnit &&
        this.status === 'stranded' &&
        Math.hypot(nearestUnit.x - this.x, nearestUnit.y - this.y) <= this.interactionRadius;

      // Interaction indicator ring if stranded and unit is nearby
      if (this.status === 'stranded') {
        const pulse = 0.65 + 0.35 * Math.sin(animTime * 5 + this.index);
        ctx.strokeStyle = isNearUnit ? '#FFD166' : 'rgba(255, 209, 102, 0.45)';
        ctx.lineWidth = isNearUnit ? 2.5 : 1.5;
        ctx.setLineDash(isNearUnit ? [] : [4, 4]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, 18 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rescue pop ring
      if (this.rescueAnim > 0) {
        ctx.strokeStyle = `rgba(82, 224, 155, ${this.rescueAnim * 1.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 16 + (1 - this.rescueAnim) * 26, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 8, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Civilian body (jacket)
      ctx.fillStyle = this.status === 'rescued' ? '#43BDE8' : '#FFD166';
      ctx.strokeStyle = '#101E19';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = '#F7D7C4';
      ctx.beginPath();
      ctx.arc(this.x, this.y - 2, 4.8, 0, Math.PI * 2);
      ctx.fill();

      // Waving SOS badge if stranded
      if (this.status === 'stranded') {
        const bob = Math.sin(animTime * 6 + this.index) * 2.5;
        ctx.fillStyle = isNearUnit ? '#52E09B' : '#E63946';
        ctx.beginPath();
        ctx.roundRect(this.x - 18, this.y - 28 + bob, 36, 13, 4);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isNearUnit ? 'PRESS E' : 'SOS', this.x, this.y - 18.5 + bob);
      }
    }
  }

  class CivilianSystem {
    constructor(game) {
      this.game = game;
      this.list = (game.level.civilians || []).map((c, idx) => new Civilian(c, idx));
    }

    update(dt, animTime) {
      for (const civ of this.list) {
        civ.update(dt, animTime);
      }
    }

    getStrandedCount() {
      return this.list.filter(c => c.status === 'stranded').length;
    }

    getCarriedCount() {
      return this.list.filter(c => c.status === 'rescued').length;
    }

    getEvacuatedCount() {
      return this.list.filter(c => c.status === 'evacuated').length;
    }

    getRemainingCount() {
      return this.list.length - this.getEvacuatedCount();
    }

    findNearUnit(unit) {
      if (!unit || !unit.alive) return null;
      let best = null;
      let bestDist = Infinity;
      for (const civ of this.list) {
        if (civ.status !== 'stranded') continue;
        const d = Math.hypot(civ.x - unit.x, civ.y - unit.y);
        if (d <= civ.interactionRadius && d < bestDist) {
          best = civ;
          bestDist = d;
        }
      }
      return best;
    }

    findAtPoint(wx, wy) {
      for (const civ of this.list) {
        if (civ.status === 'evacuated') continue;
        if (Math.hypot(civ.x - wx, civ.y - wy) <= 20) {
          return civ;
        }
      }
      return null;
    }

    render(ctx, animTime, selectedUnit) {
      for (const civ of this.list) {
        civ.render(ctx, animTime, selectedUnit);
      }
    }
  }

  FR.Civilian = Civilian;
  FR.CivilianSystem = CivilianSystem;
})(window.FR = window.FR || {});
