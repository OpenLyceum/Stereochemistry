import { StringManager } from "../../i18n/StringManager.js";

const a11y = StringManager.getInstance().getStereoA11yStrings();

const ELEMENT_NAMES = new Map([
  ["C", a11y.carbonStringProperty],
  ["H", a11y.hydrogenStringProperty],
  ["O", a11y.oxygenStringProperty],
  ["Cl", a11y.chlorineStringProperty],
  ["Br", a11y.bromineStringProperty],
  ["N", a11y.nitrogenStringProperty],
  ["F", a11y.fluorineStringProperty],
  ["I", a11y.iodineStringProperty],
]);

/** Localized element names, for Properties that must update when the language changes. */
export const ELEMENT_NAME_PROPERTIES = [...ELEMENT_NAMES.values()];

/** Current localized name of an element, or its symbol when the library does not use it. */
export function elementName(symbol: string): string {
  return ELEMENT_NAMES.get(symbol)?.value ?? symbol;
}
