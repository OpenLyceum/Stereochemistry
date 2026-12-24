# Stereochemistry — Implementation Notes

Structure, invariants and design rationale for maintainers. The chemistry itself is in [model.md](model.md).

## Architecture

Five screens share pure chemistry/geometry modules and the Canvas molecule renderer under `src/common/`:

```
src/
  Stereochemistry{Colors,Constants,Namespace}.ts
  common/
    model/       MoleculeSpec, MoleculeBuilder, MoleculeGraph, MoleculeLibrary, CipRules,
                 Stereocentres, ConformationEnergy, Cyclohexane, StereoViewModel, structure/
    view/        StereoViewerNode, MoleculeRenderer, WedgeDashNode, NewmanProjectionNode,
                 EnergyChartNode, MoleculeChooserNode, StereoControls, StereoKeyboardHelpContent
  chirality/     ChiralityModel, ChiralityScreenView, ChiralityScreenSummaryContent, …
  configuration/ RSModel, RSScreenView, cipExplanation, …
  conformations/ ConformationsModel, ConformationsScreenView, …
  cyclohexane/   CyclohexaneModel, CyclohexaneScreenView, ChairReadouts, …
  challenge/     ChallengeModel, challengeProblems, ChallengeProblemNode, ChallengeScreenView,
                 RoundCompletedPanel, challengeReadouts, …
  preferences/   StereochemistryPreferencesModel (molecule style), StereochemistryPreferencesNode,
                 stereochemistryQueryParameters
```

