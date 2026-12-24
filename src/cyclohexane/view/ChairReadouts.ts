import { DerivedProperty, PatternStringProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { type RingSubstituent, slotIndex } from "../../common/model/Cyclohexane.js";
import { GROUP_NAMES, groupNameStringProperty } from "../../common/view/GroupNames.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { CyclohexaneModel } from "../model/CyclohexaneModel.js";

export function chairPopulationsProperty(model: CyclohexaneModel): TReadOnlyProperty<string> {
  const strings = StringManager.getInstance().getStereoStrings();
  const aProperty = new DerivedProperty([model.equilibriumProperty], ({ percentA }) => percentA);
  const bProperty = new DerivedProperty([aProperty], (percentA) => 100 - percentA);
  return new PatternStringProperty(
    strings.chairPopulationsStringProperty,
    { a: aProperty, b: bProperty },
    {
      decimalPlaces: 1,
    },
  );
}

export function relativeConfigurationProperty(model: CyclohexaneModel): TReadOnlyProperty<string> {
  const strings = StringManager.getInstance().getStereoStrings();
  return new PatternStringProperty(strings.relativeStringProperty, {
    value: new DerivedProperty(
      [
        model.cisTransProperty,
        strings.cisStringProperty,
        strings.transStringProperty,
        strings.notApplicableStringProperty,
      ],
      (relation, cis, trans, none) => (relation === "cis" ? cis : relation === "trans" ? trans : none),
    ),
  });
}

/** Describe one group, naming its axial or equatorial position when the ring is a chair. */
export function describeGroup(model: CyclohexaneModel, { carbon, face, group }: RingSubstituent): string {
  const manager = StringManager.getInstance();
  const strings = manager.getStereoStrings();
  const a11y = manager.getCyclohexaneA11yStrings();
  const isChair = model.flipProperty.value === 0 || model.flipProperty.value === 1;
  const axial = model.ringProperty.value.axial[slotIndex(carbon, face)];
  const pattern = isChair ? a11y.groupPositionStringProperty : a11y.groupInFlipStringProperty;
  return StringUtils.fillIn(pattern.value, {
    group: groupNameStringProperty(group).value,
    index: String(carbon + 1),
    face: (face === "up" ? strings.upStringProperty : strings.downStringProperty).value.toLocaleLowerCase(),
    position: (axial ? strings.axialStringProperty : strings.equatorialStringProperty).value.toLocaleLowerCase(),
  });
}

/** List every group on the ring in carbon order. */
export function groupsDescriptionProperty(model: CyclohexaneModel): TReadOnlyProperty<string> {
  const manager = StringManager.getInstance();
  const strings = manager.getStereoStrings();
  const a11y = manager.getCyclohexaneA11yStrings();
  return DerivedProperty.deriveAny(
    [
      model.ringProperty,
      a11y.groupPositionStringProperty,
      a11y.groupInFlipStringProperty,
      a11y.noGroupsStringProperty,
      strings.upStringProperty,
      strings.downStringProperty,
      strings.axialStringProperty,
      strings.equatorialStringProperty,
      ...GROUP_NAMES.values(),
    ],
    () =>
      model.substituentsProperty.value
        .filter(({ group }) => group !== "H")
        .sort((a, b) => slotIndex(a.carbon, a.face) - slotIndex(b.carbon, b.face))
        .map((substituent) => describeGroup(model, substituent))
        .join(" ") || a11y.noGroupsStringProperty.value,
  );
}
