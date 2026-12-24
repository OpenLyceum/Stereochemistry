/** Couples a molecule to its reflection and compares their absolute configurations. */
import {
  BooleanProperty,
  DerivedProperty,
  Multilink,
  NumberProperty,
  Property,
  type TReadOnlyProperty,
} from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import type { TModel } from "scenerystack/joist";
import { cipRanks } from "../../common/model/CipRules.js";
import { buildMolecule, mirror, withPositions } from "../../common/model/MoleculeBuilder.js";
import { adjacency, type BuiltMolecule, positionAt } from "../../common/model/MoleculeGraph.js";
import { CHIRALITY_MOLECULES } from "../../common/model/MoleculeLibrary.js";
import { descriptors, isChiral, kabschAlign, mirrorAtomPermutation } from "../../common/model/Stereocentres.js";
import { StereoViewModel } from "../../common/model/StereoViewModel.js";
import { separatedLigandRotation } from "../../common/model/separatedLigandRotation.js";
import { stericCrowding } from "../../common/model/stericCrowding.js";
import { distance, normalize, subtract, type Vec3 } from "../../common/model/structure/Geometry.js";
import { Rotation3 } from "../../common/model/structure/Rotation3.js";
import { CHIRALITY_SCREEN_SETTINGS as SETTINGS } from "../../StereochemistryConstants.js";

const DEFAULT = "bromochlorofluoromethane";
type Preset = (typeof CHIRALITY_MOLECULES)[number];
type MoleculeId = Preset["id"] | "custom";
/** What a completed superposition leaves out of line. */
type AlignmentResidual = "none" | "hydrogens" | "groups";

function presetFor(id: MoleculeId): Preset {
  const preset = CHIRALITY_MOLECULES.find((candidate) => candidate.id === id);
  if (!preset) {
    throw new Error("Missing chirality preset");
  }
  return preset;
}

function centered(built: BuiltMolecule): BuiltMolecule {
  const centre: Vec3 = [0, 0, 0];
  for (const [index] of built.structure.atoms.entries()) {
    const [x, y, z] = positionAt(built.positions, index);
    centre[0] += x / built.structure.atoms.length;
    centre[1] += y / built.structure.atoms.length;
    centre[2] += z / built.structure.atoms.length;
  }
  return withPositions(
    built,
    built.positions.map((value, i) => value - (centre[i % 3] ?? 0)),
  );
}

function comparison(built: BuiltMolecule, reflected: BuiltMolecule) {
  const centres = descriptors(built);
  const stereoHydrogens = new Set(
    [...centres.keys()].flatMap((centre) =>
      cipRanks(built.structure, centre).order.filter((index) => built.structure.atoms[index]?.element.symbol === "H"),
    ),
  );
  const indices = built.structure.atoms.flatMap(({ element }, index) =>
    element.symbol !== "H" || stereoHydrogens.has(index) ? [index] : [],
  );
  const fits = new Map<string, ReturnType<typeof kabschAlign>>();
  const fitPermutation = (permutation: readonly number[]) => {
    // Permutations of hydrogens outside the fit have identical scores.
    const key = indices.map((index) => permutation[index]).join(",");
    let cached = fits.get(key);
    if (!cached) {
      const moving = new Float64Array(reflected.positions.length);
      for (const index of indices) {
        moving.set(positionAt(reflected.positions, permutation[index] ?? index), 3 * index);
      }
      cached = kabschAlign(moving, built.positions, indices);
      fits.set(key, cached);
    }
    return cached;
  };
  const atomResidual = (index: number, movingIndex: number, orientation: Rotation3, [tx, ty, tz]: Vec3): number => {
    const point = orientation.apply(...positionAt(reflected.positions, movingIndex), [0, 0, 0]);
    return distance([point[0] + tx, point[1] + ty, point[2] + tz], positionAt(built.positions, index));
  };
  const counterparts = mirrorAtomPermutation(built, reflected, (permutation) => {
    const fit = fitPermutation(permutation);
    // Break ties using the full geometry so swapping indistinguishable hydrogens
    // does not make an otherwise exact overlap appear to have a residual.
    const trialRotation = new Rotation3(fit.rotation);
    const error = permutation.reduce(
      (sum, movingIndex, index) => sum + atomResidual(index, movingIndex, trialRotation, fit.translation) ** 2,
      0,
    );
    return [fit.rmsd, error];
  });
  const fit = counterparts ? fitPermutation(counterparts) : kabschAlign(reflected.positions, built.positions, indices);
  const rotation = new Rotation3(fit.rotation);
  const residualAtoms = built.structure.atoms.flatMap((_, index) => {
    const movingIndex = counterparts?.[index] ?? index;
    const residual = atomResidual(index, movingIndex, rotation, fit.translation);
    return residual > SETTINGS.RESIDUAL_THRESHOLD ? [movingIndex] : [];
  });
  return { rotation, translation: fit.translation, residualAtoms, rmsd: fit.rmsd };
}

