import type { ReadOnlyProperty } from "scenerystack/axon";
import { StringManager } from "../../i18n/StringManager.js";
import type { CYCLOHEXANE_LIBRARY, MOLECULE_LIBRARY } from "../model/MoleculeLibrary.js";

type LibraryId = (typeof MOLECULE_LIBRARY)[number]["id"] | (typeof CYCLOHEXANE_LIBRARY)[number]["id"];

/**
 * Library preset identifier → key under `molecules` in the locale JSON. Preset ids such as
 * `2,3-dibromobutane-RR` are not valid JS identifiers, so the JSON uses camelCase keys instead.
 *
 * @internal Exported so tests can check that the locale `molecules` keys match this map exactly.
 */
export const MOLECULE_NAME_KEYS = {
  bromochlorofluoromethane: "bromochlorofluoromethane",
  "2-butanol": "butanol2",
  "2-bromobutane": "bromobutane2",
  "lactic-acid": "lacticAcid",
  alanine: "alanine",
  glyceraldehyde: "glyceraldehyde",
  "3-methylhexane": "methylhexane3",
  "2,3-dibromobutane-RR": "dibromobutaneRR",
  "2,3-dibromobutane-SS": "dibromobutaneSS",
  "2,3-dibromobutane-meso": "dibromobutaneMeso",
  threonine: "threonine",
  dichloromethane: "dichloromethane",
  "2-propanol": "propanol2",
  "3-pentanol": "pentanol3",
  ethane: "ethane",
  propane: "propane",
  butane: "butane",
  cyclohexane: "cyclohexane",
  methylcyclohexane: "methylcyclohexane",
  "tert-butylcyclohexane": "tertButylcyclohexane",
  "cis-1,2-dimethylcyclohexane": "cisDimethylcyclohexane12",
  "trans-1,2-dimethylcyclohexane": "transDimethylcyclohexane12",
  "cis-1,3-dimethylcyclohexane": "cisDimethylcyclohexane13",
  "trans-1,3-dimethylcyclohexane": "transDimethylcyclohexane13",
  "cis-1,4-dimethylcyclohexane": "cisDimethylcyclohexane14",
  "trans-1,4-dimethylcyclohexane": "transDimethylcyclohexane14",
  "cis-1-tert-butyl-4-methylcyclohexane": "cisTertButylMethylcyclohexane14",
} as const satisfies Record<LibraryId, string>;

/** Localized display name of a library preset. */
export function moleculeNameStringProperty(id: LibraryId): ReadOnlyProperty<string> {
  return StringManager.getInstance().getMoleculeStrings()[`${MOLECULE_NAME_KEYS[id]}StringProperty`];
}
