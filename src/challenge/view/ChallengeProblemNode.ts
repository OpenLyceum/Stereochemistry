/** Renders one problem and owns its temporary viewer models, controls, and localized labels. */
import { DerivedProperty, Multilink, PatternStringProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";
import { Bounds2, Range, toFixed, Vector2 } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, PEER_DESCRIPTION_SIBLING, PEER_PRIMARY_SIBLING, VBox } from "scenerystack/scenery";
import { cipRanks } from "../../common/model/CipRules.js";
import { energyAt, energyCurve } from "../../common/model/ConformationEnergy.js";
import { A_VALUES, chairViewRotation, slotIndex } from "../../common/model/Cyclohexane.js";
import { groupFormula } from "../../common/model/groupFormula.js";
import { mirror } from "../../common/model/MoleculeBuilder.js";
import { type BuiltMolecule, positionAt } from "../../common/model/MoleculeGraph.js";
import { descriptors } from "../../common/model/Stereocentres.js";
import { StereoViewModel } from "../../common/model/StereoViewModel.js";
import { separatedLigandRotation } from "../../common/model/separatedLigandRotation.js";
import { normalize, subtract } from "../../common/model/structure/Geometry.js";
import { Rotation3 } from "../../common/model/structure/Rotation3.js";
import { ELEMENT_NAME_PROPERTIES, elementName } from "../../common/view/ElementNames.js";
import { EnergyChartNode } from "../../common/view/EnergyChartNode.js";
import { GROUP_NAMES, groupNameStringProperty } from "../../common/view/GroupNames.js";
import { moleculeNameStringProperty } from "../../common/view/MoleculeNames.js";
import { NewmanProjectionNode } from "../../common/view/NewmanProjectionNode.js";
import { stereoButton, stereoText } from "../../common/view/StereoControls.js";
import { StereoViewerNode } from "../../common/view/StereoViewerNode.js";
import { WedgeDashNode } from "../../common/view/WedgeDashNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import Colors from "../../StereochemistryColors.js";
import {
  CONFORMATIONS_SCREEN_SETTINGS as ANGLE,
  STEREO_LAYOUT_SETTINGS as LAYOUT,
  type MoleculeStyle,
  RS_SCREEN_SETTINGS as RS,
  CHALLENGE_SETTINGS as SETTINGS,
} from "../../StereochemistryConstants.js";
import type { ChallengeModel } from "../model/ChallengeModel.js";
import { type ChallengeProblem, LEVELS } from "../model/challengeProblems.js";
import { answerLabels } from "./challengeReadouts.js";

const manager = StringManager.getInstance();
const strings = manager.getChallengeStrings();
const a11y = manager.getChallengeA11yStrings();
const stereo = manager.getStereoStrings();
const chiral = manager.getChiralityStrings();
const rs = manager.getRSStrings();
const rsA11y = manager.getRSA11yStrings();
const bounds = new Bounds2(0, 0, SETTINGS.VIEWER_WIDTH, SETTINGS.VIEWER_HEIGHT);

export class ChallengeProblemNode extends VBox {
  private readonly disposeProblem: () => void;
  public readonly firstControl: Node;
  public readonly firstPopulationChoice: Node | undefined;

