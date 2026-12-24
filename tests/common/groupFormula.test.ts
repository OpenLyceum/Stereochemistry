import { describe, expect, it } from "vitest";
import { cipRanks } from "../../src/common/model/CipRules.js";
import { groupFormula } from "../../src/common/model/groupFormula.js";
import { buildMolecule } from "../../src/common/model/MoleculeBuilder.js";
import { MOLECULE_LIBRARY } from "../../src/common/model/MoleculeLibrary.js";
import { RSModel } from "../../src/configuration/model/RSModel.js";
import { cipExplanationProperty } from "../../src/configuration/view/cipExplanation.js";
import { required } from "./required.js";

describe("ligand descriptions", () => {
  it.each([
    ["lactic-acid", 1, ["OH", "C(=O)OH", "CH3", "H"]],
    ["glyceraldehyde", 1, ["OH", "CH=O", "CH2OH", "H"]],
    ["threonine", 1, ["NH2", "C(=O)OH", "CH(CH3)OH", "H"]],
    ["3-methylhexane", 2, ["CH2CH2CH3", "CH2CH3", "CH3", "H"]],
  ] as const)("writes the ranked groups of %s as formulas", (id, centre, expected) => {
    const { structure } = buildMolecule(required(MOLECULE_LIBRARY.find((entry) => entry.id === id)));
    expect(cipRanks(structure, centre).order.map((ligand) => groupFormula(structure, ligand, centre))).toEqual(
      expected,
    );
  });

  it("omits the empty sets of hydrogens from the CIP explanation", () => {
    const model = new RSModel();
    model.moleculeProperty.value = "3-methylhexane";
    const trace = cipExplanationProperty(model);
    expect(trace.value.join(" ")).toContain("{C,H,H} > {H,H,H}");
    expect(trace.value.join(" ")).not.toContain("{}");
    trace.dispose();
    model.dispose();
  });
});
