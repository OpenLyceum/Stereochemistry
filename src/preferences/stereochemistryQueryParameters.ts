/**
 * stereochemistryQueryParameters.ts
 *
 * Sim-specific startup query parameters. This is the single place where every
 * sim-specific query parameter is declared and documented. Public-facing
 * parameters (intended for end users / sharing links) must set `public: true`.
 *
 * ── How to add a query parameter ──────────────────────────────────────────────
 * 1. Add an entry below with a `type`, `defaultValue`, and (if user-facing)
 *    `public: true`. Add `isValidValue` to bound numeric ranges.
 * 2. If it should also be user-editable at runtime, surface it as a preference
 *    in StereochemistryPreferencesModel (initialize that Property from this query parameter).
 *
 * Usage: append e.g. `?moleculeStyle=spacefill&showPriorities=false` to the sim URL.
 */
import { logGlobal } from "scenerystack/phet-core";
import { QueryStringMachine } from "scenerystack/query-string-machine";
import { MOLECULE_STYLES } from "../StereochemistryConstants.js";
import StereochemistryNamespace from "../StereochemistryNamespace.js";

const stereochemistryQueryParameters = QueryStringMachine.getAll({
  /**
   * How every 3D molecule viewer draws atoms and bonds: ballAndStick (the
   * default, bonds and geometry both visible), sticks (skeleton only, the
   * clearest view of wedge/dash geometry) or spacefill (van der Waals spheres,
   * which make steric crowding such as gauche and 1,3-diaxial interactions
   * visible). Spacefill hides bonds, so the Cyclohexane screen's axial /
   * equatorial bond colours are not shown in that style.
   */
  moleculeStyle: {
    type: "string",
    defaultValue: "ballAndStick",
    validValues: MOLECULE_STYLES,
    public: true,
  },

  /**
   * Whether the R/S screen starts with the CIP priorities shown (the numbers 1–4
   * on the ligands, the direction arrow and text, and the CIP priorities panel),
   * and returns to that on Reset All. On
   * by default. Set it to false for practice or assessment, so students rank
   * the groups themselves before checking with the Show priorities checkbox.
   * Startup-only: the checkbox still toggles it live.
   */
  showPriorities: {
    type: "boolean",
    defaultValue: true,
    public: true,
  },
});

StereochemistryNamespace.register("stereochemistryQueryParameters", stereochemistryQueryParameters);

// Log query parameters (for the console / PhET-iO).
logGlobal("phet.chipper.queryParameters");

export default stereochemistryQueryParameters;
