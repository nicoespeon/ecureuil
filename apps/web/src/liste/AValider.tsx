import type { Article, Demande } from "@ecureuil/domain";
import { type RefObject, useState } from "react";
import { useMessage } from "../message/Message";
import { AccepterComme, type Catalogue } from "./AccepterComme";
import { ListeSection } from "./ListeSections";
import { useFocusNextDemande } from "./useFocusNextDemande";

type Actions = {
  /** Lists the article named `name`, created if needed. Returns its id. */
  readonly acceptDemande: (demande: Demande, name?: string) => string;
  readonly acceptDemandeAs: (demande: Demande, articleId: string) => void;
  readonly refuseDemande: (demande: Demande) => void;
  readonly openFiche: (articleId: string) => void;
};

/** The invite's demandes waiting for a verdict, at the head of the list. */
export function AValider({
  demandes,
  catalogue,
  actions,
  focusAfterLast,
}: {
  demandes: ReadonlyArray<Demande>;
  catalogue: Catalogue;
  actions: Actions;
  focusAfterLast: RefObject<HTMLElement | null>;
}) {
  const [choosingFor, setChoosingFor] = useState<Demande | null>(null);
  const { listRef, accept, refuse, acceptAs, acceptAsNew } = useVerdicts(
    demandes,
    actions,
    focusAfterLast,
  );
  if (demandes.length === 0) return null;

  return (
    <ListeSection title={`À valider (${demandes.length})`}>
      <ul ref={listRef} className="pebble-list mx-3">
        {demandes.map((demande) => (
          <li
            key={demande.id}
            className="flex min-h-16 items-center gap-2 border-b-2 border-neutral-100 pr-2 pl-4 last:border-b-0"
          >
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Accepter ${demande.name} comme…`}
              onClick={() => setChoosingFor(demande)}
              className="min-w-0 flex-1 py-2 text-left font-bold break-words focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {demande.name}
            </button>
            <button
              type="button"
              data-demande-id={demande.id}
              onClick={() => accept(demande)}
              className={`${buttonClassName} button-primary`}
            >
              Accepter<span className="sr-only"> {demande.name}</span>
            </button>
            <button
              type="button"
              onClick={() => refuse(demande)}
              className={`${buttonClassName} button-secondary`}
            >
              Refuser<span className="sr-only"> {demande.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <AccepterComme
        // Settled or withdrawn on another device meanwhile: nothing left to accept.
        demande={demandes.find((demande) => demande.id === choosingFor?.id) ?? null}
        catalogue={catalogue}
        close={() => setChoosingFor(null)}
        choose={acceptAs}
        create={acceptAsNew}
      />
    </ListeSection>
  );
}

/** Each verdict writes, says so, and hands the focus to the next demande. */
function useVerdicts(
  demandes: ReadonlyArray<Demande>,
  actions: Actions,
  focusAfterLast: RefObject<HTMLElement | null>,
) {
  const { listRef, focusNeighborOf } = useFocusNextDemande(focusAfterLast);
  const showMessage = useMessage();
  const accept = (demande: Demande) => {
    focusNeighborOf(demandes, demande);
    actions.acceptDemande(demande);
    showMessage({ icon: "ajoute", text: `Sur la liste : ${demande.name}` });
  };
  const refuse = (demande: Demande) => {
    focusNeighborOf(demandes, demande);
    actions.refuseDemande(demande);
    showMessage({ icon: "refuse", text: `Refusé : ${demande.name}` });
  };
  const acceptAs = (demande: Demande, article: Article) => {
    focusNeighborOf(demandes, demande);
    actions.acceptDemandeAs(demande, article.id);
    showMessage(
      article.status === "notToBuy"
        ? { icon: "ajoute", text: `Sur la liste : ${article.name}` }
        : { icon: "deja", text: `Déjà sur la liste : ${article.name}` },
    );
  };
  const acceptAsNew = (demande: Demande, name: string) => {
    focusNeighborOf(demandes, demande);
    const articleId = actions.acceptDemande(demande, name);
    showMessage({ icon: "cree", text: `Créé et ajouté : ${name}` });
    actions.openFiche(articleId);
  };

  return { listRef, accept, refuse, acceptAs, acceptAsNew };
}

const buttonClassName =
  "shrink-0 px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
