# 7. Le secret du lien vit aussi dans un cookie, pour l'app installée sur iPhone

Date : 2026-12-09

## Statut

Accepté. Nuance l'[ADR 3](0003-hebergement-cloudflare-effect-confine-au-coeur.md) : le secret n'atteint plus aucun serveur, sauf Cloudflare Pages, qui sert l'app.

## Contexte

Mariane utilise l'app dans un onglet Safari, sur iPhone. Safari efface le stockage d'un site après sept jours d'utilisation sans le visiter. Elle a perdu son secret et ses ajouts ne sont jamais partis. Une app ajoutée à l'écran d'accueil échappe à cet effacement. Mais elle s'ouvre sur le `start_url` du manifeste, sans le fragment, et avec un stockage vide : iOS ne copie de Safari que les cookies, au moment de l'ajout ([recherche](../research/ios-install.md)). Elle s'ouvrirait donc sans lien, et Mariane devrait le coller elle-même.

## Décision

L'appareil range le secret dans un cookie `ecureuil.lien` en plus de `localStorage`. Au lancement, il lit le secret dans l'adresse, puis dans `localStorage`, puis dans le cookie. L'app installée trouve ainsi le cookie copié par iOS et s'ouvre directement sur le foyer.

## Conséquences

- Le navigateur envoie le secret à Cloudflare Pages à chaque requête de l'app. Pages ne sert que des fichiers statiques et ne garde pas les cookies. L'API, sur une autre origine, ne le reçoit pas.
- Safari limite à sept jours la durée d'un cookie écrit par script. C'est assez : il doit seulement exister au moment de l'ajout à l'écran d'accueil, et l'app installée le recopie dans son propre stockage.

## Alternatives écartées

- **Faire coller le lien au premier lancement de l'app installée** : aucun code, mais une étape de plus pour Mariane, qui veut un lien qui marche, sans rien d'autre.
- **Retirer `start_url` du manifeste** pour qu'iOS ouvre l'adresse du moment de l'ajout, fragment compris : aucune source primaire ne confirme ce comportement sur iOS.
