import { describe, expect, it } from "vitest";
import { ChiralityModel } from "../../src/chirality/model/ChiralityModel.js";
import { chiralityReadouts } from "../../src/chirality/view/ChiralityScreenSummaryContent.js";
import { Rotation3 } from "../../src/common/model/structure/Rotation3.js";
import { wedgeBondStyle } from "../../src/common/model/wedgeBondStyle.js";
import { RSModel } from "../../src/configuration/model/RSModel.js";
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
      expect(readouts.resultProperty.value).toContain("bond rotation");
      model.separate();
      expect(readouts.resultProperty.value).toBe("");
      expect(model.hasAlignmentResidualProperty.value).toBe(false);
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
      expect(model.hasAlignmentResidualProperty.value).toBe(false);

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

describe("R/S view geometry", () => {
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
