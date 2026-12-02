export function newId(world: { nextId: number }): number {
  return world.nextId++;
}
