/** Sample questions with one correct answer per choice set, using the shared chemistry models. */
import { dotRandom, type Random, roundSymmetric } from "scenerystack/dot";
import { cipRanks } from "../../common/model/CipRules.js";
import { energyAt, type NewmanSubstituents, newmanFromBuilt } from "../../common/model/ConformationEnergy.js";
import { buildCyclohexane, chairStrain, equilibrium, type RingSubstituent } from "../../common/model/Cyclohexane.js";
import { buildMolecule } from "../../common/model/MoleculeBuilder.js";
import type { BuiltMolecule } from "../../common/model/MoleculeGraph.js";
import { CHIRALITY_MOLECULES, CYCLOHEXANE_LIBRARY, MOLECULE_LIBRARY } from "../../common/model/MoleculeLibrary.js";
import { assignRS, findStereocentres, isChiral, relationship } from "../../common/model/Stereocentres.js";
import { Rotation3 } from "../../common/model/structure/Rotation3.js";
import { CHALLENGE_SETTINGS as SETTINGS } from "../../StereochemistryConstants.js";

export const LEVELS = SETTINGS.LEVELS;
export type Level = (typeof LEVELS)[keyof typeof LEVELS];

type AcyclicPreset = (typeof CHIRALITY_MOLECULES)[number];

const RELATIONSHIPS = ["identical", "enantiomers", "diastereomers"] as const;
type Relationship = (typeof RELATIONSHIPS)[number];
/** Molecules that can form each relationship by inverting none, all, or one of their stereocentres. */
const RELATIONSHIP_POOLS: Record<Relationship, readonly AcyclicPreset[]> = {
  identical: CHIRALITY_MOLECULES,
  enantiomers: CHIRALITY_MOLECULES.filter((preset) => isChiral(buildMolecule(preset))),
  diastereomers: CHIRALITY_MOLECULES.filter(({ stereo }) => stereo && stereo.length > 1),
};
const CONFIGURATION_PRESETS = CHIRALITY_MOLECULES.filter(({ stereo }) => stereo && stereo.length > 0);
const NEWMAN_PRESETS = MOLECULE_LIBRARY.filter((preset) => preset.family === "conformations" && preset.id !== "ethane");
const CHAIR_PRESETS = CYCLOHEXANE_LIBRARY.filter(({ subs }) => chairStrain(subs, "A") !== chairStrain(subs, "B"));

/** Candidate angles with strictly more energy than the given one. */
function higherAngles(newman: NewmanSubstituents, angle: number): number[] {
  const energy = energyAt(newman, angle);
  return SETTINGS.NEWMAN_ANGLES.filter((other) => energyAt(newman, other) - energy > SETTINGS.ENERGY_TOLERANCE);
}

/** Every molecule and answer angle that leaves enough higher-energy distractors. */
const NEWMAN_QUESTIONS = NEWMAN_PRESETS.flatMap((preset) => {
  const newman = newmanFromBuilt(buildMolecule(preset), preset.frontAtom, preset.backAtom);
  return SETTINGS.NEWMAN_ANGLES.filter(
    (angle) => higherAngles(newman, angle).length >= SETTINGS.NEWMAN_CHOICES - 1,
  ).map((answer) => ({ id: preset.id, newman, answer }));
});
type NewmanQuestion = (typeof NEWMAN_QUESTIONS)[number];

type Chair = "A" | "B";

export type ChallengeProblem =
  | { level: typeof LEVELS.CHIRALITY; molecule: BuiltMolecule; answer: "chiral" | "achiral" }
  | {
      level: typeof LEVELS.CONFIGURATION;
      molecule: BuiltMolecule;
      centre: number;
      rotation: Rotation3;
      answer: "R" | "S";
    }
  | {
      level: typeof LEVELS.RELATIONSHIP;
      left: BuiltMolecule;
      right: BuiltMolecule;
      rotation: Rotation3;
      answer: Relationship;
    }
  | {
      level: typeof LEVELS.NEWMAN;
      id: (typeof NEWMAN_PRESETS)[number]["id"];
      newman: NewmanSubstituents;
      angles: readonly number[];
      answer: number;
    }
  | {
      level: typeof LEVELS.CHAIR;
      preset: { id: (typeof CHAIR_PRESETS)[number]["id"]; subs: readonly RingSubstituent[] };
      chairs: Record<Chair, ReturnType<typeof buildCyclohexane>>;
      choices: readonly number[];
      answer: Chair;
      percent: number;
    };

function randomRotation(random: Random): Rotation3 {
  return Rotation3.aboutAxis([0, 1, 0], random.nextDouble() * 360)
    .rotatedAboutScreenAxis([1, 0, 0], random.nextDouble() * 360)
    .rotatedAboutScreenAxis([0, 0, 1], random.nextDouble() * 360);
}