export class ChiralityModel implements TModel {
  public readonly moleculeProperty = new Property<MoleculeId>(DEFAULT, {
    validValues: [...CHIRALITY_MOLECULES.map(({ id }) => id), "custom"],
  });
  public readonly builtProperty = new Property(centered(buildMolecule(presetFor(DEFAULT))));
  public readonly reflectedProperty = new DerivedProperty([this.builtProperty], mirror);
  public readonly descriptorProperty = new DerivedProperty([this.builtProperty], descriptors);
  public readonly isChiralProperty = new DerivedProperty([this.builtProperty], isChiral);
  public readonly stereocentreCountProperty = new DerivedProperty([this.descriptorProperty], (labels) => labels.size);
  public readonly superimposeProgressProperty = new NumberProperty(0, { range: new Range(0, 1) });
  public readonly showStereocentresProperty = new BooleanProperty(false);
  public readonly showMirrorProperty = new BooleanProperty(true);
  public readonly completedProperty = new DerivedProperty(
    [this.superimposeProgressProperty],
    (progress) => progress === 1,
  );
  public readonly originalView = new StereoViewModel(this.builtProperty.value, separatedLigandRotation);
  public readonly mirrorView = new StereoViewModel(this.reflectedProperty.value);
  public readonly alignmentRmsdProperty = new Property<number | null>(null);
  private readonly _alignmentResidualProperty = new Property<AlignmentResidual>("none");
  public readonly alignmentResidualProperty: TReadOnlyProperty<AlignmentResidual> = this._alignmentResidualProperty;
  private fit: ReturnType<typeof comparison> | null = null;

  private readonly presetListener = (id: MoleculeId) => {
    // Exchanging groups names the molecule "custom" and keeps the edited geometry.
    if (id === "custom") {
      return;
    }
    this.separate();
    this.builtProperty.value = centered(buildMolecule(presetFor(id)));
    this.originalView.pickedAtomProperty.reset();
    this.originalView.hoveredAtomProperty.reset();
    this.originalView.resetView();
  };

  private readonly mirrorVisibilityListener = (visible: boolean) => {
    if (!visible) {
      this.separate();
    }
  };

  private readonly displayLink = Multilink.multilink(
    [this.builtProperty, this.descriptorProperty, this.showStereocentresProperty],
    (built, labels, show) => {
      this.originalView.builtProperty.value = built;
      const indices = show ? [...labels.keys()] : [];
      this.originalView.haloAtomsProperty.value = indices;
    },
  );

  private readonly mirrorLink = Multilink.multilink(
    [
      this.reflectedProperty,
      this.originalView.rotationProperty,
      this.originalView.zoomProperty,
      this.superimposeProgressProperty,
      this.showStereocentresProperty,
      this.descriptorProperty,
    ],
    (reflected, originalRotation, zoom, progress, show, labels) => {
      const conjugate = originalRotation.reflectedAcrossX();
      this.mirrorView.zoomProperty.value = zoom;
      const indices = show ? [...labels.keys()] : [];
      this.mirrorView.haloAtomsProperty.value = [
        ...new Set([
          ...indices,
          ...(progress === 1 && this.isChiralProperty.value ? (this.fit?.residualAtoms ?? []) : []),
        ]),
      ];
      if (this.fit && progress > 0) {
        // Compose the fit with the original camera at the destination. The screen
        // translation follows the same camera, so dragging still rotates the pair.
        const rotation = conjugate.slerp(originalRotation.times(this.fit.rotation), progress);
        const [tx, ty, tz] = this.fit.translation;
        const offset = originalRotation.apply(tx * progress, ty * progress, tz * progress, [0, 0, 0]);
        const positions = new Float64Array(reflected.positions.length);
        for (const [index] of reflected.structure.atoms.entries()) {
          const [x, y, z] = rotation.apply(...positionAt(reflected.positions, index), [0, 0, 0]);
          positions.set([x + offset[0], y + offset[1], z + offset[2]], 3 * index);
        }
        this.mirrorView.rotationProperty.value = Rotation3.IDENTITY;
        this.mirrorView.builtProperty.value = withPositions(reflected, positions);
      } else {
        this.mirrorView.rotationProperty.value = conjugate;
        this.mirrorView.builtProperty.value = reflected;
      }
    },
  );

