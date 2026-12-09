(function (FR) {
  'use strict';

  class ObstacleSystem {
    constructor(game) {
      this.game = game;
      this.items = (game.level.obstacles || []).map(cfg => this._createObstacle(cfg));
      this.animTime = 0;
    }

    _createObstacle(cfg) {
      const ts = FR.Levels.TILE_SIZE;
      if (cfg.type === 'falling_tree') {
        return {
          type: 'falling_tree',
          gx: cfg.x,
          gy: cfg.y,
          wx: cfg.x * ts + ts / 2,
          wy: cfg.y * ts + ts / 2,
          interval: cfg.interval || 11,
          warnDuration: cfg.warnDuration || 3.5,
          activeDuration: cfg.activeDuration || 4.0,
          timer: cfg.phase || 0,
          state: 'idle', // idle | warning | fallen
          didImpact: false
        };
      }
      if (cfg.type === 'rolling_log') {
        const sx = cfg.x1 * ts + ts / 2;
        const sy = cfg.y1 * ts + ts / 2;
        const ex = cfg.x2 * ts + ts / 2;
        const ey = cfg.y2 * ts + ts / 2;
        return {
          type: 'rolling_log',
          x1: sx, y1: sy,
          x2: ex, y2: ey,
          x: sx, y: sy,
          dir: 1,
          speed: cfg.speed || 105,
          angle: 0,
          hitCooldown: 0
        };
      }
      if (cfg.type === 'collapsed_road') {
        return {
          type: 'collapsed_road',
          gx: cfg.x,
          gy: cfg.y,
          wx: cfg.x * ts + ts / 2,
          wy: cfg.y * ts + ts / 2
        };
      }
      return cfg;
    }

    isTileBlocked(gx, gy) {
      for (const ob of this.items) {
        if (ob.type === 'falling_tree' && ob.state === 'fallen' && ob.gx === gx && ob.gy === gy) {
          return true;
        }
        if (ob.type === 'collapsed_road' && ob.gx === gx && ob.gy === gy) {
          return true;
        }
      }
      return false;
    }

    update(dt) {
      this.animTime += dt;

      for (const ob of this.items) {
        if (ob.type === 'falling_tree') {
          ob.timer += dt;
          const totalCycle = ob.interval;
          const warnStart = totalCycle - ob.warnDuration - ob.activeDuration;
          const fallStart = totalCycle - ob.activeDuration;
          const t = ob.timer % totalCycle;

          if (t < warnStart) {
            ob.state = 'idle';
            ob.didImpact = false;
          } else if (t < fallStart) {
            ob.state = 'warning';
            ob.didImpact = false;
            ob.warnProgress = (t - warnStart) / ob.warnDuration;
          } else {
            ob.state = 'fallen';
            if (!ob.didImpact) {
              ob.didImpact = true;
              this._checkFallingImpact(ob);
            }
          }
        } else if (ob.type === 'rolling_log') {
          if (ob.hitCooldown > 0) ob.hitCooldown -= dt;
          const tx = ob.dir > 0 ? ob.x2 : ob.x1;
          const ty = ob.dir > 0 ? ob.y2 : ob.y1;
          const dx = tx - ob.x;
          const dy = ty - ob.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 4) {
            ob.dir *= -1;
          } else {
            const step = Math.min(dist, ob.speed * dt);
            ob.x += (dx / dist) * step;
            ob.y += (dy / dist) * step;
            ob.angle += (step / 14) * ob.dir;
          }

          // Check collision with alive units
          if (ob.hitCooldown <= 0) {
            for (const u of this.game.units) {
              if (!u.alive) continue;
              if (Math.hypot(u.x - ob.x, u.y - ob.y) < 24) {
                ob.hitCooldown = 1.4;
                this.game.damageUnit(u, 18, 'Hit by rolling log!');
              }
            }
          }
        }
      }
    }

    _checkFallingImpact(ob) {
      for (const u of this.game.units) {
        if (!u.alive) continue;
        if (Math.hypot(u.x - ob.wx, u.y - ob.wy) < 26) {
          this.game.damageUnit(u, 22, 'Struck by falling tree!');
        }
      }
    }

    hasActiveWarning() {
      return this.items.some(ob => ob.type === 'falling_tree' && ob.state === 'warning');
    }

    render(ctx) {
      const ts = FR.Levels.TILE_SIZE;

      for (const ob of this.items) {
        if (ob.type === 'collapsed_road') {
          const px = ob.gx * ts;
          const py = ob.gy * ts;
          ctx.fillStyle = '#3B2C22';
          ctx.fillRect(px + 3, py + 5, ts - 6, ts - 10);
          ctx.strokeStyle = '#E63946';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 8);
          ctx.lineTo(px + ts - 6, py + ts - 8);
          ctx.moveTo(px + ts - 6, py + 8);
          ctx.lineTo(px + 6, py + ts - 8);
          ctx.stroke();

          ctx.fillStyle = '#FFD166';
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('BLOCKED', ob.wx, py + ts - 3);
        } else if (ob.type === 'falling_tree') {
          if (ob.state === 'warning') {
            const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 14);
            ctx.fillStyle = `rgba(230, 57, 70, ${0.22 + pulse * 0.22})`;
            ctx.beginPath();
            ctx.arc(ob.wx, ob.wy, 18, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#FFD166';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ob.wx, ob.wy, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ob.warnProgress);
            ctx.stroke();

            ctx.fillStyle = '#FFD166';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', ob.wx, ob.wy);
            ctx.textBaseline = 'alphabetic';
          } else if (ob.state === 'fallen') {
            // Fallen trunk across tile
            ctx.save();
            ctx.translate(ob.wx, ob.wy);
            ctx.rotate(0.45);
            ctx.fillStyle = '#5D3A1A';
            ctx.strokeStyle = '#2B190A';
            ctx.lineWidth = 2;
            ctx.fillRect(-17, -6, 34, 12);
            ctx.strokeRect(-17, -6, 34, 12);
            ctx.fillStyle = '#236B45';
            ctx.beginPath();
            ctx.arc(14, 0, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            // Subtle cracked-tree marker
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.arc(ob.wx, ob.wy, 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (ob.type === 'rolling_log') {
          // Track warning line
          ctx.strokeStyle = 'rgba(255, 122, 36, 0.35)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(ob.x1, ob.y1);
          ctx.lineTo(ob.x2, ob.y2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Rolling log sprite
          ctx.save();
          ctx.translate(ob.x, ob.y);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.ellipse(2, 4, 13, 10, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#6F4518';
          ctx.strokeStyle = '#2D1A08';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-12, -14, 24, 28, 5);
          ctx.fill();
          ctx.stroke();

          // Bark rings rotating
          ctx.strokeStyle = '#A47148';
          ctx.lineWidth = 1.5;
          const stripeY = Math.sin(ob.angle) * 8;
          ctx.beginPath();
          ctx.moveTo(-10, stripeY);
          ctx.lineTo(10, stripeY);
          ctx.stroke();

          // Danger indicator
          ctx.fillStyle = '#E63946';
          ctx.beginPath();
          ctx.arc(0, -16, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  FR.ObstacleSystem = ObstacleSystem;
})(window.FR = window.FR || {});
