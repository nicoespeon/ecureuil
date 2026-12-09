import { Actor } from "@ecureuil/wire";
import { Schema } from "effect";

const SECRET_KEY = "ecureuil.lien";
const ROLE_KEY = "ecureuil.role";
const DEVICE_KEY = "ecureuil.device";
const DEVICE_NAME_KEY = "ecureuil.deviceName";

/**
 * The secret of the lien opened on this device. It arrives in the URL fragment (ADR 3) and stays
 * in the address: Safari wipes the storage of a site left unvisited, and the tab or bookmark must
 * still open the foyer. The cookie is for the app added to the iPhone's home screen, which opens
 * without the fragment and gets only Safari's cookies (ADR 7).
 */
export function lienSecret() {
  const secret = location.hash.slice(1) || readStored(SECRET_KEY) || readLienCookie();
  if (secret) rememberLienSecret(secret);
  return secret || null;
}

/** The role learnt for the previous secret is not this one's: it is learnt again. */
export function rememberLienSecret(secret: string) {
  writeLienCookie(secret);
  if (readStored(SECRET_KEY) === secret) return;
  writeStored(SECRET_KEY, secret);
  removeStored(ROLE_KEY);
}

/**
 * Written again at every launch: Safari keeps a cookie written by a script 7 days at most.
 * Safari before 18.4 has no `cookieStore`: there, the installed app asks for the lien.
 */
function writeLienCookie(secret: string) {
  if (!("cookieStore" in globalThis)) return;
  void cookieStore
    .set({ name: SECRET_KEY, value: secret, path: "/", sameSite: "strict", expires: inAYear() })
    .catch((error: unknown) => console.warn("Lien not kept in a cookie", error));
}

function inAYear() {
  return Date.now() + 365 * 24 * 60 * 60 * 1000;
}

function readLienCookie() {
  const prefix = `${SECRET_KEY}=`;
  const cookie = document.cookie.split("; ").find((pair) => pair.startsWith(prefix));
  return cookie === undefined ? null : decodeURIComponent(cookie.slice(prefix.length));
}

const isActor = Schema.is(Actor);

/** The role the API gave for the stored secret, so the next launch knows it offline. */
export function storedRole() {
  const stored = readStored(ROLE_KEY);
  return isActor(stored) ? stored : null;
}

export function rememberRole(role: Actor) {
  writeStored(ROLE_KEY, role);
}

/** A name for the people of the foyer ("Téléphone de Nicolas"); it stays on this device. */
export function deviceName() {
  return readStored(DEVICE_NAME_KEY);
}

export function rememberDeviceName(name: string) {
  writeStored(DEVICE_NAME_KEY, name);
}

/** An opaque id generated the first time this device opens the app (ADR 4). */
export function thisDevice() {
  const stored = readStored(DEVICE_KEY);
  if (stored !== null) return stored;
  const generated = crypto.randomUUID();
  writeStored(DEVICE_KEY, generated);
  return generated;
}

/** Storage can be blocked by the browser: nothing is remembered past this page load. */
export function readStored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered on this device.
  }
}

function removeStored(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was remembered either.
  }
}
