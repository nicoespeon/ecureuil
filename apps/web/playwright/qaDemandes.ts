import type { Actor } from "@ecureuil/wire";
import type { Page } from "@playwright/test";
import { pause } from "./qaCapture";
import { expect, lienSecrets } from "./test";

/**
 * The invite asks for two things, the proprietaire accepts one and refuses the other, then the
 * invite withdraws the last one waiting.
 */
export async function walkDemandes(page: Page, capture: (name: string) => Promise<unknown>) {
  await page.goto("/");
  await enterAs(page, "invite");
  for (const name of ["Café", "Thé"]) {
    await page.getByRole("textbox", { name: "Nom" }).fill(name);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("region", { name: "Mes demandes" })).toContainText(name);
  }
  await capture("invite-demandes");
  await page.getByRole("textbox", { name: "Nom" }).fill("lait");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Déjà sur la liste : lait");
  await capture("invite-deja-sur-la-liste");

  await enterAs(page, "proprietaire");
  await expect(page.getByRole("region", { name: "À valider (3)" })).toBeVisible();
  await capture("a-valider");
  await page.getByRole("button", { name: "Accepter Café", exact: true }).click();
  await expect(page.getByRole("region", { name: "À valider (2)" })).toBeVisible();
  await pause(page);
  await page.getByRole("button", { name: "Refuser Thé" }).click();
  await expect(page.getByRole("region", { name: "À valider (1)" })).toBeVisible();
  await capture("a-valider-apres");

  await enterAs(page, "invite");
  // One demande left waiting: one « Retirer » button in the card.
  await expect(
    page.getByRole("region", { name: "Mes demandes" }).getByRole("button"),
  ).toHaveAccessibleName("Retirer Chocolat chaud");
  await capture("invite-verdicts");
  await page.getByRole("button", { name: "Retirer Chocolat chaud" }).click();
  await expect(page.getByRole("region", { name: "Mes demandes" })).toBeHidden();
  await capture("invite-retrait");
}

const LONG_DEMANDE = "Fruits comme d'hab, les mêmes que la semaine dernière";

/** A long demande, read in full, then accepted as an article written the proprietaire's way. */
export async function walkAccepterComme(page: Page, capture: (name: string) => Promise<unknown>) {
  await page.goto("/");
  await enterAs(page, "invite");
  await page.getByRole("textbox", { name: "Nom" }).fill(LONG_DEMANDE);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Mes demandes" })).toContainText(LONG_DEMANDE);

  await enterAs(page, "proprietaire");
  await expect(page.getByRole("region", { name: "À valider (2)" })).toBeVisible();
  await capture("a-valider-nom-long");
  await page.getByRole("button", { name: `Accepter ${LONG_DEMANDE} comme…` }).click();
  await page.getByRole("searchbox", { name: "Article" }).fill("Fruits");
  await capture("accepter-comme");
  await page.getByRole("button", { name: "Créer « Fruits »" }).click();
  await expect(page.getByRole("dialog", { name: "Fruits" })).toBeVisible();
  await capture("accepter-comme-fiche");
}

/** The guide Safari on iPhone shows the invite, until the app runs from the home screen. */
export async function captureInstaller(
  page: Page,
  capture: (page: Page, name: string) => Promise<unknown>,
) {
  // Safari on iOS has it, false outside the app opened from the home screen.
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: false }));
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "Mettre Écureuil sur l'écran d'accueil" }),
  ).toBeVisible();
  await capture(page, "installer-iphone");
}

/** Opens the lien of `role`: only the fragment changes, so the reload is what starts the app with it. */
async function enterAs(page: Page, role: Actor) {
  await page.goto(`/#${lienSecrets[role]}`);
  await page.reload();
}