  public constructor(
    problem: ChallengeProblem,
    model: ChallengeModel,
    submit: (answer: ChallengeProblem["answer"]) => void,
    moleculeStyleProperty?: TReadOnlyProperty<MoleculeStyle>,
  ) {
    const resources: { dispose: () => void }[] = [];
    const own = <T extends { dispose: () => void }>(resource: T): T => {
      resources.push(resource);
      return resource;
    };
    const visual = new HBox({ spacing: LAYOUT.GAP, excludeInvisibleChildrenFromBounds: true });
    const choices = new HBox({ spacing: LAYOUT.GAP });
    const percentChoices = new HBox({ spacing: LAYOUT.GAP });
    const hints = new VBox({ spacing: LAYOUT.ROW_GAP, excludeInvisibleChildrenFromBounds: true });
    let firstControl: Node | undefined;
    const choice = (answer: ChallengeProblem["answer"], label: TReadOnlyProperty<string>) =>
      stereoButton(label, () => submit(answer));

    const addViewer = (
      molecule: BuiltMolecule,
      nameProperty: TReadOnlyProperty<string>,
      initialRotation = separatedLigandRotation(molecule),
      centreProperty?: TReadOnlyProperty<number | null>,
      interactive = true,
    ) => {
      const viewModel = own(new StereoViewModel(molecule, () => initialRotation));
      const viewer = new StereoViewerNode(viewModel, bounds, {
        ...(moleculeStyleProperty ? { moleculeStyleProperty } : {}),
        accessibleName: nameProperty,
        interactive,
        ...(centreProperty ? { labelCentreProperty: centreProperty } : {}),
      });
      if (interactive) {
        firstControl ??= viewer;
      }
      const labelled = new VBox({ children: [stereoText(nameProperty), viewer] });
      visual.addChild(labelled);
      return { viewModel, viewer, labelled };
    };
    const describeHint = (label: TReadOnlyProperty<string>) => {
      const explanation = stereoText(label, LAYOUT.FONT_SIZE, Colors.textColorProperty, SETTINGS.HINT_WIDTH);
      explanation.accessibleParagraph = label;
      hints.addChild(explanation);
    };
    const describeConfigurations = (molecule: BuiltMolecule) => {
      const labels = descriptors(molecule);
      return own(
        new DerivedProperty(
          [a11y.atStereocentreStringProperty, a11y.noStereocentresStringProperty],
          (atStereocentre, noStereocentres) =>
            labels.size === 0
              ? noStereocentres
              : [...labels]
                  .map(([index, configuration]) =>
                    StringUtils.fillIn(atStereocentre, { index: index + 1, configuration }),
                  )
                  .join(" "),
        ),
      );
    };
    const mirrored = (
      built: BuiltMolecule,
      source: StereoViewModel,
      nameProperty: TReadOnlyProperty<string>,
      describeRelationship = false,
    ) => {
      const reflection = mirror(built);
      const target = addViewer(reflection, nameProperty, Rotation3.IDENTITY, undefined, false);
      if (describeRelationship) {
        target.viewer.tagName = "p";
        target.viewer.innerContent = own(
          new PatternStringProperty(a11y.relationshipMirrorStringProperty, {
            name: nameProperty,
            configurations: describeConfigurations(reflection),
          }),
        );
      }
      own(
        Multilink.multilink([source.rotationProperty, source.zoomProperty], (rotation, zoom) => {
          target.viewModel.rotationProperty.value = rotation.reflectedAcrossX();
          target.viewModel.zoomProperty.value = zoom;
        }),
      );
      own(
        Multilink.multilink([model.hintProperty], (show) => {
          target.labelled.visible = show;
        }),
      );
      describeHint(strings.mirrorHintStringProperty);
    };

    switch (problem.level) {
      case LEVELS.CHIRALITY: {
        const original = addViewer(problem.molecule, stereo.molecule3DStringProperty);
        mirrored(problem.molecule, original.viewModel, chiral.mirrorStringProperty);
        choices.children = [choice("chiral", answerLabels.chiral), choice("achiral", answerLabels.achiral)];
        break;
      }
      case LEVELS.CONFIGURATION: {
        const centreProperty = own(new Property<number | null>(problem.centre));
        const { viewModel, viewer } = addViewer(
          problem.molecule,
          stereo.molecule3DStringProperty,
          problem.rotation,
          centreProperty,
        );
        viewModel.haloAtomsProperty.value = [problem.centre];
        const { structure, positions } = problem.molecule;
        const { order } = cipRanks(structure, problem.centre);
        const ligandText = (index: number) =>
          StringUtils.fillIn(a11y.ligandStringProperty.value, {
            formula: groupFormula(structure, index, problem.centre),
            element: elementName(structure.atoms[index]?.element.symbol ?? "").toLocaleLowerCase(),
            index: String(index + 1),
          });
        const ligandsProperty = own(
          DerivedProperty.deriveAny([a11y.ligandStringProperty, ...ELEMENT_NAME_PROPERTIES], () =>
            // Atom order, because the priority order is part of the question.
            [...order]
              .sort((a, b) => a - b)
              .map(ligandText)
              .join("; "),
          ),
        );
        viewer.accessibleHelpText = own(
          new PatternStringProperty(a11y.markedCentreStringProperty, {
            index: problem.centre + 1,
            ligands: ligandsProperty,
            controls: manager.getStereoA11yStrings().viewerHelpStringProperty,
          }),
        );
        const lowest = order.at(-1) ?? problem.centre;
        const lowestBond = normalize(subtract(positionAt(positions, lowest), positionAt(positions, problem.centre)));
        const lowestDirection = () => viewModel.rotationProperty.value.apply(...lowestBond, [0, 0, 0]);
        const directionProperty = own(
          DerivedProperty.deriveAny(
            [
              viewModel.rotationProperty,
              rsA11y.priorityDirectionStringProperty,
              rsA11y.priorityTiltedStringProperty,
              rs.clockwiseStringProperty,
              rs.counterclockwiseStringProperty,
            ],
            () =>
              lowestDirection()[2] <= -Math.cos((RS.AWAY_ANGLE * Math.PI) / 180)
                ? StringUtils.fillIn(rsA11y.priorityDirectionStringProperty.value, {
                    direction: (problem.answer === "R"
                      ? rs.clockwiseStringProperty
                      : rs.counterclockwiseStringProperty
                    ).value.toLocaleLowerCase(),
                  })
                : rsA11y.priorityTiltedStringProperty.value,
          ),
        );
        const rankingProperty = own(
          DerivedProperty.deriveAny(
            [ligandsProperty, directionProperty, a11y.rankedLigandStringProperty],
            () =>
              `${order
                .map((index, rank) =>
                  StringUtils.fillIn(a11y.rankedLigandStringProperty.value, {
                    rank: String(rank + 1),
                    ligand: ligandText(index),
                  }),
                )
                .join(" ")} ${directionProperty.value}`,
          ),
        );
        const wedge = new WedgeDashNode(
          viewModel,
          centreProperty,
          new Bounds2(0, 0, SETTINGS.WEDGE_WIDTH, bounds.height),
        );
        // The drawing appears with the hint, so this describes what the hint adds.
        wedge.accessibleParagraph = rankingProperty;
        visual.addChild(wedge);
        describeHint(strings.cipHintStringProperty);
        const orient = stereoButton(rs.orientLowestStringProperty, () => {
          viewModel.rotationProperty.value = Rotation3.between(lowestDirection(), [0, 0, -1]).times(
            viewModel.rotationProperty.value,
          );
          orient.addAccessibleResponse(directionProperty);
        });
        hints.addChild(orient);
        own(
          Multilink.multilink([model.hintProperty], (show) => {
            wedge.visible = show;
            viewModel.labelsProperty.value = new Map(show ? order.map((index, rank) => [index, String(rank + 1)]) : []);
          }),
        );
        choices.children = [choice("R", answerLabels.R), choice("S", answerLabels.S)];
        break;
      }
      case LEVELS.RELATIONSHIP: {
        const first = addViewer(problem.left, strings.firstModelStringProperty);
        const second = addViewer(problem.right, strings.secondModelStringProperty, problem.rotation);
        for (const [viewer, molecule] of [
          [first.viewer, problem.left],
          [second.viewer, problem.right],
        ] as const) {
          viewer.accessibleHelpText = own(
            new PatternStringProperty(a11y.relationshipViewerHelpStringProperty, {
              configurations: describeConfigurations(molecule),
              controls: manager.getStereoA11yStrings().viewerHelpStringProperty,
            }),
          );
          viewer.addAriaDescribedbyAssociation({
            otherNode: viewer,
            otherElementName: PEER_DESCRIPTION_SIBLING,
            thisElementName: PEER_PRIMARY_SIBLING,
          });
        }
        mirrored(problem.left, first.viewModel, a11y.mirrorFirstStringProperty, true);
        describeHint(strings.equivalentEndsHintStringProperty);
        choices.children = [
          choice("identical", answerLabels.identical),
          choice("enantiomers", answerLabels.enantiomers),
          choice("diastereomers", answerLabels.diastereomers),
        ];
        break;
      }
      case LEVELS.NEWMAN: {
        const nameProperty = moleculeNameStringProperty(problem.id);
        for (const [index, angle] of problem.angles.entries()) {
          const projectionNameProperty = own(
            new PatternStringProperty(strings.projectionStringProperty, { number: index + 1 }),
          );
          const degreesProperty = own(new PatternStringProperty(stereo.angleValueStringProperty, { value: angle }));
          const labelProperty = own(
            new PatternStringProperty(a11y.projectionStringProperty, { choice: projectionNameProperty, angle }),
          );
          const projection = new NewmanProjectionNode(
            own(new Property(problem.newman)),
            own(new Property(angle)),
            false,
          );
          // Give every projection the same footprint, including eclipsed label offsets.
          const frame = new Node({
            children: [projection],
            localBounds: new Bounds2(
              -SETTINGS.NEWMAN_HALF_SIZE,
              -SETTINGS.NEWMAN_HALF_SIZE,
              SETTINGS.NEWMAN_HALF_SIZE,
              SETTINGS.NEWMAN_HALF_SIZE,
            ),
            scale: SETTINGS.NEWMAN_SCALE,
          });
          const button = choice(angle, degreesProperty);
          firstControl ??= button;
          button.accessibleName = labelProperty;
          visual.addChild(new VBox({ children: [stereoText(projectionNameProperty), frame, button] }));
          own(
            Multilink.multilink([model.solvedProperty], (solved) => {
              button.enabled = !solved;
            }),
          );
        }
        const curve = energyCurve(problem.newman)
          .map(
            ({ phiDeg, energy }) =>
              new Vector2(phiDeg > ANGLE.MAX_PHI ? phiDeg - (ANGLE.MAX_PHI - ANGLE.MIN_PHI) : phiDeg, energy),
          )
          .slice(0, -1)
          .concat(new Vector2(ANGLE.MIN_PHI, energyAt(problem.newman, ANGLE.MIN_PHI)))
          .sort((a, b) => a.x - b.x);
        const chart = new EnergyChartNode({
          width: LAYOUT.CHART_WIDTH,
          xRange: new Range(ANGLE.MIN_PHI, ANGLE.MAX_PHI),
          yRange: new Range(0, ANGLE.CHART_MAX_ENERGY),
          xTick: ANGLE.CHART_ANGLE_TICK,
          yTick: ANGLE.CHART_ENERGY_TICK,
          xLabel: stereo.angleStringProperty,
          yLabel: stereo.energyStringProperty,
          curveProperty: own(new Property(curve)),
          markerXProperty: own(new Property(0)),
          showMarker: false,
          namedPoints: [],
        });
        const energyProperty = own(
          new DerivedProperty([a11y.energyAtAngleStringProperty], (pattern) =>
            problem.angles
              .map((angle) =>
                StringUtils.fillIn(pattern, {
                  angle: String(angle),
                  energy: toFixed(energyAt(problem.newman, angle), 1),
                }),
              )
              .join(" "),
          ),
        );
        const energyText = stereoText(energyProperty, LAYOUT.FONT_SIZE, Colors.textColorProperty, SETTINGS.HINT_WIDTH);
        energyText.accessibleParagraph = energyProperty;
        const energyHint = new VBox({
          children: [chart, energyText],
          spacing: LAYOUT.ROW_GAP,
        });
        energyHint.scale(SETTINGS.CHART_HINT_SCALE);
        hints.addChild(energyHint);
        describeHint(strings.energyHintStringProperty);
        const name = stereoText(nameProperty);
        name.accessibleParagraph = nameProperty;
        visual.insertChild(0, name);
        break;
      }
      case LEVELS.CHAIR: {
        const { preset } = problem;
        const nameProperty = moleculeNameStringProperty(preset.id);
        const name = stereoText(nameProperty);
        name.accessibleParagraph = nameProperty;
        visual.addChild(name);
        const rotation = chairViewRotation();
        for (const chair of ["A", "B"] as const) {
          const { viewer } = addViewer(problem.chairs[chair], answerLabels[chair], rotation);
          const detailsProperty = own(
            DerivedProperty.deriveAny(
              [
                a11y.positionDescriptionStringProperty,
                stereo.axialStringProperty,
                stereo.equatorialStringProperty,
                ...GROUP_NAMES.values(),
              ],
              () =>
                preset.subs
                  .map(({ carbon, group, face }) =>
                    StringUtils.fillIn(a11y.positionDescriptionStringProperty.value, {
                      carbon: String(carbon + 1),
                      group: groupNameStringProperty(group).value,
                      position: (problem.chairs[chair].axial[slotIndex(carbon, face)]
                        ? stereo.axialStringProperty
                        : stereo.equatorialStringProperty
                      ).value.toLocaleLowerCase(),
                    }),
                  )
                  .join(" "),
            ),
          );
          viewer.accessibleName = own(
            new PatternStringProperty(a11y.chairDetailsStringProperty, {
              choice: answerLabels[chair],
              positions: detailsProperty,
            }),
          );
          choices.addChild(choice(chair, answerLabels[chair]));
        }
        for (const percent of problem.choices) {
          const labelProperty = own(new PatternStringProperty(strings.percentStringProperty, { value: percent }));
          percentChoices.addChild(choice(percent, labelProperty));
        }
        describeHint(strings.chairHintStringProperty);
        for (const group of new Set(preset.subs.map((substituent) => substituent.group))) {
          describeHint(
            own(
              new PatternStringProperty(a11y.aValueStringProperty, {
                group: groupNameStringProperty(group),
                value: A_VALUES[group],
              }),
            ),
          );
        }
        break;
      }
    }

    super({
      align: "center",
      spacing: LAYOUT.GAP,
      excludeInvisibleChildrenFromBounds: true,
      children: [visual, choices, percentChoices, hints],
    });
    if (!firstControl) {
      throw new Error("A challenge problem needs at least one focusable control");
    }
    this.firstControl = firstControl;
    this.firstPopulationChoice = percentChoices.children[0];
    own(
      Multilink.multilink(
        [model.hintProperty, model.solvedProperty, model.choosingPercentProperty],
        (hint, solved, percent) => {
          hints.visible = hint;
          choices.visible = !percent && choices.children.length > 0;
          percentChoices.visible = percent;
          for (const button of [...choices.children, ...percentChoices.children]) {
            button.inputEnabled = !solved;
            button.focusable = !solved;
          }
        },
      ),
    );
    this.disposeProblem = () => {
      for (const child of [...this.children]) {
        child.disposeSubtree();
      }
      for (const resource of resources.reverse()) {
        resource.dispose();
      }
    };
  }

  public override dispose(): void {
    this.disposeProblem();
    super.dispose();
  }
}
