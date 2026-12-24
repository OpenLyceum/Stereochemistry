# Stereochemistry — Model

How the chemistry is modelled, for educators. Code structure and design rationale are in [implementation-notes.md](implementation-notes.md).

## Overview

Five screens work on a curated library of small organic molecules built from explicit atoms and bonds:

- **Chirality**: reflect a molecule in a mirror, swap two groups, and try to superimpose the mirror image on the original. Library: bromochlorofluoromethane, 2-butanol, 2-bromobutane, lactic acid, alanine, glyceraldehyde, 3-methylhexane, threonine, the three 2,3-dibromobutane stereoisomers (R,R / S,S / meso), and the achiral controls dichloromethane, 2-propanol and 3-pentanol.
- **R/S**: rank the four ligands of a stereocentre by CIP priority, orient the lowest priority away from the viewer, and read the sense of 1 → 2 → 3.
- **Conformations**: rotate the C–C bond of ethane, propane or butane in a Newman projection (dihedral −180° to 180°), read the torsional energy chart, and see the Boltzmann populations of the staggered conformers at 100–600 K (default 298 K).
- **Cyclohexane**: flip a chair through the half-chair and twist-boat, place substituents axial or equatorial, and read the strain and the chair–chair equilibrium. Presets: cyclohexane, methyl- and tert-butylcyclohexane, cis/trans 1,2-, 1,3- and 1,4-dimethylcyclohexane, and cis-1-tert-butyl-4-methylcyclohexane.
- **Challenge**: five levels (chiral or achiral; R or S; identical, enantiomers or diastereomers; lowest-energy Newman projection; favoured chair and its population), five problems per round, two points per problem.

The builder expands implicit hydrogen atoms, places local bond angles and torsions, and applies prescribed configurations to the resulting coordinates. Distances use ångströms, dihedral angles degrees, energies kJ/mol and temperatures kelvin.

## CIP priorities and R/S

The CIP implementation covers sequence rule 1a, comparing atomic numbers. Start with the atoms directly bonded to the stereocentre. If two have the same atomic number, compare the outward branches sphere by sphere, keeping each parent's descendants together and comparing higher-priority parent groups first. Atom-number lists are sorted in descending order and compared lexicographically. Missing entries compare as zero. Multiple bonds introduce duplicate atoms, and closing a ring introduces a terminal duplicate to avoid unbounded traversal. If the available rules leave two ligands tied, the centre has no assigned configuration in the simulation.

Let **v₁** through **v₄** be the vectors from the centre to the four ligands in descending CIP priority. For the nondegenerate tetrahedra in the library, the model evaluates the scalar triple product **v₁ · (v₂ × v₃)**. A negative sign gives R and a positive sign gives S. In the viewer with priority 4 pointing away, clockwise 1 → 2 → 3 gives R and counterclockwise gives S. Graph symmetry is checked when comparing labelled structures so a meso molecule can match its mirror.

In the Chirality screen's superimpose animation, atoms whose best-fit distance from their mirror partner exceeds 0.5 Å are flagged as unmatched. After two groups are exchanged, each moved branch takes the staggered rotation that leaves the molecule least crowded.

## Newman projections and populations

For a projected front and back group, fold their relative angle into 0° to 180°. The energy sums interactions over the nine front–back group pairs. An eclipsing pair contributes **E × (1 + cos(3θ)) / 2** through 60°. The methyl–methyl gauche term contributes **3.8 × (1 − cos(3θ)) / 2** through 120°. The model uses these idealized terms to interpolate between conformations.

| Interaction | Eclipsing term, kJ/mol | Gauche term, kJ/mol |
|---|---:|---:|
| H–H | 4 | 0 |
| H–CH₃ | 6 | 0 |
| CH₃–CH₃ | 11 | 3.8 |

Three eclipsing H–H contacts give ethane a 12 kJ/mol barrier. Propane gives 14 kJ/mol at eclipsing and 0 at staggering. In butane, the fully eclipsed conformation (0°) is 19 kJ/mol, the other eclipsed conformations (±120°) are 16 kJ/mol, gauche (±60°) is 3.8 kJ/mol, and anti (180°) is the zero reference. These rounded teaching values follow the rotational profiles in Wade and Simek, *Organic Chemistry*, and Clayden, Greeves and Warren, *Organic Chemistry*.

