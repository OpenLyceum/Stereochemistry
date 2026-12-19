/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// ── Compile-time key-parity check ─────────────────────────────────────────────
// English is the canonical shape; every other locale must match it exactly.
// TypeScript errors here if any locale file is missing (or adds) a key relative to
// English. Add one `satisfies` line per new locale so the check stays exhaustive.
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEs satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsEs);

// ── Build the reactive string property tree ───────────────────────────────────
const stringProperties = LocalizedString.getNestedStringProperties({
  en: stringsEn,
  fr: stringsFr,
  es: stringsEs,
});

/**
 * StringManager is a singleton that provides typed access to all localized
 * strings. Use `StringManager.getInstance()` everywhere — never construct it
 * directly.
 */
export class StringManager {
  private static instance: StringManager | null = null;

  private constructor() {
    // Private — obtain via getInstance()
  }

  public static getInstance(): StringManager {
    if (StringManager.instance === null) {
      StringManager.instance = new StringManager();
    }
    return StringManager.instance;
  }

  /**
   * The simulation title shown in the navigation bar and browser tab.
   * Updates automatically when the locale changes.
   */
  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  /**
   * Screen name StringProperties used when constructing Screen instances.
   * Each property updates automatically when the locale changes.
   */
  public getScreenNames(): {
    readonly chiralityStringProperty: ReadOnlyProperty<string>;
    readonly configurationStringProperty: ReadOnlyProperty<string>;
    readonly conformationsStringProperty: ReadOnlyProperty<string>;
    readonly cyclohexaneStringProperty: ReadOnlyProperty<string>;
    readonly challengeStringProperty: ReadOnlyProperty<string>;
  } {
    return {
      chiralityStringProperty: stringProperties.screens.chiralityStringProperty,
      configurationStringProperty: stringProperties.screens.configurationStringProperty,
      conformationsStringProperty: stringProperties.screens.conformationsStringProperty,
      cyclohexaneStringProperty: stringProperties.screens.cyclohexaneStringProperty,
      challengeStringProperty: stringProperties.screens.challengeStringProperty,
    };
  }

  /** Display names keyed by molecule preset identifier. */
  public getMoleculeStrings() {
    return stringProperties.molecules;
  }

  public getStereoStrings() {
    return stringProperties.stereo;
  }

  public getChiralityStrings() {
    return stringProperties.chirality;
  }

  public getChallengeStrings() {
    return stringProperties.challenge;
  }

  public getRSStrings() {
    return stringProperties.configuration;
  }

  public getStereoA11yStrings() {
    return stringProperties.a11y.stereo;
  }

  /** Accessibility strings for the Chirality screen. */
  public getChiralityA11yStrings() {
    return stringProperties.a11y.chirality;
  }

  /** Accessibility strings for the R/S screen. */
  public getRSA11yStrings() {
    return stringProperties.a11y.configuration;
  }

  /** Accessibility strings for the Conformations screen. */
  public getConformationsA11yStrings() {
    return stringProperties.a11y.conformations;
  }

  /** Accessibility strings for the Cyclohexane screen. */
  public getCyclohexaneA11yStrings() {
    return stringProperties.a11y.cyclohexane;
  }

  /** Accessibility strings for the Challenge screen. */
  public getChallengeA11yStrings() {
    return stringProperties.a11y.challenge;
  }

  /** Accessibility strings for every screen, one group per screen key. */
  public getA11yStrings() {
    return stringProperties.a11y;
  }

  /**
   * Simulation-specific preference labels shown in Preferences → Simulation.
   */
  public getPreferences() {
    return stringProperties.preferences;
  }
}
