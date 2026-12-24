import type { ReadOnlyProperty } from "scenerystack/axon";
import { StringManager } from "../../i18n/StringManager.js";
import type { RingSubstituent } from "../model/Cyclohexane.js";

/** A ring substituent that replaces a hydrogen. */
export type SubstituentGroup = Exclude<RingSubstituent["group"], "H">;

const { groups, hydrogenFormulaStringProperty } = StringManager.getInstance().getStereoStrings();

/** Localized names of the ring substituents, in menu order. */
export const GROUP_NAMES: ReadonlyMap<SubstituentGroup, ReadOnlyProperty<string>> = new Map<
  SubstituentGroup,
  ReadOnlyProperty<string>
>([
  ["CH3", groups.methylStringProperty],
  ["CH2CH3", groups.ethylStringProperty],
  ["CH(CH3)2", groups.isopropylStringProperty],
  ["C(CH3)3", groups.tertButylStringProperty],
  ["OH", groups.hydroxylStringProperty],
  ["Cl", groups.chloroStringProperty],
]);

export function groupNameStringProperty(group: RingSubstituent["group"]): ReadOnlyProperty<string> {
  return (group === "H" ? undefined : GROUP_NAMES.get(group)) ?? hydrogenFormulaStringProperty;
}
