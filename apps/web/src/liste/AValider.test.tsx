import { fold, seed } from "@ecureuil/domain";
import { cleanup, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp, shownMessages } from "../config/renderApp";
import { appendEvent } from "../journal/appendEvent";
import { inMemoryJournal, type Journal } from "../journal/journal";

describe("la section « À valider »", () => {
  it("ouvre la liste avec les demandes de l'invité", () => {
    renderApp();

    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("À valider (1)");
    expect(section("À valider (1)").getByRole("listitem")).toHaveTextContent(/^Chocolat chaud/);
  });

  it("accepter met Chocolat chaud sur la liste, en « Non classé »", async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: "Accepter Chocolat chaud" }));

    expect(section("Non classé").getByRole("button", { name: "Chocolat chaud" })).toBeVisible();
    expect(screen.queryByRole("region", { name: /À valider/ })).toBeNull();
  });

  it("accepter « beurre » réutilise l'article Beurre du catalogue", async () => {
    const { user, journal } = renderApp({ journal: withDemande("beurre") });

    await user.click(screen.getByRole("button", { name: "Accepter beurre" }));

    expect(screen.getAllByRole("button", { name: "Beurre" })).toHaveLength(1);
    expect(journal.all().at(-1)).toMatchObject({
      type: "DemandeAccepted",
      payload: { articleId: "article-beurre" },
    });
  });

  it("accepter sur deux appareils avant la sync ne crée qu'un seul Chocolat chaud", async () => {
    const phone = await acceptChocolatChaudOn(inMemoryJournal(seed));
    const mac = await acceptChocolatChaudOn(inMemoryJournal(seed));

    const catalogue = Object.values(fold([...phone.all(), ...mac.all()]).articles);

    expect(catalogue.filter((article) => article.name === "Chocolat chaud")).toHaveLength(1);
  });

  it("refuser retire la demande sans toucher la liste", async () => {
    const { user, journal } = renderApp();
    const listed = screen.getAllByRole("button", { name: /^Retirer .* de la liste$/ }).length;

    await user.click(screen.getByRole("button", { name: "Refuser Chocolat chaud" }));

    expect(screen.queryByRole("region", { name: /À valider/ })).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Retirer .* de la liste$/ })).toHaveLength(
      listed,
    );
    expect(journal.all().at(-1)).toMatchObject({ type: "DemandeRefused", actor: "proprietaire" });
  });

  it.each([
    ["Accepter", "Sur la liste : Chocolat chaud"],
    ["Refuser", "Refusé : Chocolat chaud"],
  ])("« %s » annonce « %s »", async (verdict, announcement) => {
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: `${verdict} Chocolat chaud` }));

    expect(shownMessages()).toEqual([announcement]);
  });

  it("donne le focus à la demande suivante après un verdict", async () => {
    const { user } = renderApp({ journal: withDemande("Café") });

    await user.click(screen.getByRole("button", { name: "Refuser Chocolat chaud" }));

    expect(screen.getByRole("button", { name: "Accepter Café" })).toHaveFocus();
  });

  it("rend le focus à la liste après la dernière demande", async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: "Accepter Chocolat chaud" }));

    expect(screen.getByRole("tabpanel")).toHaveFocus();
  });
});

