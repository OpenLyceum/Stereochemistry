/**
 * StereochemistryPreferencesModel.ts
 *
 * Model for the simulation-specific preferences shown in Preferences →
 * Simulation. Each preference Property takes its initial value from the
 * corresponding query parameter in stereochemistryQueryParameters.
 *
 * The sim's one preference is the display style shared by every 3D molecule
 * viewer. The `showPriorities` query parameter is startup-only and is read by
 * RSScreen instead.
 */
import { StringUnionProperty } from "scenerystack/axon";
import type { Tandem } from "scenerystack/tandem";
import { MOLECULE_STYLES, type MoleculeStyle } from "../StereochemistryConstants.js";
import StereochemistryNamespace from "../StereochemistryNamespace.js";
import stereochemistryQueryParameters from "./stereochemistryQueryParameters.js";

export class StereochemistryPreferencesModel {
  /** How every molecule viewer draws atoms and bonds. */
  public readonly moleculeStyleProperty: StringUnionProperty<MoleculeStyle>;

  public constructor(tandem?: Tandem) {
    const initialStyle =
      MOLECULE_STYLES.find((style) => style === stereochemistryQueryParameters.moleculeStyle) ?? "ballAndStick";
    this.moleculeStyleProperty = new StringUnionProperty<MoleculeStyle>(initialStyle, {
      validValues: MOLECULE_STYLES,
      ...(tandem && { tandem: tandem.createTandem("moleculeStyleProperty") }),
    });
  }

  public reset(): void {
    this.moleculeStyleProperty.reset();
  }
}

StereochemistryNamespace.register("StereochemistryPreferencesModel", StereochemistryPreferencesModel);
