import { describe, expect, it } from "vitest";
import { ChiralityModel } from "../../src/chirality/model/ChiralityModel.js";
import { chiralityReadouts } from "../../src/chirality/view/ChiralityScreenSummaryContent.js";
import { buildMolecule } from "../../src/common/model/MoleculeBuilder.js";
import { adjacency, type BuiltMolecule, positionAt } from "../../src/common/model/MoleculeGraph.js";
import { CHIRALITY_MOLECULES } from "../../src/common/model/MoleculeLibrary.js";
import { distance } from "../../src/common/model/structure/Geometry.js";
import { Rotation3 } from "../../src/common/model/structure/Rotation3.js";
import { wedgeBondStyle } from "../../src/common/model/wedgeBondStyle.js";
import { RSModel } from "../../src/configuration/model/RSModel.js";
import { required } from "./required.js";
import { reversePropertyListeners } from "./reversePropertyListeners.js";

describe("chirality comparison", () => {
  it.each(["2-propanol", "3-pentanol"] as const)("explains incomplete rigid overlap for achiral %s", (id) => {
    const model = new ChiralityModel();
    const readouts = chiralityReadouts(model);
    try {
      model.moleculeProperty.value = id;
      model.superimpose();
      expect(readouts.resultProperty.value).toBe("");
      model.step(1.5);
      expect(model.alignmentRmsdProperty.value).toBeLessThan(1e-4);
      expect(model.isChiralProperty.value).toBe(false);
      expect(model.alignmentResidualProperty.value).toBe("hydrogens");
      expect(readouts.resultProperty.value).toContain("remaining hydrogens");
      model.separate();
      expect(readouts.resultProperty.value).toBe("");
      expect(model.alignmentResidualProperty.value).toBe("none");
    } finally {
      for (const property of Object.values(readouts)) {
        property.dispose();
      }
      model.dispose();
    }
  });

  it("superimposes meso dibromobutane and reports RR as chiral", () => {
    const model = new ChiralityModel();
    try {
      model.moleculeProperty.value = "2,3-dibromobutane-meso";
      model.superimpose();
      model.step(1.5);
      expect(model.completedProperty.value).toBe(true);
      expect(model.isChiralProperty.value).toBe(false);
      expect(model.alignmentRmsdProperty.value).toBeLessThan(0.5);
      expect(model.alignmentResidualProperty.value).toBe("none");

      model.moleculeProperty.value = "2,3-dibromobutane-RR";
      model.superimpose();
      model.step(1.5);
      expect(model.completedProperty.value).toBe(true);
      expect(model.isChiralProperty.value).toBe(true);
      expect(model.mirrorView.haloAtomsProperty.value.length).toBeGreaterThan(0);

      model.swapGroups(1);
      expect(model.isChiralProperty.value).toBe(false);
    } finally {
      model.dispose();
    }
  });
});

/** Closest pair of atoms separated by at least three bonds. */
function closestContact({ structure, positions }: BuiltMolecule): number {
  const graph = adjacency(structure);
  return Math.min(
    ...structure.atoms.flatMap((_, a) => {
      const near = new Set(
        (graph[a] ?? []).flatMap(({ index }) => [index, ...(graph[index] ?? []).map((n) => n.index)]),
      );
      return structure.atoms.flatMap((_atom, b) =>
        b > a && !near.has(b) ? [distance(positionAt(positions, a), positionAt(positions, b))] : [],
      );
    }),
  );
}

