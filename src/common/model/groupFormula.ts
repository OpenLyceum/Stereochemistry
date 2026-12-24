/** Condensed structural formulas for the groups attached to an atom. */
import { type Adjacency, adjacency } from "./MoleculeGraph.js";
import type { Structure } from "./structure/Structure.js";

const BOND_SYMBOLS = ["", "", "=", "≡"];

function formula(structure: Structure, graph: Adjacency, atom: number, parent: number): string {
  const symbol = (index: number) => structure.atoms[index]?.element.symbol ?? "";
  const children = (graph[atom] ?? []).filter(({ index }) => index !== parent);
  const heavy = children.filter(({ index }) => symbol(index) !== "H");
  const hydrogens = children.length - heavy.length;
  const branches = heavy.map(
    ({ index, order }) => `${BOND_SYMBOLS[order] ?? ""}${formula(structure, graph, index, atom)}`,
  );
  const last = branches.pop() ?? "";
  const hydrogenText = hydrogens === 0 ? "" : hydrogens === 1 ? "H" : `H${hydrogens}`;
  return `${symbol(atom)}${hydrogenText}${branches.map((branch) => `(${branch})`).join("")}${last}`;
}

/** Formula of the group that starts at `atom`, for example CH2CH3 or C(=O)OH. The graph must be acyclic. */
export function groupFormula(structure: Structure, atom: number, parent: number): string {
  return formula(structure, adjacency(structure), atom, parent);
}
