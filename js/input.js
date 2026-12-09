(function (FR) {
  'use strict';

  class InputManager {
    constructor(canvas, game) {
      this.canvas = canvas;
      this.game = game;
      this.keys = new Set();

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onCanvasClick = this._onCanvasClick.bind(this);

      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      this.canvas.addEventListener('click', this._onCanvasClick);
    }

    destroy() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      this.canvas.removeEventListener('click', this._onCanvasClick);
    }

    _onKeyDown(e) {
      if (!this.game.activeScreen) return;

      if (e.code === 'Escape') {
        e.preventDefault();
        this.game.togglePause();
        return;
      }

      if (e.code === 'KeyR') {
        e.preventDefault();
        this.game.restart();
        return;
      }

      if (this.game.state !== 'playing') return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      this.keys.add(e.code);

      if (!e.repeat) {
        if (e.code === 'KeyE') {
          this.game.player.tryRescue();
        } else if (e.code === 'Space') {
          this.game.player.tryUseEquipment();
        } else if (e.code === 'KeyQ') {
          this.game.player.switchUnit();
        }
      }
    }

    _onKeyUp(e) {
      this.keys.delete(e.code);
    }

    _getCanvasCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      return {
        wx: (e.clientX - rect.left) * scaleX,
        wy: (e.clientY - rect.top) * scaleY
      };
    }

    _onCanvasClick(e) {
      if (this.game.state !== 'playing') return;

      const { wx, wy } = this._getCanvasCoords(e);

      // 1. Check if clicked a rescue unit
      const clickedUnit = this.game.units.find(
        u => u.alive && Math.hypot(u.x - wx, u.y - wy) <= 20
      );
      if (clickedUnit) {
        this.game.selectUnit(clickedUnit.id);
        this.game.hud.hideInspect();
        FR.Audio.playSwitch();
        return;
      }

      // 2. Check if clicked a civilian (inspect + rescue if close or route to them)
      const clickedCiv = this.game.civilians.findAtPoint(wx, wy);
      if (clickedCiv) {
        this.game.hud.showInspect(
          clickedCiv.name,
          `Status: ${clickedCiv.status.toUpperCase()} | Condition: ${clickedCiv.condition} | Health: ${clickedCiv.health}%`
        );
        const sel = this.game.getSelectedUnit();
        if (sel && sel.alive) {
          if (clickedCiv.status === 'stranded' && Math.hypot(sel.x - clickedCiv.x, sel.y - clickedCiv.y) <= clickedCiv.interactionRadius) {
            this.game.player.tryRescue();
          } else {
            const ug = FR.Navigation.worldToGrid(sel.x, sel.y);
            const cg = FR.Navigation.worldToGrid(clickedCiv.x, clickedCiv.y);
            const path = FR.Navigation.findPath(this.game, ug.gx, ug.gy, cg.gx, cg.gy);
            if (path) {
              sel.setPath(path);
              FR.Audio.playClick();
            } else {
              this.game.addBlockedMarker(wx, wy);
              this.game.showAlert('Route to civilian is blocked by fire or terrain!', 'warn');
              FR.Audio.playWarn();
            }
          }
        }
        return;
      }

      this.game.hud.hideInspect();

      // 3. Check if clicked an evacuation zone (highlight & identify + route selected unit)
      const clickedZone = this.game.evacuation.findZoneAtPoint(wx, wy);
      if (clickedZone) {
        this.game.evacuation.highlightZone(clickedZone);
        this.game.showAlert(`Destination: ${clickedZone.name} — Bring rescued civilians here!`, 'info');
        const sel = this.game.getSelectedUnit();
        if (sel && sel.alive) {
          const ug = FR.Navigation.worldToGrid(sel.x, sel.y);
          const zg = FR.Navigation.worldToGrid(wx, wy);
          const path = FR.Navigation.findPath(this.game, ug.gx, ug.gy, zg.gx, zg.gy);
          if (path) sel.setPath(path);
        }
        FR.Audio.playClick();
        return;
      }

      // 4. Click safe location to move selected unit
      const sel = this.game.getSelectedUnit();
      if (!sel || !sel.alive) return;

      const ug = FR.Navigation.worldToGrid(sel.x, sel.y);
      const tg = FR.Navigation.worldToGrid(wx, wy);
      const path = FR.Navigation.findPath(this.game, ug.gx, ug.gy, tg.gx, tg.gy);
      if (path) {
        sel.setPath(path);
        FR.Audio.playClick();
      } else {
        this.game.addBlockedMarker(wx, wy);
        this.game.showAlert('Route blocked! Choose a safe clear path.', 'warn');
        FR.Audio.playWarn();
      }
    }
  }

  FR.InputManager = InputManager;
})(window.FR = window.FR || {});