describe("chirality after exchanging groups", () => {
  it.each(CHIRALITY_MOLECULES.filter(({ stereo }) => stereo && stereo.length > 0))(
    "keeps $id uncrowded and explains the superposition",
    ({ id }) => {
      const model = new ChiralityModel();
      const readouts = chiralityReadouts(model);
      try {
        model.moleculeProperty.value = id;
        const centres = [...model.descriptorProperty.value.keys()];
        for (const centre of [...centres, ...centres]) {
          const before = model.descriptorProperty.value.get(centre);
          model.swapGroups(centre);
          expect(model.descriptorProperty.value.get(centre)).not.toBe(before);
          expect(model.moleculeProperty.value).toBe("custom");
          expect(readouts.nameProperty.value).toBe("Custom");
          expect(closestContact(model.builtProperty.value)).toBeGreaterThan(1.8);
          model.superimpose();
          model.step(1.5);
          expect(readouts.resultProperty.value).toContain(
            model.isChiralProperty.value ? "Not superimposable" : "chiral",
          );
          if (!model.isChiralProperty.value) {
            expect(model.alignmentResidualProperty.value).toBe("none");
          }
        }
      } finally {
        model.dispose();
      }
    },
  );

  it("does not blame hydrogens when heavier groups are out of line", () => {
    const model = new ChiralityModel();
    const readouts = chiralityReadouts(model);
    try {
      const meso = required(CHIRALITY_MOLECULES.find(({ id }) => id === "2,3-dibromobutane-meso"));
      model.builtProperty.value = buildMolecule({ ...meso, torsions: [{ atoms: [0, 1, 2, 3], degrees: 60 }] });
      model.superimpose();
      model.step(1.5);
      expect(model.isChiralProperty.value).toBe(false);
      expect(model.alignmentResidualProperty.value).toBe("groups");
      expect(readouts.resultProperty.value).toContain("carbon–carbon bond");
      expect(readouts.resultProperty.value).not.toContain("hydrogen");
    } finally {
      model.dispose();
    }
  });

  it("restores a preset after an edit and shows the descriptor of a single stereocentre", () => {
    const model = new ChiralityModel();
    const readouts = chiralityReadouts(model);
    try {
      model.moleculeProperty.value = "2-butanol";
      expect(readouts.descriptorProperty.value).toBe("(R)");
      model.swapGroups(1);
      expect(readouts.descriptorProperty.value).toBe("(S)");
      model.moleculeProperty.value = "2-butanol";
      expect(readouts.descriptorProperty.value).toBe("(R)");
      model.swapGroups(1);
      model.reset();
      expect(model.moleculeProperty.value).toBe("bromochlorofluoromethane");
      expect(readouts.descriptorProperty.value).toBe("(R)");
    } finally {
      model.dispose();
    }
  });
});

describe("R/S view geometry", () => {
  it("keeps the picked atom on the selected stereocentre", () => {
    const model = new RSModel();
    const picked = model.stereoViewModel.pickedAtomProperty;
    try {
      model.moleculeProperty.value = "threonine";
      picked.value = 1;
      model.selectNextCentre();
      expect(model.centreProperty.value).toBe(2);
      expect(picked.value).toBe(2);
      picked.value = 1;
      expect(model.centreProperty.value).toBe(1);
      model.selectNextCentre();
      model.selectNextCentre();
      expect(picked.value).toBe(1);
      model.moleculeProperty.value = "2-propanol";
      model.selectNextCentre();
      expect(model.centreProperty.value).toBeNull();
    } finally {
      model.dispose();
    }
  });

  it("selects a valid centre when switching from an achiral to a multi-centre molecule", () => {
    const model = new RSModel();
    try {
      model.moleculeProperty.value = "2-propanol";
      expect(model.centreProperty.value).toBeNull();
      reversePropertyListeners(model.builtProperty);
      model.moleculeProperty.value = "threonine";
      expect(model.stereocentresProperty.value).toEqual([1, 2]);
      expect(model.centreProperty.value).toBe(1);
      expect(model.configurationProperty.value).not.toBeNull();
      model.centreProperty.value = 2;
      model.reset();
      expect(model.moleculeProperty.value).toBe("2-butanol");
      expect(model.centreProperty.value).toBe(1);
    } finally {
      model.dispose();
    }
  });

  it("turns priority 4 away from the viewer", () => {
    const model = new RSModel();
    try {
      model.orientLowestAway();
      model.step(0.2);
      model.step(1);
      expect(model.lowestDirectionProperty.value?.[2]).toBeLessThan(-0.95);
    } finally {
      model.dispose();
    }
  });

  it("classifies rotated bonds by depth relative to the centre", () => {
    const rotation = Rotation3.aboutAxis([1, 0, 0], 90);
    expect(wedgeBondStyle(rotation.apply(0, 1, 0, [0, 0, 0])[2])).toBe("solid");
    expect(wedgeBondStyle(rotation.apply(0, -1, 0, [0, 0, 0])[2])).toBe("hashed");
    expect(wedgeBondStyle(rotation.apply(1, 0, 0, [0, 0, 0])[2])).toBe("plain");
    expect(wedgeBondStyle(0.3)).toBe("plain");
    expect(wedgeBondStyle(-0.3)).toBe("plain");
  });
});
