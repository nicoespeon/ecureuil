# Installer Écureuil sur iPhone : écran d'accueil, `start_url`, stockage

Faits vérifiés le 2026-12-09 pour le guide « ajouter à l'écran d'accueil » et le `#secret` gardé dans l'URL. Chaque fait porte sa source ; « lu dans le code » veut dire lu dans les sources de WebKit sur `main` (commit [`22ef012`](https://github.com/WebKit/WebKit/tree/22ef012851207853dc33cbf442d695fe8778ae55), 2026-12-09) ou dans `apps/web/node_modules` (vite-plugin-pwa 2.0.0). Le code de WebKit sur `main` peut précéder ou différer de ce qui tourne sur un iPhone donné. **Non confirmé** marque ce qu'aucune source primaire ne dit.

Versions couvertes : iOS 17, 18, 26 et 27 (l'aide Apple pointe déjà vers `/ios/27`). Le billet WebKit de la WWDC26 (Safari 27 bêta) ne dit rien des web apps de l'écran d'accueil. [News from WWDC26: WebKit in Safari 27 beta](https://webkit.org/blog/17967/news-from-wwdc26-webkit-in-safari-27-beta/)

## Notre configuration

- `vite.config.ts` ne fixe ni `start_url` ni `scope`. vite-plugin-pwa fusionne le manifest donné avec ses défauts : `start_url: basePath`, `scope: options.scope || basePath`, et `base` vaut `/`. Le manifest servi a donc `start_url: "/"` et `scope: "/"`. Lu dans le code (`dist/index.js`, `defaultManifest` et `Object.assign({}, defaultManifest, options.manifest)`) ; pas vérifié sur un build.
- `display: "standalone"` est écrit en toutes lettres.
- `lienSecret()` (`src/journal/device.ts`) lit `location.hash` et l'écrit dans `localStorage`. Au moment de cette recherche, il retirait ensuite le fragment avec `history.replaceState` ; il le laisse désormais dans l'adresse.

## 1. Pas d'invite d'installation sur iOS

- `beforeinstallprompt` : WebKit l'a refusé. Le bug 193959 est fermé en `RESOLVED WONTFIX` ; Ryosuke Niwa (Apple) y écrit que l'ajout via la feuille de partage est un signal d'intention plus fort qu'une invite déclenchée par le site. [Bug 193959](https://bugs.webkit.org/show_bug.cgi?id=193959)
- Pas d'API pour détecter que « Ajouter à l'écran d'accueil » est possible : le bug 198673 est toujours `NEW` (dernière activité 2026-03-30). [Bug 198673](https://bugs.webkit.org/show_bug.cgi?id=198673)
- Safari 26 : « there are now zero requirements for “installability” in Safari », et « By default, every website added to the Home Screen opens as a web app ». L'utilisateur peut décocher « Open as Web App » pour créer un simple signet. [WebKit Features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/), [News from WWDC25](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)
- Le parcours actuel, d'après l'aide Apple en français (« Transformer un site web en app dans Safari sur l'iPhone ») :
  1. ouvrir le site dans Safari ;
  2. toucher le bouton Menu de la page, puis « Partager » (ou directement le bouton Partager si la barre d'onglets est « En bas » ou « En haut ») ;
  3. faire défiler et toucher « Sur l'écran d'accueil » (absent : « Modifier les actions » en bas de la liste) ;
  4. activer « Ouvrir comme app web » ;
  5. toucher « Ajouter ».

  [Aide Apple (fr-CA)](https://support.apple.com/fr-ca/guide/iphone/iphea86e5236/ios), [version anglaise](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios). Le libellé fr-FR n'a pas été vérifié séparément.
- iOS 17 et 18 : bouton Partager, puis « Sur l'écran d'accueil » ; un site dont le manifest a `display: standalone` ouvre en web app, sans bascule. [Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [WebKit Features in Safari 17.0](https://webkit.org/blog/14445/webkit-features-in-safari-17-0/)
- Depuis iOS 17, « Add to Home Screen » existe aussi dans Safari View Controller, donc dans d'autres navigateurs et des navigateurs intégrés aux apps. [WWDC23, What's new in web apps](https://developer.apple.com/videos/play/wwdc2023/10120/)

## 2. L'URL ouverte au lancement

- Manifest (W3C, WD du 2026-12-04), traitement de `start_url` : l'URL de départ vaut d'abord l'URL du document, puis est remplacée par `start_url` si celle-ci est une chaîne non vide, analysable et de même origine que le document. Le membre est « purely advisory » : l'agent utilisateur « MAY ignore it » et peut laisser l'utilisateur modifier l'URL. [Web Application Manifest, §1.10](https://www.w3.org/TR/appmanifest/)
- La spec ne compare que l'origine et le chemin pour « within scope » : requête et fragment sont ignorés. Même source.
- Apple, WWDC23 : « The start_url is the URL that is loaded when the web app is first opened. » [WWDC23, What's new in web apps](https://developer.apple.com/videos/play/wwdc2023/10120/)
- Depuis Safari 15.4, le manifest est lu au chargement de la page, plus au moment de « Ajouter à l'écran d'accueil ». [New WebKit Features in Safari 15.4](https://webkit.org/blog/12445/new-webkit-features-in-safari-15-4/)
- Témoignage non-Apple (Christian Liebel, w3c/manifest#784, 2024-11-13) : Safari ajoute l'app sans la lancer, charge `start_url` à l'ouverture, et retombe sur la page qui lie le manifest si `start_url` est absent. [public-webapps-github, 2024-11](https://lists.w3.org/Archives/Public/public-webapps-github/2024Nov/0235.html)
- **Non confirmé** : qu'iOS utilise l'URL courante plutôt que `start_url` quand la page est dans le `scope`. Aucune source primaire trouvée (blog WebKit, aide Apple, WWDC23, Bugzilla). La recherche dans le code n'aide pas : l'ajout à l'écran d'accueil vit dans Safari, qui n'est pas open source.
- **Non confirmé** : qu'iOS garde le fragment `#…` de l'URL de départ quand il retombe sur l'URL du document. La spec le garderait (l'URL du document inclut le fragment), aucune source Apple ne le dit.
- **Donc, avec notre `start_url: "/"`** : d'après la spec et WWDC23, la web app installée s'ouvre sur `https://<app>/`, sans `#secret`. Combinée au stockage séparé (question 3), elle démarre sans secret, même si le lien a été ouvert dans Safari juste avant.

## 3. Stockage de la web app et plafond de 7 jours

- **Séparé de Safari.** Apple, WWDC23 : « Home Screen web apps have a standalone, app-like experience on iOS, with separate cookies and storage from the browser. » [WWDC23](https://developer.apple.com/videos/play/wwdc2023/10120/) Brent Fulgham (Apple), 2022 : « Home Screen apps are created as isolated entities without shared state with the browser. » [Bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849)
- **Seuls les cookies sont copiés, depuis iOS 17.2**, au moment de l'ajout : « the cookies are copied over, including the information about login state », « No other kind of local storage is copied over ». Ensuite, plus rien n'est partagé. [WebKit Features in Safari 17.2](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/)
- **Le plafond de 7 jours** (ITP, mars 2020) : Safari supprime tout le stockage écrit par script (IndexedDB, localStorage, sessionStorage, enregistrements et caches de service worker, media keys) après sept jours **d'utilisation de Safari** sans interaction de l'utilisateur avec le site. [Full Third-Party Cookie Blocking and More](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)
- **La web app de l'écran d'accueil y échappe.** Même billet : « Web applications added to the home screen are not part of Safari and thus have their own counter of days of use », et « We do not expect the first-party in such a web application to have its website data deleted. » Le code le confirme : la suppression ITP saute les domaines de `domainsExemptFromWebsiteDataDeletion()`, qui contient le domaine de la web app (`standaloneApplicationDomain`, commentaire : « This can be home screen web applications, app-bound domains, or similar »). Lu dans le code ([ResourceLoadStatisticsStore.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebKit/NetworkProcess/Classifier/ResourceLoadStatisticsStore.cpp), `registrableDomainsToDeleteOrRestrictWebsiteDataFor`).
- Quotas : une web app de l'écran d'accueil a les mêmes quotas que dans le navigateur (par origine jusqu'à 60 % du disque, au total 80 %). Reste l'éviction par quota ou par manque d'espace, en LRU par origine. [Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
- WebKit a aussi une « time-based eviction » dans `NetworkStorageManager` (seuil fixé par l'app hôte, passe au plus une fois tous les 7 jours) qui ne regarde que « page active », « origine persistée » et « abonnement push ». Lu dans le code ([NetworkStorageManager.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebKit/NetworkProcess/storage/NetworkStorageManager.cpp)). **Non confirmé** : si Safari ou les web apps iOS l'activent, et avec quel seuil.

## 4. Savoir qu'on tourne dans la web app installée

- `navigator.standalone` : exposé sur toutes les plateformes Cocoa (`ENABLE_NAVIGATOR_STANDALONE 1`), renvoie le réglage `standalone` que l'app hôte donne à la page. Lu dans le code ([Navigator.idl](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebCore/page/Navigator.idl), [Navigator.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebCore/page/Navigator.cpp), [PlatformEnableCocoa.h](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WTF/wtf/PlatformEnableCocoa.h)). Non standard ; absent des types DOM de TypeScript.
- `@media (display-mode: standalone)` : WebKit le calcule à partir du manifest que l'app hôte passe à la `WKWebView` (`_applicationManifest`), pas du `<link rel="manifest">` de la page. Sans ce manifest, la valeur est `browser` ; avec, c'est son `display`. Lu dans le code ([MediaQueryFeatures.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebCore/css/query/MediaQueryFeatures.cpp), `displayModeFeatureSchema`). Un onglet Safari répond donc `browser` ; la web app installée avec notre manifest devrait répondre `standalone`. **Non confirmé** sur appareil, et pour un site ajouté sans manifest sous iOS 26.
- Un témoignage dans le bug 303885 (iOS 26, 2026) rapporte `navigator.standalone === true` dans une web app installée. [Bug 303885](https://bugs.webkit.org/show_bug.cgi?id=303885)
- Le plus fiable sur iOS : `navigator.standalone === true`, avec `matchMedia("(display-mode: standalone)")` en second (standard, utile hors iOS). Les deux dépendent de l'app hôte ; si l'utilisateur décoche « Ouvrir comme app web », il obtient un signet qui ouvre Safari, et les deux disent « navigateur », à raison.

## 5. `navigator.storage.persist()` dans un onglet Safari

- L'API existe : `persist()`, `persisted()` et `estimate()` sont décrites dans la politique de stockage de Safari 17 (iOS 17, iPadOS 17, macOS Sonoma). Par défaut, toute origine est en « best-effort ». « WebKit currently grants a request based on heuristics like whether the website is opened as a Home Screen Web App. » [Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
- Le billet ne dit pas que le mode persistant protège de la suppression ITP de 7 jours. Il dit seulement : « Origin might be excluded from eviction if it has active page at the time of eviction, or its storage is in persistent mode. »
- Le code tranche : `persist()` n'est accordé que si le domaine figure **déjà** dans la liste des domaines exemptés de suppression : app-bound, gérés (MDM), « persisted sites » fixés par l'app hôte (`_persistedSites`, SPI depuis iOS 18.2), ou domaine de la web app installée. Sinon, `persist()` renvoie `false`. Lu dans le code ([NetworkStorageManager.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebKit/NetworkProcess/storage/NetworkStorageManager.cpp), `persistOrigin` ; [ResourceLoadStatisticsStore.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebKit/NetworkProcess/Classifier/ResourceLoadStatisticsStore.cpp), `domainsExemptFromWebsiteDataDeletion` ; [WebsiteDataStore.cpp](https://github.com/WebKit/WebKit/blob/22ef012851207853dc33cbf442d695fe8778ae55/Source/WebKit/UIProcess/WebsiteData/WebsiteDataStore.cpp), `setPersistedSiteURLs`).
- Donc, dans un onglet Safari : `persist()` ne fait pas entrer le site dans l'exemption ; il ne fait que constater une exemption déjà décidée par Safari. **Non confirmé** : les critères de Safari pour `_persistedSites` (signets, favoris ?) ; rien de public.

## Ce qu'on en retient pour Écureuil

- **Garder le `#secret` dans l'URL ne suffit pas avec `start_url: "/"`.** La web app installée s'ouvre sur `/` sans fragment (spec + WWDC23) et avec un `localStorage` vide (stockage séparé, rien copié sauf les cookies) : on reproduit la perte de synchro, cette fois dès le premier lancement. Trois pistes, à trancher avec Nicolas :
  - retirer `start_url` du manifest (vite-plugin-pwa l'ajoute par défaut) pour que l'URL de départ soit celle du document, fragment compris d'après la spec. Le comportement d'iOS ici n'est **pas confirmé** : à tester sur l'iPhone avant de s'y fier ;
  - écrire le secret dans un cookie : iOS ≥ 17.2 copie les cookies à l'ajout. Mais un cookie part vers Cloudflare Pages à chaque requête, ce que le fragment évite (ADR 3), et un cookie posé en JavaScript dans Safari tombe aussi sous le plafond de 7 jours avant l'ajout ;
  - dans la web app installée sans secret, demander d'ouvrir ou de coller le lien, au lieu d'échouer en silence.

  Décision : le cookie, en plus de `localStorage` ([ADR 7](../adr/0007-secret-du-lien-aussi-dans-un-cookie.md)) ; un appareil sans secret demande le lien.
- **Une fois installée, la web app est à l'abri des 7 jours.** C'est elle qu'il faut viser, pas l'onglet Safari.
- **Afficher le guide d'installation seulement hors web app** : `navigator.standalone !== true` et pas `(display-mode: standalone)`. Il faut un garde de type (`"standalone" in navigator`) plutôt qu'un cast.
- **Le guide décrit le chemin iOS 26+** : Menu › Partager › « Sur l'écran d'accueil » › « Ouvrir comme app web » activé › « Ajouter ». Aucune API pour le déclencher ni pour savoir s'il a été fait.
- **`navigator.storage.persist()` n'aide pas dans l'onglet Safari** : il renvoie `false` tant que Safari n'a pas déjà exempté le site. Dans la web app installée, il devrait renvoyer `true` et protège en plus de l'éviction par quota. Utile seulement comme garde-fou.
- **À vérifier sur l'iPhone avant d'écrire le code** : l'URL réelle au lancement (avec et sans `start_url`), la présence du fragment, `navigator.standalone`, `display-mode` et le résultat de `persist()` dans les deux contextes.
