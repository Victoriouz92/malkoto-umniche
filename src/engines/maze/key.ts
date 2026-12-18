import { canMove, type Maze } from '../shared/generators/maze';

// Stop expanding at the locked exit. A key behind it would be unreachable.
export function keyCell(maze: Maze, detour: boolean) {
  const paths = [[maze.start]];
  const seen = new Set([0]);
  let route = paths[0]!;
  for (const path of paths) {
    const from = path[path.length - 1]!;
    if (from.x === maze.goal.x && from.y === maze.goal.y) {
      route = path;
      continue;
    }
    for (const to of [
      { ...from, x: from.x + 1 },
      { ...from, x: from.x - 1 },
      { ...from, y: from.y + 1 },
      { ...from, y: from.y - 1 },
    ]) {
      const index = to.y * maze.cols + to.x;
      if (seen.has(index) || !canMove(maze, from, to)) continue;
      seen.add(index);
      paths.push([...path, to]);
    }
  }
  if (detour) {
    const branch = paths.reverse().find((path) => !route.includes(path[path.length - 1]!));
    if (branch) return branch[branch.length - 1]!;
  }
  return route[Math.floor(route.length / 2)]!;
}