  public constructor() {
    this.moleculeProperty.lazyLink(this.presetListener);
    this.showMirrorProperty.lazyLink(this.mirrorVisibilityListener);
  }

  /**
   * Rotate each acyclic branch rigidly into the other's bond direction, then twist
   * it about that bond to the least crowded staggered arrangement.
   */
  private exchangeBranches(centre: number, first: number, second: number): void {
    const built = this.builtProperty.value;
    const graph = adjacency(built.structure);
    const origin = positionAt(built.positions, centre);
    const direction = (atom: number) => normalize(subtract(positionAt(built.positions, atom), origin));
    const place = (positions: Float64Array, from: number, to: number, twist: number) => {
      const target = direction(to);
      const rotation = Rotation3.aboutAxis(target, twist).times(Rotation3.between(direction(from), target));
      const branch = new Set([centre, from]);
      for (const atom of branch) {
        if (atom !== centre) {
          const [x, y, z] = rotation.apply(...subtract(positionAt(built.positions, atom), origin), [0, 0, 0]);
          positions.set([x + origin[0], y + origin[1], z + origin[2]], 3 * atom);
          for (const { index } of graph[atom] ?? []) {
            branch.add(index);
          }
        }
      }
    };
    let best = built.positions;
    let leastCrowding = Infinity;
    for (const firstTwist of SETTINGS.STAGGERED_TWISTS) {
      for (const secondTwist of SETTINGS.STAGGERED_TWISTS) {
        const positions = built.positions.slice();
        place(positions, first, second, firstTwist);
        place(positions, second, first, secondTwist);
        const crowding = stericCrowding(built.structure, positions);
        if (crowding < leastCrowding) {
          leastCrowding = crowding;
          best = positions;
        }
      }
    }
    this.builtProperty.value = centered(withPositions(built, best));
  }

  /** Swap the first two non-H ligands in CIP order, with the lowest ligand as fallback. */
  public swapGroups(centre: number): void {
    if (!this.descriptorProperty.value.has(centre)) {
      return;
    }
    const { structure } = this.builtProperty.value;
    const { order } = cipRanks(structure, centre);
    const [first, second] = order.filter((index) => structure.atoms[index]?.element.symbol !== "H");
    const other = second ?? order.at(-1);
    if (first !== undefined && other !== undefined) {
      this.separate();
      this.exchangeBranches(centre, first, other);
      this.moleculeProperty.value = "custom";
    }
  }

  /** Fit the current reflection and start moving it toward the original. */
  public superimpose(): void {
    this.showMirrorProperty.value = true;
    this.superimposeProgressProperty.reset();
    this.fit = comparison(this.builtProperty.value, this.reflectedProperty.value);
    this.alignmentRmsdProperty.value = this.fit.rmsd;
    const { atoms } = this.builtProperty.value.structure;
    const { residualAtoms } = this.fit;
    this._alignmentResidualProperty.value =
      residualAtoms.length === 0
        ? "none"
        : residualAtoms.every((index) => atoms[index]?.element.symbol === "H")
          ? "hydrogens"
          : "groups";
  }

  public separate(): void {
    this.fit = null;
    this.superimposeProgressProperty.reset();
    this.alignmentRmsdProperty.reset();
    this._alignmentResidualProperty.reset();
  }

  public step(dt: number): void {
    if (this.fit && !this.completedProperty.value) {
      this.superimposeProgressProperty.value = Math.min(
        1,
        this.superimposeProgressProperty.value + dt / SETTINGS.SUPERIMPOSE_DURATION,
      );
    }
  }

  public reset(): void {
    this.moleculeProperty.reset();
    this.presetListener(this.moleculeProperty.value);
    this.showStereocentresProperty.reset();
    this.showMirrorProperty.reset();
  }

  public dispose(): void {
    this.mirrorLink.dispose();
    this.displayLink.dispose();
    this.moleculeProperty.unlink(this.presetListener);
    this.showMirrorProperty.unlink(this.mirrorVisibilityListener);
    this.originalView.dispose();
    this.mirrorView.dispose();
    this.alignmentRmsdProperty.dispose();
    this._alignmentResidualProperty.dispose();
    this.completedProperty.dispose();
    this.superimposeProgressProperty.dispose();
    this.showStereocentresProperty.dispose();
    this.showMirrorProperty.dispose();
    this.stereocentreCountProperty.dispose();
    this.isChiralProperty.dispose();
    this.descriptorProperty.dispose();
    this.reflectedProperty.dispose();
    this.builtProperty.dispose();
    this.moleculeProperty.dispose();
  }
}
