(function (FR) {
  'use strict';

  const BLOCKED_TERRAIN = new Set(['#', '^', '~', 'X']);

  function getTileAt(map, gx, gy) {
    if (gy < 0 || gy >= map.length || gx < 0 || gx >= map[0].length) {
      return '#';
    }
    return map[gy][gx];
  }

  function isTerrainWalkable(tile) {
    return !BLOCKED_TERRAIN.has(tile);
  }

  function isTileWalkable(game, gx, gy, options = {}) {
    const map = game.map;
    const tile = getTileAt(map, gx, gy);
    if (!isTerrainWalkable(tile)) return false;

    if (!options.ignoreFire && game.fire) {
      const fState = game.fire.getState(gx, gy);
      if (fState >= 2) {
        // Active fire or high-intensity fire blocks safe navigation
        if (!options.allowSuppressible || !game.level.waterEnabled) {
          return false;
        }
      }
    }

    if (!options.ignoreObstacles && game.obstacles) {
      if (game.obstacles.isTileBlocked(gx, gy)) {
        return false;
      }
    }

    return true;
  }

  function worldToGrid(wx, wy) {
    const ts = FR.Levels.TILE_SIZE;
    return {
      gx: Math.floor(wx / ts),
      gy: Math.floor(wy / ts)
    };
  }

  function gridToWorldCenter(gx, gy) {
    const ts = FR.Levels.TILE_SIZE;
    return {
      x: gx * ts + ts / 2,
      y: gy * ts + ts / 2
    };
  }

  // Circle-vs-tile collision check with smooth axis sliding
  function canStandAt(game, wx, wy, radius = 12) {
    const ts = FR.Levels.TILE_SIZE;
    const minGx = Math.floor((wx - radius) / ts);
    const maxGx = Math.floor((wx + radius) / ts);
    const minGy = Math.floor((wy - radius) / ts);
    const maxGy = Math.floor((wy + radius) / ts);

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (!isTileWalkable(game, gx, gy)) {
          // Precise AABB vs circle check
          const rx = gx * ts;
          const ry = gy * ts;
          const closestX = Math.max(rx, Math.min(wx, rx + ts));
          const closestY = Math.max(ry, Math.min(wy, ry + ts));
          const dx = wx - closestX;
          const dy = wy - closestY;
          if (dx * dx + dy * dy < radius * radius) {
            return false;
          }
        }
      }
    }
    return true;
  }

  function moveWithCollision(game, entity, dx, dy, radius = 12) {
    const nextX = entity.x + dx;
    if (canStandAt(game, nextX, entity.y, radius)) {
      entity.x = nextX;
    }
    const nextY = entity.y + dy;
    if (canStandAt(game, entity.x, nextY, radius)) {
      entity.y = nextY;
    }
  }

  // A* pathfinding on the tile grid (4-directional + safe diagonal when corners are clear)
  function findPath(game, startGx, startGy, goalGx, goalGy, options = {}) {
    const cols = FR.Levels.GRID_COLS;
    const rows = FR.Levels.GRID_ROWS;

    if (goalGx < 0 || goalGx >= cols || goalGy < 0 || goalGy >= rows) return null;
    if (!isTileWalkable(game, goalGx, goalGy, options)) return null;
    if (startGx === goalGx && startGy === goalGy) return [{ gx: goalGx, gy: goalGy }];

    const key = (x, y) => y * cols + x;
    const startKey = key(startGx, startGy);
    const goalKey = key(goalGx, goalGy);

    const open = [{ gx: startGx, gy: startGy, g: 0, f: Math.abs(goalGx - startGx) + Math.abs(goalGy - startGy) }];
    const gScore = new Map([[startKey, 0]]);
    const cameFrom = new Map();
    const closed = new Set();

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
    ];

    while (open.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const current = open.splice(bestIdx, 1)[0];
      const cKey = key(current.gx, current.gy);

      if (cKey === goalKey) {
        const path = [];
        let trace = goalKey;
        while (trace !== undefined && trace !== startKey) {
          const tx = trace % cols;
          const ty = Math.floor(trace / cols);
          path.unshift({ gx: tx, gy: ty });
          trace = cameFrom.get(trace);
        }
        return path;
      }

      closed.add(cKey);

      for (const [dx, dy, cost] of dirs) {
        const nx = current.gx + dx;
        const ny = current.gy + dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const nKey = key(nx, ny);
        if (closed.has(nKey)) continue;

        if (!isTileWalkable(game, nx, ny, options)) continue;

        // Prevent corner cutting across blocked diagonal neighbors
        if (dx !== 0 && dy !== 0) {
          if (!isTileWalkable(game, current.gx + dx, current.gy, options) ||
              !isTileWalkable(game, current.gx, current.gy + dy, options)) {
            continue;
          }
        }

        // Slight penalty for smoke tiles so pathfinder prefers clean air when available
        let extraCost = 0;
        if (game.fire && game.fire.getState(nx, ny) === 1) {
          extraCost = 1.6;
        }
        // Slight preference for dirt trails
        const tile = getTileAt(game.map, nx, ny);
        if (tile === '=') extraCost -= 0.05;

        const tentativeG = current.g + cost + extraCost;
        if (!gScore.has(nKey) || tentativeG < gScore.get(nKey)) {
          cameFrom.set(nKey, cKey);
          gScore.set(nKey, tentativeG);
          const h = Math.hypot(goalGx - nx, goalGy - ny);
          const existing = open.find(n => n.gx === nx && n.gy === ny);
          if (existing) {
            existing.g = tentativeG;
            existing.f = tentativeG + h;
          } else {
            open.push({ gx: nx, gy: ny, g: tentativeG, f: tentativeG + h });
          }
        }
      }
    }

    return null;
  }

  // BFS to find all reachable tiles from a set of start coordinates
  function getReachableSet(game, starts, options = {}) {
    const cols = FR.Levels.GRID_COLS;
    const rows = FR.Levels.GRID_ROWS;
    const visited = new Set();
    const queue = [];

    for (const s of starts) {
      const k = s.gy * cols + s.gx;
      if (!visited.has(k)) {
        visited.add(k);
        queue.push(s);
      }
    }

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dx, dy] of dirs) {
        const nx = cur.gx + dx;
        const ny = cur.gy + dy;
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        const k = ny * cols + nx;
        if (visited.has(k)) continue;
        if (!isTileWalkable(game, nx, ny, options)) continue;
        visited.add(k);
        queue.push({ gx: nx, gy: ny });
      }
    }
    return visited;
  }

  FR.Navigation = {
    getTileAt,
    isTerrainWalkable,
    isTileWalkable,
    worldToGrid,
    gridToWorldCenter,
    canStandAt,
    moveWithCollision,
    findPath,
    getReachableSet
  };
})(window.FR = window.FR || {});