describe("accepter comme…", () => {
  it("toucher la demande ouvre le panneau, la recherche préremplie avec son nom", async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: "Accepter Chocolat chaud comme…" }));

    const panel = screen.getByRole("dialog", { name: "Accepter « Chocolat chaud » comme…" });
    expect(within(panel).getByRole("searchbox")).toHaveValue("Chocolat chaud");
  });

  it("choisir Lait, déjà sur la liste, accepte la demande avec Lait", async () => {
    const { user, journal } = renderApp();

    await chooseFor(user, "Chocolat chaud", "lait", /^Lait/);

    expect(journal.all().at(-1)).toMatchObject({
      type: "DemandeAccepted",
      payload: { demandeId: "demande-chocolat-chaud", articleId: "article-lait" },
    });
    expect(shownMessages()).toEqual(["Déjà sur la liste : Lait"]);
    expect(screen.queryByRole("region", { name: /À valider/ })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("choisir Riz, hors de la liste, le met sur la liste", async () => {
    const { user } = renderApp();

    await chooseFor(user, "Chocolat chaud", "riz", /^Riz/);

    expect(shownMessages()).toEqual(["Sur la liste : Riz"]);
    expect(screen.getByRole("button", { name: "Retirer Riz de la liste" })).toBeVisible();
  });

  it("créer « Fruits » accepte la demande avec le nouvel article et ouvre sa fiche", async () => {
    const { user, journal } = renderApp();

    await chooseFor(user, "Chocolat chaud", "Fruits", "Créer « Fruits »");

    const accepted = journal.all().at(-1);
    expect(accepted).toMatchObject({ type: "DemandeAccepted" });
    expect(journal.all()).toContainEqual(
      expect.objectContaining({
        type: "ArticleCreated",
        payload: expect.objectContaining({ name: "Fruits" }),
      }),
    );
    expect(screen.getByRole("dialog", { name: "Fruits" })).toBeVisible();
  });

  it("montre les articles fréquents quand la recherche est vide", async () => {
    const { user } = renderApp({ journal: withLaitBought() });
    await user.click(screen.getByRole("button", { name: "Accepter Chocolat chaud comme…" }));

    await user.clear(screen.getByRole("searchbox"));

    expect(
      within(screen.getByRole("region", { name: "Fréquents" })).getByRole("button", {
        name: "Lait",
      }),
    ).toBeVisible();
  });

  it("fermer laisse la demande en attente", async () => {
    const { user, journal } = renderApp();
    const written = journal.all().length;
    await user.click(screen.getByRole("button", { name: "Accepter Chocolat chaud comme…" }));

    await user.click(screen.getByRole("button", { name: "Fermer" }));

    expect(journal.all()).toHaveLength(written);
    expect(section("À valider (1)").getByRole("listitem")).toHaveTextContent(/^Chocolat chaud/);
  });

  it("après un choix, fermer le panneau d'une autre demande rend le focus à cette demande", async () => {
    const { user } = renderApp({ journal: withDemande("Café") });
    await chooseFor(user, "Chocolat chaud", "lait", /^Lait/);
    await user.click(screen.getByRole("button", { name: "Accepter Café comme…" }));

    await user.click(screen.getByRole("button", { name: "Fermer" }));

    expect(screen.getByRole("button", { name: "Accepter Café comme…" })).toHaveFocus();
  });

  it("donne le focus à la demande suivante après le choix", async () => {
    const { user } = renderApp({ journal: withDemande("Café") });

    await chooseFor(user, "Chocolat chaud", "lait", /^Lait/);

    expect(screen.getByRole("button", { name: "Accepter Café" })).toHaveFocus();
  });
});

/** The seed after a sortie at Costco that bought the Lait: it is now a frequent article. */
function withLaitBought() {
  const journal = inMemoryJournal(seed);
  const bought = { actor: "proprietaire", magasin: "magasin-costco" } as const;
  appendEvent(journal, {
    ...bought,
    type: "ArticleChecked",
    payload: { articleId: "article-lait" },
  });
  appendEvent(journal, { ...bought, type: "SortieFinished", payload: {} });
  return journal;
}

/** Opens « Accepter comme… » on the demande, types `search`, then taps the row named `choice`. */
async function chooseFor(
  user: ReturnType<typeof renderApp>["user"],
  demande: string,
  search: string,
  choice: string | RegExp,
) {
  await user.click(screen.getByRole("button", { name: `Accepter ${demande} comme…` }));
  await user.clear(screen.getByRole("searchbox"));
  await user.type(screen.getByRole("searchbox"), search);
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: choice }));
}

async function acceptChocolatChaudOn(device: Journal) {
  const { user } = renderApp({ journal: device });
  await user.click(screen.getByRole("button", { name: "Accepter Chocolat chaud" }));
  cleanup();
  return device;
}

/** The seed, where the invite has asked for one more thing after the Chocolat chaud. */
function withDemande(name: string) {
  const journal = inMemoryJournal(seed);
  appendEvent(journal, {
    actor: "invite",
    type: "DemandeCreated",
    magasin: "magasin-costco",
    payload: { demandeId: "demande-suivante", name },
  });
  return journal;
}

function section(name: string) {
  return within(screen.getByRole("region", { name }));
}