The population chart normalizes three Boltzmann weights **exp(−E/RT)**, with R = 8.314 × 10⁻³ kJ mol⁻¹ K⁻¹, one each for the conformations at 180° (anti), +60° and −60° (gauche for butane). For ethane and propane the three states are degenerate and each holds one third.

In the Newman level of the Challenge, the three choices are drawn from 0°, ±60°, ±120° and 180°; the answer is a conformation with at least two strictly higher-energy alternatives, which become the distractors.

## Cyclohexane

The ring follows a fixed-amplitude Cremer–Pople path between the two chair poles. The polar angle is **πs** at flip progress **s**, the azimuth is fixed at 30°, and the puckering amplitude is 0.63 Å. The model solves for the in-plane radius to maintain a mean ring bond length of 1.54 Å. Up and down follow the substituent faces through the flip. Axial and equatorial positions exchange between the two endpoints.

The animation interpolates keyframe energies with zero slope at each keyframe.

| Progress | Landmark | Ring energy, kJ/mol |
|---:|---|---:|
| 0 | Chair A | 0 |
| 0.28 | Half-chair region | 45 |
| 0.5 | Twist-boat | 23 |
| 0.72 | Half-chair region | 45 |
| 1 | Chair B | 0 |

The boat at 29 kJ/mol is a chart reference. Substituent strain is the sum of the A-values of the groups that are axial in each chair, **E_A** and **E_B**; the chart adds **(1 − s)·E_A + s·E_B** to the ring energy at flip progress **s**.

| Group | H | Methyl | Ethyl | Isopropyl | tert-Butyl | Hydroxyl | Chloro |
|---|---:|---:|---:|---:|---:|---:|---:|
| A-value, kJ/mol | 0 | 7.3 | 7.5 | 9.2 | 20.5 | 3.9 | 2.2 |

The approximate A-values are based on Eliel and Wilen, and the puckering coordinates follow Cremer and Pople (see References). With **ΔG = G_B − G_A**, the chair population ratio is **K = A/B = exp(ΔG/RT)**, so the fraction in chair A is **K/(1 + K)**. The Cyclohexane screen and the Challenge evaluate the equilibrium at 298.15 K. Challenge population choices are the favoured chair's percentage rounded to the nearest whole percent and two distractors, 10 percentage points below and above. The upper one is capped at 100%; when the answer itself is 100%, the distractors are 90% and 80%.

## Simplifications and assumptions

- **CIP rules.** Only sequence rule 1a (atomic number, with duplicate atoms for multiple bonds and ring closures) is implemented. Isotope priority and the rules comparing stereogenic units inside the ligands are out of scope; the library contains no molecule that needs them. A centre left tied by rule 1a gets no descriptor.
- **Geometry.** Coordinates come from idealized bond lengths, angles (109.47°, 120°, 180°) and torsions, not from an energy minimization.
- **Newman energies.** The cosine terms are rounded teaching values for pairwise eclipsing and methyl–methyl gauche interactions; there is no van der Waals or electrostatic force field, and the backbone does not relax as the bond rotates.
- **Populations.** Conformers are discrete states with equal statistical weight; only the energetic factor differs. Entropy, vibration and solvent are ignored.
- **Ring flip.** The fixed-azimuth Cremer–Pople path and the keyframe energy profile are a schematic reaction coordinate, not the minimum-energy path. Substituent strain is additive A-values evaluated at the chairs and interpolated linearly in between; 1,3-diaxial interactions between substituents, gauche-butane interactions in vicinal disubstituted rings, and solvent effects are not modelled.

## References

- L. G. Wade and J. W. Simek, *Organic Chemistry*; J. Clayden, N. Greeves and S. Warren, *Organic Chemistry* (rotational energy profiles of ethane, propane and butane).
- E. L. Eliel and S. H. Wilen, *Stereochemistry of Organic Compounds* (Wiley, 1994) (A-values).
- D. Cremer and J. A. Pople, “General Definition of Ring Puckering Coordinates,” *J. Am. Chem. Soc.* **97** (1975), 1354–1358.
- R. S. Cahn, C. K. Ingold and V. Prelog, “Specification of Molecular Chirality,” *Angew. Chem. Int. Ed.* **5** (1966), 385–415 (CIP sequence rules).
- The Canvas renderer comes from the OpenLyceum MolScope simulation.
