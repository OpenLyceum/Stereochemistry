import { CanvasNode, Display, Node } from "scenerystack/scenery";
import { describe, expect, it } from "vitest";
import { ChallengeModel } from "../../src/challenge/model/ChallengeModel.js";
import { ChallengeScreenView } from "../../src/challenge/view/ChallengeScreenView.js";
import { ChiralityModel } from "../../src/chirality/model/ChiralityModel.js";
import { ChiralityScreenView } from "../../src/chirality/view/ChiralityScreenView.js";
import { RSModel } from "../../src/configuration/model/RSModel.js";
import { RSScreenView } from "../../src/configuration/view/RSScreenView.js";
import { ConformationsModel } from "../../src/conformations/model/ConformationsModel.js";
import { ConformationsScreenView } from "../../src/conformations/view/ConformationsScreenView.js";
import { CyclohexaneModel } from "../../src/cyclohexane/model/CyclohexaneModel.js";
import { CyclohexaneScreenView } from "../../src/cyclohexane/view/CyclohexaneScreenView.js";
import { StereochemistryPreferencesModel } from "../../src/preferences/StereochemistryPreferencesModel.js";
import stereochemistryQueryParameters from "../../src/preferences/stereochemistryQueryParameters.js";
import { MOLECULE_STYLES } from "../../src/StereochemistryConstants.js";

describe("stereochemistryQueryParameters", () => {
  it("defaults to ball-and-stick with priorities shown", () => {
    expect(stereochemistryQueryParameters.moleculeStyle).toBe("ballAndStick");
    expect(stereochemistryQueryParameters.showPriorities).toBe(true);
  });
});

describe("StereochemistryPreferencesModel", () => {
  it("initializes the molecule style from the query parameter and restores it on reset", () => {
    const preferences = new StereochemistryPreferencesModel();
    expect(preferences.moleculeStyleProperty.value).toBe("ballAndStick");
    preferences.moleculeStyleProperty.value = "spacefill";
    preferences.reset();
    expect(preferences.moleculeStyleProperty.value).toBe("ballAndStick");
  });
});

describe("RSModel showPriorities", () => {
  it("starts from the given value and Reset All returns to it", () => {
    const model = new RSModel(false);
    expect(model.showPrioritiesProperty.value).toBe(false);
    model.showPrioritiesProperty.value = true;
    model.reset();
    expect(model.showPrioritiesProperty.value).toBe(false);
    model.dispose();
  });
});

function canvasNodes(root: Node): CanvasNode[] {
  return [...(root instanceof CanvasNode ? [root] : []), ...root.children.flatMap(canvasNodes)];
}

describe("moleculeStyle preference", () => {
  it("repaints every screen's viewer in each style", () => {
    const preferences = new StereochemistryPreferencesModel();
    const challenge = new ChallengeModel();
    challenge.startLevel(1);
    const views = [
      new ChiralityScreenView(new ChiralityModel(), preferences),
      new RSScreenView(new RSModel(), preferences),
      new ConformationsScreenView(new ConformationsModel(), preferences),
      new CyclohexaneScreenView(new CyclohexaneModel(), preferences),
      new ChallengeScreenView(challenge, preferences),
    ];
    const display = new Display(new Node({ children: views }), { width: 1024, height: 618 });
    document.body.appendChild(display.domElement);
    try {
      const context = document.createElement("canvas").getContext("2d");
      if (!context) {
        throw new Error("Missing mock 2D context");
      }
      const canvases = views.flatMap(canvasNodes);
      expect(canvases.length).toBeGreaterThanOrEqual(views.length);
      for (const style of MOLECULE_STYLES) {
        preferences.moleculeStyleProperty.value = style;
        display.updateDisplay();
        for (const canvas of canvases) {
          canvas.paintCanvas(context);
        }
      }
      expect(views.every((view) => view.bounds.isFinite())).toBe(true);
    } finally {
      display.domElement.remove();
      display.dispose();
    }
  });
});
