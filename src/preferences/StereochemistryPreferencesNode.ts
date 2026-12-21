/**
 * StereochemistryPreferencesNode.ts
 *
 * Custom preferences UI shown in Preferences → Simulation: the molecule display
 * style shared by all five screens, and a note on which global preferences
 * apply everywhere. Controls are bound to StereochemistryPreferencesModel
 * Properties (whose initial values come from stereochemistryQueryParameters).
 */
import { Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { VerticalAquaRadioButtonGroup } from "scenerystack/sun";
import type { Tandem } from "scenerystack/tandem";
import { stereoText } from "../common/view/StereoControls.js";
import { StringManager } from "../i18n/StringManager.js";
import Colors from "../StereochemistryColors.js";
import { STEREO_LAYOUT_SETTINGS as LAYOUT, type MoleculeStyle } from "../StereochemistryConstants.js";
import StereochemistryNamespace from "../StereochemistryNamespace.js";
import type { StereochemistryPreferencesModel } from "./StereochemistryPreferencesModel.js";

export class StereochemistryPreferencesNode extends VBox {
  public constructor(preferencesModel: StereochemistryPreferencesModel, tandem?: Tandem) {
    const prefStrings = StringManager.getInstance().getPreferences();

    // The Preferences dialog is always white, so use the light-control-surface text color.
    const styleLabel = new Text(prefStrings.moleculeStyleStringProperty, {
      font: new PhetFont({ size: LAYOUT.FONT_SIZE, weight: "bold" }),
      fill: Colors.controlSurfaceTextColorProperty,
      maxWidth: LAYOUT.PREFERENCES_WIDTH,
    });

    const item = (value: MoleculeStyle, label: typeof prefStrings.ballAndStickStringProperty) => ({
      value,
      createNode: () =>
        stereoText(label, LAYOUT.FONT_SIZE, Colors.controlSurfaceTextColorProperty, LAYOUT.PREFERENCES_WIDTH),
      options: { accessibleName: label },
    });
    const styleRadioButtons = new VerticalAquaRadioButtonGroup<MoleculeStyle>(
      preferencesModel.moleculeStyleProperty,
      [
        item("ballAndStick", prefStrings.ballAndStickStringProperty),
        item("sticks", prefStrings.sticksStringProperty),
        item("spacefill", prefStrings.spacefillStringProperty),
      ],
      {
        spacing: 6,
        radioButtonOptions: { radius: 7 },
        accessibleName: prefStrings.moleculeStyleStringProperty,
        ...(tandem && { tandem: tandem.createTandem("moleculeStyleRadioButtonGroup") }),
      },
    );

    const scope = stereoText(
      prefStrings.scopeStringProperty,
      LAYOUT.FONT_SIZE,
      Colors.controlSurfaceTextColorProperty,
      LAYOUT.PREFERENCES_WIDTH,
    );
    scope.accessibleParagraph = prefStrings.scopeStringProperty;

    super({ align: "left", spacing: 10, children: [styleLabel, styleRadioButtons, scope] });
  }
}

StereochemistryNamespace.register("StereochemistryPreferencesNode", StereochemistryPreferencesNode);
