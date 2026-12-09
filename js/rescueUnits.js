(function (FR) {
  'use strict';

  class RescueUnit {
    constructor(cfg, index) {
      const ts = FR.Levels.TILE_SIZE;
      this.id = cfg.id;
      this.name = cfg.name;
      this.index = index;
      this.color = cfg.color || '#FFD166';
      this.x = cfg.x * ts + ts / 2;
      this.y = cfg.y * ts + ts / 2;
      this.speed = cfg.speed || 160;
      this.health = 100;
      this.maxHealth = 100;
      this.capacity = cfg.capacity || 2;
      this.selected = index === 0;
      this.alive = true;
      this.facing = 0;
      this.walkCycle = 0;
      this.isMoving = false;
      this.carriedCivilians = [];
      this.path = [];
      this.objective = 'Standby';
      this.rescueState = 'Ready';
      this.statusTimer = 0;
      this.hazardCooldown = 0;
      this.smokeCooldown = 0;
    }

    setStatus(text, duration = 1.6) {
      this.rescueState = text;
      this.statusTimer = duration;
    }

    setPath(gridPath) {
      this.path = gridPath ? gridPath.slice() : [];
      if (this.path.length > 0) {
        this.objective = 'Moving to Waypoint';
        this.rescueState = 'En Route';
      }
    }

    clearPath() {
      this.path = [];
    }

    update(dt, game) {
      if (!this.alive) return;

      if (this.hazardCooldown > 0) this.hazardCooldown -= dt;
      if (this.smokeCooldown > 0) this.smokeCooldown -= dt;
      if (this.statusTimer > 0) {
        this.statusTimer -= dt;
        if (this.statusTimer <= 0) {
          this.rescueState = this.carriedCivilians.length > 0 ? 'Escorting' : (this.path.length > 0 ? 'En Route' : 'Ready');
        }
      }

      // Check tile under unit for smoke/fire hazards
      const g = FR.Navigation.worldToGrid(this.x, this.y);
      const fireState = game.fire.getState(g.gx, g.gy);
      let speedMult = 1.0;

      if (fireState === FR.FIRE_STATE.SMOKE_WARNING) {
        speedMult = 0.72;
        if (this.smokeCooldown <= 0) {
          this.smokeCooldown = 1.4;
          game.damageUnit(this, 4, 'Smoke inhalation!', true);
        }
      } else if (fireState >= FR.FIRE_STATE.ACTIVE) {
        speedMult = 0.65;
        if (this.hazardCooldown <= 0) {
          this.hazardCooldown = 0.8;
          game.damageUnit(this, 16, 'Burned by wildfire!');
        }
      }

      // Follow waypoint path if no keyboard override
      if (this.path.length > 0) {
        const nextCell = this.path[0];
        if (!FR.Navigation.isTileWalkable(game, nextCell.gx, nextCell.gy)) {
          // Try dynamic reroute to final destination
          const finalGoal = this.path[this.path.length - 1];
          const reroute = FR.Navigation.findPath(game, g.gx, g.gy, finalGoal.gx, finalGoal.gy);
          if (reroute && reroute.length > 0) {
            this.path = reroute;
          } else {
            this.path = [];
            this.isMoving = false;
            this.setStatus('Blocked');
            game.showAlert(`${this.name}: Path blocked by hazard!`, 'warn');
            FR.Audio.playWarn();
            return;
          }
        }

        const target = FR.Navigation.gridToWorldCenter(this.path[0].gx, this.path[0].gy);
        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 5) {
          this.path.shift();
          if (this.path.length === 0) {
            this.isMoving = false;
            this.objective = this.carriedCivilians.length > 0 ? 'Reach Evac Zone' : 'Standby';
          }
        } else {
          const moveDist = Math.min(dist, this.speed * speedMult * dt);
          const vx = (dx / dist) * moveDist;
          const vy = (dy / dist) * moveDist;
          this.facing = Math.atan2(dy, dx);
          FR.Navigation.moveWithCollision(game, this, vx, vy, 11);
          this.isMoving = true;
          this.walkCycle += dt * 12;
        }
      }

      // Update objective label when idle
      if (!this.isMoving && this.path.length === 0 && this.statusTimer <= 0) {
        if (this.carriedCivilians.length > 0) {
          this.objective = 'Head to Evac Zone';
          this.rescueState = 'Escorting';
        } else {
          this.objective = 'Ready for Orders';
          this.rescueState = 'Ready';
        }
      }
    }

    render(ctx, animTime) {
      if (!this.alive) {
        // Incapacitated marker
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.fillStyle = 'rgba(230, 57, 70, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E63946';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(7, 7);
        ctx.moveTo(7, -7);
        ctx.lineTo(-7, 7);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Draw planned waypoint path if selected
      if (this.selected && this.path.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(67, 189, 232, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        for (const step of this.path) {
          const c = FR.Navigation.gridToWorldCenter(step.gx, step.gy);
          ctx.lineTo(c.x, c.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const last = FR.Navigation.gridToWorldCenter(
          this.path[this.path.length - 1].gx,
          this.path[this.path.length - 1].gy
        );
        ctx.fillStyle = '#43BDE8';
        ctx.beginPath();
        ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(this.x, this.y);

      // Selection indicator ring
      if (this.selected) {
        const pulse = 1 + 0.12 * Math.sin(animTime * 6);
        ctx.strokeStyle = '#43BDE8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 17 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 10, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Walk bob
      const bob = this.isMoving ? Math.sin(this.walkCycle) * 1.6 : 0;

      ctx.save();
      ctx.rotate(this.facing);

      // Backpack
      ctx.fillStyle = '#334E58';
      ctx.fillRect(-11, -7, 6, 14);

      // Rescuer body (turnout coat)
      ctx.fillStyle = this.color;
      ctx.strokeStyle = '#101E19';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bob * 0.4, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Reflective stripe
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-4, 8);
      ctx.stroke();

      // Helmet + visor direction
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.arc(2, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(5, -3.5, 3, 7);

      ctx.restore();

      // Health bar & Unit badge above character
      const hpRatio = Math.max(0, this.health / this.maxHealth);
      ctx.fillStyle = 'rgba(10, 18, 15, 0.82)';
      ctx.fillRect(-14, -22, 28, 4.5);
      ctx.fillStyle = hpRatio > 0.5 ? '#52E09B' : (hpRatio > 0.25 ? '#FFD166' : '#E63946');
      ctx.fillRect(-13.5, -21.5, 27 * hpRatio, 3.5);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.name, 0, -25);

      // Carried civilians badge
      if (this.carriedCivilians.length > 0) {
        ctx.fillStyle = '#43BDE8';
        ctx.beginPath();
        ctx.arc(13, -12, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#101E19';
        ctx.font = 'bold 8.5px sans-serif';
        ctx.fillText(String(this.carriedCivilians.length), 13, -9);
      }

      ctx.restore();
    }
  }

  FR.RescueUnit = RescueUnit;
})(window.FR = window.FR || {});
