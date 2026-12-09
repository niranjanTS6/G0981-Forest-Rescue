(function (FR) {
  'use strict';

  class PlayerController {
    constructor(game) {
      this.game = game;
      this.movedByKeyboard = false;
    }

    update(dt, keys) {
      const unit = this.game.getSelectedUnit();
      if (!unit || !unit.alive) return;

      let ix = 0;
      let iy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;

      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;

        // Manual keyboard movement cancels click-to-move waypoint
        unit.clearPath();
        unit.facing = Math.atan2(iy, ix);

        const g = FR.Navigation.worldToGrid(unit.x, unit.y);
        const fireState = this.game.fire.getState(g.gx, g.gy);
        const speedMult = fireState === FR.FIRE_STATE.SMOKE_WARNING ? 0.72 : (fireState >= 2 ? 0.65 : 1.0);

        const step = unit.speed * speedMult * dt;
        const prevX = unit.x;
        const prevY = unit.y;
        FR.Navigation.moveWithCollision(this.game, unit, ix * step, iy * step, 11);

        if (Math.hypot(unit.x - prevX, unit.y - prevY) > 0.1) {
          unit.isMoving = true;
          unit.walkCycle += dt * 12;
          unit.objective = unit.carriedCivilians.length > 0 ? 'Head to Evac Zone' : 'Navigating';
          unit.rescueState = unit.carriedCivilians.length > 0 ? 'Escorting' : 'Moving';
          this.movedByKeyboard = true;
        }
      } else if (unit.path.length === 0) {
        unit.isMoving = false;
      }
    }

    tryRescue() {
      const unit = this.game.getSelectedUnit();
      if (!unit || !unit.alive) return false;

      if (unit.carriedCivilians.length >= unit.capacity) {
        this.game.showAlert(`${unit.name} is at max rescue capacity (${unit.capacity})! Escort to Evac Zone first.`, 'warn');
        FR.Audio.playWarn();
        return false;
      }

      const civ = this.game.civilians.findNearUnit(unit);
      if (!civ) {
        this.game.showAlert('No stranded civilian within rescue range.', 'info');
        return false;
      }

      civ.status = 'rescued';
      civ.escortUnit = unit;
      civ.rescueAnim = 0.7;
      unit.carriedCivilians.push(civ);
      unit.setStatus('Rescued!');
      this.game.onCivilianRescued(civ, unit);
      return true;
    }

    tryUseEquipment() {
      const unit = this.game.getSelectedUnit();
      if (!unit || !unit.alive) return false;
      return this.game.water.useWater(unit);
    }

    switchUnit() {
      const aliveUnits = this.game.units.filter(u => u.alive);
      if (aliveUnits.length <= 1) return;
      const cur = this.game.getSelectedUnit();
      const idx = aliveUnits.indexOf(cur);
      const next = aliveUnits[(idx + 1) % aliveUnits.length];
      this.game.selectUnit(next.id);
      FR.Audio.playSwitch();
    }
  }

  FR.PlayerController = PlayerController;
})(window.FR = window.FR || {});
