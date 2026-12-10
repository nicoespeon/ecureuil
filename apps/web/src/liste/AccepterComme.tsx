import { Dialog } from "@base-ui/react/dialog";
import type { Article, Demande, Magasin, State } from "@ecureuil/domain";
import { type RefObject, useId, useRef, useState } from "react";
import { AddButton, CreateArticleButton } from "../ajout/AddButton";
import { frequentArticles, searchArticles } from "../ajout/suggestions";

export type Catalogue = { readonly state: State; readonly magasin: Magasin };

/**
 * Accepts a demande as the article the proprietaire picks: one already listed, one written his
 * way, or a new one. The demande stays pending when the panel closes without a choice.
 */
export function AccepterComme({
  demande,
  catalogue,
  close,
  choose,
  create,
}: {
  demande: Demande | null;
  catalogue: Catalogue;
  close: () => void;
  choose: (demande: Demande, article: Article) => void;
  create: (demande: Demande, name: string) => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  const chosen = useRef(false);

  return (
    <Dialog.Root
      open={demande !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onOpenChangeComplete={(open) => {
        if (open) chosen.current = false;
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-30 bg-neutral-950/40" />
        <Dialog.Popup
          initialFocus={searchRef}
          // After a choice, the next demande takes the focus: the opener has left the list.
          finalFocus={() => !chosen.current}
          className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-neutral-100 pb-4 text-neutral-950 sm:inset-auto sm:top-8 sm:left-1/2 sm:max-h-[calc(100dvh-4rem)] sm:w-[28rem] sm:-translate-x-1/2 sm:rounded-pebble sm:shadow-xl"
        >
          {demande && (
            <Choix
              key={demande.id}
              demande={demande}
              catalogue={catalogue}
              searchRef={searchRef}
              decide={(decision) => {
                chosen.current = true;
                close();
                decision(demande);
              }}
              choose={choose}
              create={create}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Choix({
  demande,
  catalogue: { state, magasin },
  searchRef,
  decide,
  choose,
  create,
}: {
  demande: Demande;
  catalogue: Catalogue;
  searchRef: RefObject<HTMLInputElement | null>;
  decide: (decision: (demande: Demande) => void) => void;
  choose: (demande: Demande, article: Article) => void;
  create: (demande: Demande, name: string) => void;
}) {
  const [query, setQuery] = useState(demande.name);
  const { articles, nameToCreate } = searchArticles(state, query);
  const empty = query.trim() === "";
  const shown = empty ? frequentArticles(state, magasin.id) : articles;
  const frequentsId = useId();

  return (
    <>
      <div className="flex min-h-16 shrink-0 items-center gap-2 px-4 py-2">
        <Dialog.Title className="flex-1 text-xl font-black break-words">
          Accepter « {demande.name} » comme…
        </Dialog.Title>
        <Dialog.Close className={closeClassName}>Fermer</Dialog.Close>
      </div>
      <div className="px-4 pb-4">
        <input
          ref={searchRef}
          type="search"
          aria-label="Article"
          placeholder="Chercher ou créer un article"
          autoComplete="off"
          value={query}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className="clay-well h-14 w-full rounded-full bg-white px-5 text-lg font-semibold placeholder:text-neutral-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        />
      </div>
      <section
        aria-labelledby={empty ? frequentsId : undefined}
        aria-label={empty ? undefined : "Résultats"}
      >
        {empty && shown.length > 0 && (
          <h2
            id={frequentsId}
            className="px-5 pb-2 text-sm font-black tracking-wide text-neutral-700 uppercase"
          >
            Fréquents
          </h2>
        )}
        <ul className="pebble-list mx-3">
          {shown.map((article) => (
            <li key={article.id}>
              <AddButton onClick={() => decide((it) => choose(it, article))}>
                <span className="min-w-0 flex-1 truncate">{article.name}</span>
                {article.status !== "notToBuy" && (
                  <span className="shrink-0 text-sm font-semibold text-neutral-700">
                    Déjà sur la liste
                  </span>
                )}
              </AddButton>
            </li>
          ))}
          {!empty && nameToCreate !== null && (
            <li>
              <CreateArticleButton
                name={nameToCreate}
                create={() => decide((it) => create(it, nameToCreate))}
              />
            </li>
          )}
        </ul>
      </section>
    </>
  );
}

const closeClassName =
  "button-secondary shrink-0 px-4 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
