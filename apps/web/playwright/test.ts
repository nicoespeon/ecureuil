import type { Actor, LienResponse } from "@ecureuil/wire";
import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";

export const lienSecrets = {
  proprietaire: "secret-qa-proprietaire",
  invite: "secret-qa-invite",
} satisfies Record<Actor, string>;

/**
 * Every page opens with the proprietaire's lien, as on Nicolas's phone, unless `lien` is null.
 * The API never answers but `GET /lien`, which gives the role of the secret sent; the journal
 * routes fail, as offline.
 */
export const test = base.extend<{ lien: Actor | null }>({
  lien: ["proprietaire", { option: true }],
  page: async ({ page, lien }, use) => {
    await page.route("**/lien", (route) => {
      const role: Actor = route.request().headers().authorization?.endsWith(lienSecrets.invite)
        ? "invite"
        : "proprietaire";
      return route.fulfill({ json: { role, invite: null } satisfies LienResponse });
    });
    await page.route("**/journal**", (route) => route.abort());
    if (lien !== null) {
      await page.addInitScript((secret) => {
        if (localStorage.getItem("ecureuil.lien") === null) {
          localStorage.setItem("ecureuil.lien", secret);
        }
      }, lienSecrets[lien]);
    }
    await use(page);
  },
});
