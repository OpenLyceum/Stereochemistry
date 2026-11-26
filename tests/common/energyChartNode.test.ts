import { Property } from "scenerystack/axon";
import { Range, Vector2 } from "scenerystack/dot";
import { Circle, Text } from "scenerystack/scenery";
import { expect, it } from "vitest";
import { EnergyChartNode } from "../../src/common/view/EnergyChartNode.js";
import { STEREO_LAYOUT_SETTINGS } from "../../src/StereochemistryConstants.js";
import { required } from "./required.js";
import { reversePropertyListeners } from "./reversePropertyListeners.js";

it("keeps the energy marker and landmarks on the new scale when the curve expands", () => {
  const curveProperty = new Property([new Vector2(0, 0), new Vector2(1, 20)]);
  const markerXProperty = new Property(1);
  const xLabel = new Property("Angle");
  const yLabel = new Property("Energy");
  const landmarkLabel = new Property("Landmark");
  const chart = new EnergyChartNode({
    width: 155,
    xRange: new Range(0, 1),
    yRange: new Range(0, 60),
    xTick: 0.25,
    yTick: 15,
    xLabel,
    yLabel,
    curveProperty,
    markerXProperty,
    namedPoints: [{ x: 1, label: landmarkLabel }],
    expandYRange: true,
  });
  try {
    const marker = required(chart.children.find((child) => child instanceof Circle));
    const landmark = required(chart.children.find((child) => child instanceof Text && child.string === "Landmark"));
    reversePropertyListeners(curveProperty);
    curveProperty.value = [new Vector2(0, 90), new Vector2(1, 35)];
    const markerY = STEREO_LAYOUT_SETTINGS.CHART_HEIGHT * (1 - 35 / 90);
    expect(marker.centerY).toBeCloseTo(markerY);
    expect(landmark.bottom).toBeCloseTo(markerY - STEREO_LAYOUT_SETTINGS.CHART_LABEL_GAP);
  } finally {
    chart.dispose();
    for (const property of [landmarkLabel, yLabel, xLabel, markerXProperty, curveProperty]) {
      property.dispose();
    }
  }
});
