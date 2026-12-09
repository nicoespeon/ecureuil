import type { Actor, LienResponse } from "@ecureuil/wire";
import { Data } from "effect";
import { rememberLienSecret, rememberRole, storedRole } from "../journal/device";
import { fetchLien, fetchNewInviteSecret } from "./lienApi";

/** Where this device stands with the foyer: whether it may write, and as whom. */
export type Acces = Data.TaggedEnum<{
  /** A build without API (dev): the device works alone, as the proprietaire. */
  Seul: Record<never, never>;
  /** No lien on this device: nothing opens until one is given. */
  SansLien: Record<never, never>;
  /** A lien whose role is not known yet: nothing can be written until it is. */
  Verification: Record<never, never>;
  HorsLigne: Record<never, never>;
  Connecte: {
    readonly role: Actor;
    /** Mariane's lien; `undefined` while the API has not answered since launch. */
    readonly invite: LienResponse["invite"] | undefined;
  };
  /** The API refuses the secret: the lien was replaced. */
  Invalide: Record<never, never>;
}>;

const Acces = Data.taggedEnum<Acces>();

export type AccesStore = ReturnType<typeof accesStore>;

/**
 * The access of this device as React reads it. The role is checked with the API at every
 * launch; the one already learnt opens the app offline meanwhile.
 */
export function accesStore({
  apiUrl,
  secret,
  reload,
}: {
  apiUrl: string | undefined;
  secret: string | null;
  /** Restarts the app, so a new lien also restarts the sync with its secret. */
  reload: () => void;
}) {
  const connexion = apiUrl && secret !== null ? { apiUrl, secret } : undefined;
  let state: Acces = initialAcces({ apiUrl, secret });
  const listeners = new Set<() => void>();
  const set = (next: Acces) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const verify = async () => {
    if (connexion === undefined) return;
    const known = state._tag === "Connecte";
    if (!known) set(Acces.Verification());
    const checked = await checkedAcces(connexion);
    // Offline, a role already learnt keeps the app open.
    if (!(known && checked._tag === "HorsLigne")) set(checked);
  };
  void verify();

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    verify,
    openLien: (pasted: string) => {
      const secret = secretOfLien(pasted);
      rememberLienSecret(secret);
      // The launch reads the address first: an older lien left there would win.
      history.replaceState(history.state, "", `#${secret}`);
      reload();
    },
    /** The full lien to hand to the invite, built on this app's own address. */
    newInviteLien: async () => {
      if (connexion === undefined) throw new Error("No lien on this device");
      const secret = await fetchNewInviteSecret(connexion);
      if (state._tag === "Connecte") {
        set(Acces.Connecte({ role: state.role, invite: { createdAt: Date.now() } }));
      }
      return `${location.origin}/#${secret}`;
    },
  };
}

async function checkedAcces(connexion: { apiUrl: string; secret: string }) {
  try {
    const lien = await fetchLien(connexion);
    if (lien === undefined) return Acces.Invalide();
    rememberRole(lien.role);
    return Acces.Connecte(lien);
  } catch {
    return Acces.HorsLigne();
  }
}

function initialAcces({ apiUrl, secret }: { apiUrl: string | undefined; secret: string | null }) {
  if (!apiUrl) return Acces.Seul();
  if (secret === null) return Acces.SansLien();
  const role = storedRole();
  return role === null ? Acces.Verification() : Acces.Connecte({ role, invite: undefined });
}

/** The whole lien as copied, or its secret alone. */
function secretOfLien(pasted: string) {
  const trimmed = pasted.trim();
  return trimmed.slice(trimmed.lastIndexOf("#") + 1);
}
