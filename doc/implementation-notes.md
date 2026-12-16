# Implementation notes

## Layout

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
  preferences/   StereochemistryPreferencesModel (empty shell ready for future preferences)
```

## Renderer

The Canvas renderer and its structure utilities came from `OpenLyceum/MolScope` at commit `6bb92af`. The port carries the rendering primitives and geometry used by the shared engine. The imported files identify their trims, including polymer path construction, symmetry parsing, cell packing, and unused types, lookups, and presets.

`StereoViewerNode` adapts each screen’s `StereoViewModel` to `MoleculeRenderer`. The adapter creates ball-and-stick display state, frames the coordinates, adds selection, labels or measurements, and forwards pointer and keyboard input to the camera or atom cursor. A single orthographic transform drives both drawing and the projected coordinates used by the R/S arrow. For Chirality and R/S, the default camera searches a fixed yaw and pitch grid and maximizes the smallest projected separation between the stereocentre ligands. CIP labels continue outwards past their ligand’s projected sphere.

## Superimpose and readouts

Chirality reflects the molecule across the local x plane. The normal comparison view conjugates the original camera by that reflection so rotations preserve the mirror relationship. The model uses graph symmetry and stereochemical descriptors (`mirrorAtomPermutation`) to try atom correspondences and Kabsch alignment (`kabschAlign`) to score the fit, breaking RMSD ties by full-geometry squared error so swapping indistinguishable hydrogens does not create false residuals. The animation interpolates the camera with a shortest-arc rotation and applies the fit’s translation as progress increases. Rotation of the original camera remains available during the animation. At completion the view identifies unmatched atoms when the mirror is not superimposable, and `ChiralityModel.hasAlignmentResidualProperty` lets the summary readout distinguish rigid overlap from achiral molecules that match only after internal bond rotation.

Other model/readout invariants:

- `RSModel` updates the selected stereocentre when `stereocentresProperty` changes (not just `builtProperty`) so derived centre lists stay synchronized.
- `Cyclohexane.cisTrans` reports `cis`/`trans` only when two non-hydrogen substituents sit on distinct ring carbons.
- `EnergyChartNode` updates the curve plot, marker, and landmark positions together inside `curveListener` (expanding the y-range first when `expandYRange` is set) and fills localized readout patterns via `StringUtils.fillIn`.

## Challenge and accessibility

The problem generator (`src/challenge/model/challengeProblems.ts`) builds the choices and computes the expected answer using the shared chemistry model functions. `ChallengeModel` manages attempts, feedback, progression, and per-level best scores. `ChallengeProblemNode` reuses the same Canvas viewer, wedge–dash diagram, Newman projection, and energy chart as the exploration screens, and exposes `firstControl` and `firstPopulationChoice` for focus management. Relationship viewers link their configuration summaries via `aria-describedby` and include a descriptive paragraph on the mirror viewer; hints and Newman energy tables expose accessible paragraphs. Replacing a problem disposes its transient child subtrees (`child.disposeSubtree()`) and owned Properties/multilinks in reverse order so nothing remains linked to `ChallengeModel`. The scorecard and level controls live with `ChallengeScreenView`.

## Testing and tooling

Requires Node ≥ 26 (see `.nvmrc`).

- Unit tests (`npm test`, Vitest + `happy-dom`, `tests/setup.ts`): `tests/common/` (CIP rules, stereocentres, molecule builder, conformations, cyclohexane, energy chart, renderer, model wiring), `tests/challenge/challengeModel.test.ts`, and `tests/memory-leak.test.ts` (covers all five screen models, `ChallengeProblemNode` across every level, `RoundCompletedPanel`, and shared view nodes).
- Browser keyboard spec: `tests/browser/keyboard.spec.ts` (Playwright).
- Architecture & dead-code checks: `npm run check:architecture` (dependency-cruiser), `npm run test:architecture` (`tests/architecture.node-test.ts`, `tests/biome-plugins.node-test.ts`), `npm run check:unused` (knip).
- Leak soaks (run by hand, not in CI): `npm run test:soak` runs `npm run test:soak:headless` (`tests/soak/headless.soak.ts` + `tests/helpers/headlessSoak.ts`) and `npm run test:soak:browser` (`tests/soak/browser.spec.ts`).
- Playwright fuzzing: `npm run test:fuzz` (`test:fuzz:quick`, `test:fuzz:long` via `tests/fuzz/fuzz.spec.ts`).
