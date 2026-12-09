import { useId, useState } from "react";

/**
 * iOS offers no install button to a site: this says where Safari keeps it. Installed, the app
 * keeps its lien and its list, where a Safari tab loses them after a week away (ADR 7).
 */
export function InstallerApp() {
  const [later, setLater] = useState(false);
  const titleId = useId();

  if (later || !inSafariOnIPhone()) return null;
  return (
    <section
      aria-labelledby={titleId}
      className="clay-well m-4 flex flex-col gap-3 rounded-3xl bg-white p-4"
    >
      <h2 id={titleId} className="text-xl font-black">
        Mettre Écureuil sur l'écran d'accueil
      </h2>
      <p className="text-neutral-700">
        Il s'ouvrira comme une app, d'un seul geste, et gardera vos demandes.
      </p>
      <ol className="list-decimal pl-6 font-semibold">
        <li>Dans Safari, ouvrez le menu de la page, puis touchez « Partager ».</li>
        <li>Touchez « Sur l'écran d'accueil ».</li>
        <li>Touchez « Ajouter ».</li>
      </ol>
      <button type="button" onClick={() => setLater(true)} className={plusTardClassName}>
        Plus tard
      </button>
    </section>
  );
}

/** Only Safari on iPhone and iPad has `navigator.standalone`; it is true in the installed app. */
function inSafariOnIPhone() {
  return (
    "standalone" in navigator && navigator.standalone === false && navigator.maxTouchPoints > 0
  );
}

const plusTardClassName =
  "button-secondary self-start text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