Each screen model owns its state and derives everything else (stereocentres, CIP ranks, energies, populations, chair geometry) through `DerivedProperty` chains over pure functions in `src/common/model/`. Those functions take no Properties, so tests call them directly. Tuning is grouped in nested settings objects in `src/StereochemistryConstants.ts` (`CONFORMATION_ENERGY_SETTINGS`, `CYCLOHEXANE_SETTINGS`, `CHALLENGE_SETTINGS`, …). Query parameters and preferences are listed [below](#query-parameters-and-preferences).

## Key design decisions

- **Renderer copied, not shared.** The MolScope renderer is vendored into `src/common/` and trimmed, so a change to MolScope does not reach this sim and vice versa. The copied MolScope settings keep their own blocks in the constants file.
- **One projection for drawing and geometry.** The R/S arrow and CIP labels use the same orthographic transform as the renderer, so the drawn arrow always circles the drawn ligands.
- **Default camera by search.** Chirality and R/S pick the initial view from a 24 × 12 yaw/pitch grid (`CAMERA_GRID_SETTINGS`, searched in `src/common/model/separatedLigandRotation.ts`) that maximizes the smallest projected separation between the stereocentre ligands, rather than a hand-tuned orientation per molecule.
- **Configuration from geometry.** A preset's descriptor only tells the builder which way to place the ligands; every label the sim shows is re-derived from the built 3D coordinates (scalar triple product), and `tests/common/stereo.test.ts` checks that both prescribed configurations come back with the requested label.
- **Challenge answers from the model.** `challengeProblems.ts` computes every expected answer with the same functions the exploration screens use, so the two cannot disagree.

## Renderer

The Canvas renderer and its structure utilities came from `OpenLyceum/MolScope` at commit `6bb92af`. The port carries the rendering primitives and geometry used by the shared engine. The imported files identify their trims, including polymer path construction, symmetry parsing, cell packing, and unused types, lookups, and presets.

`StereoViewerNode` adapts each screen’s `StereoViewModel` to `MoleculeRenderer`. The adapter creates ball-and-stick display state, frames the coordinates at that size, applies the preferred molecule style (`moleculeStyleProperty` option), adds selection, labels or measurements, and forwards pointer and keyboard input to the camera or atom cursor. A single orthographic transform drives both drawing and the projected coordinates used by the R/S arrow. CIP labels continue outwards past their ligand’s projected sphere.

## Superimpose and readouts

Chirality reflects the molecule across the local x plane. The normal comparison view conjugates the original camera by that reflection so rotations preserve the mirror relationship. The model uses graph symmetry and stereochemical descriptors (`mirrorAtomPermutation`) to try atom correspondences and Kabsch alignment (`kabschAlign`) to score the fit, breaking RMSD ties by full-geometry squared error so swapping indistinguishable hydrogens does not create false residuals. The animation interpolates the camera with a shortest-arc rotation and applies the fit’s translation as progress increases. Rotation of the original camera remains available during the animation. At completion the view identifies unmatched atoms when the mirror is not superimposable, and `ChiralityModel.alignmentResidualProperty` (`none`, `hydrogens` or `groups`) lets the readout distinguish rigid overlap from achiral molecules that match only after internal bond rotation, and name what is out of line.

Exchanging two groups moves each branch rigidly into the other's bond direction, then keeps the least crowded of its staggered twists (`stericCrowding`). It also sets `moleculeProperty` to `custom`, because a preset name can carry descriptors that no longer apply; choosing any preset rebuilds it.

Other model/readout invariants:

- `RSModel` updates the selected stereocentre when `stereocentresProperty` changes (not just `builtProperty`) so derived centre lists stay synchronized.
- `RSModel.selectNextCentre` moves the picked atom with the stereocentre, so the selection ring always marks the atom in question.
- `Cyclohexane.cisTrans` reports `cis`/`trans` only when two non-hydrogen substituents sit on distinct ring carbons.
- `EnergyChartNode` updates the curve plot, marker, and landmark positions together inside `curveListener` (expanding the y-range first when `expandYRange` is set) and fills localized readout patterns via `StringUtils.fillIn`.

## Challenge and accessibility

The problem generator (`src/challenge/model/challengeProblems.ts`) builds the choices and computes the expected answer using the shared chemistry model functions. Each round draws its questions without replacement; chair questions swap every substituent face at random so either chair can be favoured, and relationship questions build the second molecule by inverting stereocentres of the first. `ChallengeModel` manages attempts, feedback, progression, and per-level best scores. `ChallengeProblemNode` reuses the same Canvas viewer, wedge–dash diagram, Newman projection, and energy chart as the exploration screens, and exposes `firstControl` and `firstPopulationChoice` for focus management. Relationship viewers link their configuration summaries via `aria-describedby` and include a descriptive paragraph on the mirror viewer; hints and Newman energy tables expose accessible paragraphs. Replacing a problem disposes its transient child subtrees (`child.disposeSubtree()`) and owned Properties/multilinks in reverse order so nothing remains linked to `ChallengeModel`. The scorecard and level controls live with `ChallengeScreenView`.

## Query parameters and preferences

Declared in `src/preferences/stereochemistryQueryParameters.ts`:

| Parameter | Type | Default | Effect |
|---|---|---|---|
| `moleculeStyle` | string (`ballAndStick`, `sticks`, `spacefill`; `MOLECULE_STYLES` in `StereochemistryConstants.ts`) | `ballAndStick` | Seeds `StereochemistryPreferencesModel.moleculeStyleProperty` (Preferences → Simulation radio buttons). Every screen view, and `ChallengeProblemNode`, passes it to `StereoViewerNode`, which repaints when it changes and applies the style after framing so the zoom does not jump. Spacefill hides bonds, so the Cyclohexane bond-type colours disappear in that style. Live. |
| `showPriorities` | boolean | `true` | Initial value of `RSModel.showPrioritiesProperty`, which controls the ligand numbers, the direction arrow and text, the CIP priorities panel and the matching screen summary text. Passed in by `RSScreen`; Reset All returns to it. Startup-only: the R/S screen's checkbox already toggles it live. |

## Testing

- Unit tests (Vitest + `happy-dom`): `tests/common/` covers CIP ranking, stereocentre detection and R/S, the molecule builder, Newman energies and populations, cyclohexane geometry and equilibrium, the energy chart, the renderer and model wiring; `tests/challenge/challengeModel.test.ts` covers round progression and scoring.
- `tests/common/preferences.test.ts` covers query-parameter defaults, the preference reset, `RSModel(showPriorities)` surviving Reset All, and painting every screen's viewer in each molecule style.
- `tests/memory-leak.test.ts` lists all five screen models, `ChallengeProblemNode` at every level, `RoundCompletedPanel`, and the shared view nodes (`StereoViewerNode`, the Chirality reflection viewer, `WedgeDashNode`, `NewmanProjectionNode`, `EnergyChartNode`).
- `tests/browser/keyboard.spec.ts` (Playwright) drives each screen by keyboard: answers an R/S question, sets the dihedral to 180° and reads "anti", flips cyclohexane, plays a Challenge problem, and checks the accessible description of both stereoisomers.
- Leak soaks (run by hand, not in CI): `npm run test:soak` runs `tests/soak/headless.soak.ts` (with `tests/helpers/headlessSoak.ts`) and `tests/soak/browser.spec.ts`.