/** Deal a round of distinct entries from a pool that holds at least one round. */
function deal<T>(pool: readonly T[], random: Random): T[] {
  return random.shuffle([...pool]).slice(0, SETTINGS.PROBLEMS_PER_ROUND);
}

function chiralityProblem(preset: AcyclicPreset): ChallengeProblem {
  const molecule = buildMolecule(preset);
  return { level: LEVELS.CHIRALITY, molecule, answer: isChiral(molecule) ? "chiral" : "achiral" };
}

function configurationProblem(preset: AcyclicPreset, random: Random): ChallengeProblem {
  const molecule = buildMolecule(preset);
  const centre = random.sample(findStereocentres(molecule.structure, molecule.positions));
  const answer = assignRS(molecule.positions, centre, cipRanks(molecule.structure, centre).order);
  return { level: LEVELS.CONFIGURATION, molecule, centre, rotation: randomRotation(random), answer };
}

/** Pair a preset with itself, its mirror image, or a molecule with one inverted stereocentre. */
function relationshipProblem(preset: AcyclicPreset, target: Relationship, random: Random): ChallengeProblem {
  const left = buildMolecule(preset);
  const stereo = preset.stereo ?? [];
  const inverted = target === "identical" ? [] : target === "enantiomers" ? stereo : [random.sample([...stereo])];
  const right = buildMolecule({
    ...preset,
    stereo: stereo.map((entry) =>
      inverted.includes(entry) ? { centre: entry.centre, label: entry.label === "R" ? "S" : "R" } : entry,
    ),
  });
  const kind = relationship(left, right);
  return {
    level: LEVELS.RELATIONSHIP,
    left,
    right,
    rotation: randomRotation(random),
    answer: kind === "meso-identical" ? "identical" : kind,
  };
}

/** Choose each answer first so that no kind of molecule implies one, then an unused molecule that fits it. */
function relationshipProblems(random: Random): ChallengeProblem[] {
  const used = new Set<AcyclicPreset>();
  return Array.from({ length: SETTINGS.PROBLEMS_PER_ROUND }, () => {
    const options = RELATIONSHIPS.map((kind) => ({
      target: kind,
      presets: RELATIONSHIP_POOLS[kind].filter((candidate) => !used.has(candidate)),
    }));
    const { target, presets } = random.sample(options.filter((option) => option.presets.length > 0));
    const preset = random.sample(presets);
    used.add(preset);
    return relationshipProblem(preset, target, random);
  });
}

function newmanProblem({ id, newman, answer }: NewmanQuestion, random: Random): ChallengeProblem {
  const distractors = random.shuffle(higherAngles(newman, answer)).slice(0, SETTINGS.NEWMAN_CHOICES - 1);
  return { level: LEVELS.NEWMAN, id, newman, angles: random.shuffle([answer, ...distractors]), answer };
}

function chairProblem({ id, subs: presetSubs }: (typeof CHAIR_PRESETS)[number], random: Random): ChallengeProblem {
  // Presets favour chair A. Moving every group to the other face keeps cis and trans but favours chair B.
  const subs: readonly RingSubstituent[] = random.nextBoolean()
    ? presetSubs
    : presetSubs.map((sub) => ({ ...sub, face: sub.face === "up" ? "down" : "up" }));
  const answer = chairStrain(subs, "A") < chairStrain(subs, "B") ? "A" : "B";
  const { percentA } = equilibrium(subs);
  const percent = roundSymmetric(answer === "A" ? percentA : 100 - percentA);
  const step = SETTINGS.PERCENT_DISTRACTOR_STEP;
  const choices = random.shuffle([
    percent,
    percent - step,
    percent === 100 ? percent - 2 * step : Math.min(100, percent + step),
  ]);
  return {
    level: LEVELS.CHAIR,
    preset: { id, subs },
    chairs: { A: buildCyclohexane(subs, 0), B: buildCyclohexane(subs, 1) },
    choices,
    answer,
    percent,
  };
}

/** Produce a full round without repeated questions, using the application RNG or a seeded test RNG. */
export function generateProblems(level: Level, random: Random = dotRandom): ChallengeProblem[] {
  switch (level) {
    case LEVELS.CHIRALITY:
      return deal(CHIRALITY_MOLECULES, random).map(chiralityProblem);
    case LEVELS.CONFIGURATION:
      return deal(CONFIGURATION_PRESETS, random).map((preset) => configurationProblem(preset, random));
    case LEVELS.RELATIONSHIP:
      return relationshipProblems(random);
    case LEVELS.NEWMAN:
      return deal(NEWMAN_QUESTIONS, random).map((question) => newmanProblem(question, random));
    case LEVELS.CHAIR:
      return deal(CHAIR_PRESETS, random).map((preset) => chairProblem(preset, random));
  }
}
