/** Relative steric crowding, used to choose between rigid conformations of one molecule. */
import { STERIC_SETTINGS as SETTINGS } from "../../StereochemistryConstants.js";
import { adjacency, positionAt } from "./MoleculeGraph.js";
import { distance } from "./structure/Geometry.js";
import type { Structure } from "./structure/Structure.js";

/**
 * Sum a steep repulsion over atom pairs separated by three or more bonds. The value
 * is only meaningful when compared with another geometry of the same structure.
 */
export function stericCrowding(structure: Structure, positions: Float64Array): number {
  const graph = adjacency(structure);
  let total = 0;
  for (const [a, { element }] of structure.atoms.entries()) {
    const near = new Set((graph[a] ?? []).flatMap(({ index }) => [index, ...(graph[index] ?? []).map((n) => n.index)]));
    for (const [b, { element: other }] of structure.atoms.entries()) {
      if (b > a && !near.has(b)) {
        const contact = element.vdwRadius + other.vdwRadius;
        total +=
          (contact / distance(positionAt(positions, a), positionAt(positions, b))) ** SETTINGS.REPULSION_EXPONENT;
      }
    }
  }
  return total;
}
