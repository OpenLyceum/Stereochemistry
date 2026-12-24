import { expect, type Locator, type Page, test } from "@playwright/test";

/** Reach a control through the simulation's actual Tab order. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  for (let step = 0; step < 60; step++) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

async function openScreen(page: Page, index: number): Promise<void> {
  await page.goto(`/?ea&initialScreen=${index}&locale=en&randomSeed=67&logInteractiveDescriptionResponses`);
}

function announced(page: Page, text: string) {
  return page.waitForEvent(
    "console",
    (message) => message.text().startsWith("[ARIA-LIVE]") && message.text().includes(text),
  );
}

test("rotates the R/S molecule, answers, and announces the result", async ({ page }) => {
  await openScreen(page, 2);
  const viewer = page.getByRole("application", { name: "3D molecule viewer" });
  await tabTo(page, viewer);
  // Home restores the canonical view. Keyboard rotation should change the canvas from that view.
  await page.keyboard.press("Home");
  const before = await page
    .locator("canvas")
    .first()
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() =>
      page
        .locator("canvas")
        .first()
        .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()),
    )
    .not.toBe(before);
  await tabTo(page, page.getByRole("button", { name: "R", exact: true }));
  await Promise.all([announced(page, "Correct: (R)-2-butanol"), page.keyboard.press("Enter")]);
});

test("sets the Conformations dihedral to 180 degrees and reads anti", async ({ page }) => {
  await openScreen(page, 3);
  const angle = page.getByRole("slider", { name: "Dihedral angle" });
  await tabTo(page, angle);
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(angle).not.toHaveAttribute("aria-valuetext", "180 degrees, anti");
  await page.keyboard.press("End");
  await expect(angle).toHaveAttribute("aria-valuetext", "180 degrees, anti");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(angle).toHaveAttribute("aria-valuetext", /^179 degrees/);
  await page.keyboard.press("PageDown");
  await expect(angle).toHaveAttribute("aria-valuetext", /^119 degrees/);
});

test("announces the butane populations as the temperature changes", async ({ page }) => {
  await openScreen(page, 3);
  await expect(page.getByText(/Populations at 298 kelvin: anti 69\.9 percent/)).toBeAttached();
  await tabTo(page, page.getByRole("slider", { name: "Temperature (K)" }));
  await Promise.all([announced(page, "Populations at 323 kelvin"), page.keyboard.press("ArrowRight")]);
});

test("lists ring groups and announces edits", async ({ page }) => {
  await openScreen(page, 4);
  await expect(page.getByText(/Methyl, carbon 1, down, equatorial\./)).toBeAttached();
  await tabTo(page, page.getByRole("application", { name: "3D molecule viewer" }));
  await page.keyboard.press("n");
  await page.keyboard.press("n");
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByRole("button", { name: "Add", exact: true }));
  await Promise.all([
    announced(page, "Added: Methyl, carbon 2, up, equatorial. Chair A"),
    page.keyboard.press("Enter"),
  ]);
  await tabTo(page, page.getByRole("button", { name: "Remove", exact: true }));
  await Promise.all([announced(page, "Removed: Methyl, carbon 2, up, equatorial."), page.keyboard.press("Enter")]);
});

test("hides every statement of the ranking with showPriorities=false", async ({ page }) => {
  await page.goto("/?ea&initialScreen=2&locale=en&showPriorities=false");
  const ranking = page.getByText("ethyl > methyl");
  await expect(page.getByText(/The CIP priorities are hidden\./)).toBeAttached();
  await expect(ranking).toBeHidden();
  await tabTo(page, page.getByRole("button", { name: "Turn priority 4 away", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Priority 4 is pointing away\./)).toBeAttached();
  await expect(page.getByText(/The order 1, 2, 3 is/)).toHaveCount(0);
  await tabTo(page, page.getByRole("checkbox", { name: "Show priorities" }));
  await page.keyboard.press("Space");
  await expect(ranking).toBeVisible();
  await expect(page.getByText(/The order 1, 2, 3 is/)).toBeAttached();
});

test("describes the ligands, then their ranking and direction, in the R/S challenge", async ({ page }) => {
  await openScreen(page, 5);
  await tabTo(page, page.getByRole("button", { name: /Assign R\/S/ }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("application", { name: "3D molecule", exact: true })).toBeFocused();
  await expect(page.getByText(/Attached groups: .+ at \w+ \d+; /)).toBeAttached();
  const ranking = page.getByText(/Priority 1: .+ Priority 4: /);
  await expect(ranking).toBeHidden();
  await tabTo(page, page.getByRole("button", { name: "Hint", exact: true }));
  await page.keyboard.press("Enter");
  await expect(ranking).toBeVisible();
  await tabTo(page, page.getByRole("button", { name: "Turn priority 4 away", exact: true }));
  await Promise.all([
    announced(page, "Priority 4 is pointing away. The order 1, 2, 3 is"),
    page.keyboard.press("Enter"),
  ]);
});

test("flips cyclohexane and announces the result", async ({ page }) => {
  await openScreen(page, 4);
  await tabTo(page, page.getByRole("button", { name: "Ring flip", exact: true }));
  await Promise.all([announced(page, "Ring flipped."), page.keyboard.press("Enter")]);
  await expect(page.getByRole("slider", { name: "Flip progress" })).toHaveAttribute(
    "aria-valuetext",
    /^100 percent through the flip path\s*$/,
  );
});

test("plays one Challenge problem and advances using the keyboard", async ({ page }) => {
  await openScreen(page, 5);
  await tabTo(page, page.getByRole("button", { name: /Chiral or achiral/ }));
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByRole("button", { name: "Chiral", exact: true }));
  const [firstResponse] = await Promise.all([announced(page, ""), page.keyboard.press("Enter")]);
  const next = page.getByRole("button", { name: "Next problem", exact: true });
  if (!(await next.isVisible())) {
    expect(firstResponse.text()).toContain("Try again.");
    await tabTo(page, page.getByRole("button", { name: "Achiral", exact: true }));
    await Promise.all([announced(page, "Correct. Points earned"), page.keyboard.press("Enter")]);
  } else {
    expect(firstResponse.text()).toContain("Correct. Points earned");
  }
  await tabTo(page, next);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("application", { name: "3D molecule", exact: true })).toBeFocused();
  await expect(next).toBeHidden();
});

test("exposes both stereoisomer configurations and the mirror hint in the accessible display", async ({ page }) => {
  await openScreen(page, 5);
  await tabTo(page, page.getByRole("button", { name: /Stereoisomer relationships/ }));
  await page.keyboard.press("Enter");
  const configuration = /Stereocentre at atom \d+ has configuration [RS]\.|This molecule has no stereocentres\./;
  const first = page.getByRole("application", { name: "Molecule 1", exact: true });
  const second = page.getByRole("application", { name: "Molecule 2", exact: true });
  await expect(first).toBeFocused();
  await expect(first).toHaveAccessibleDescription(configuration);
  await tabTo(page, second);
  await expect(second).toHaveAccessibleDescription(configuration);

  const mirror = page.getByText(/^Molecule 1 mirror image\./);
  await expect(mirror).toBeHidden();
  await tabTo(page, page.getByRole("button", { name: "Hint", exact: true }));
  await page.keyboard.press("Enter");
  await expect(mirror).toBeVisible();
  await expect(mirror).toHaveText(configuration);
  await expect(page.getByRole("button", { name: "Hide hint", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(mirror).toBeHidden();
});
