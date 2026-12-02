# Écran cuisine — conception

Date : 2026-12-02. Légende : **[D]** décidé par le commanditaire ; **[P]** proposé dans la conversation, sans objection ; **[C]** choix du rédacteur, à vérifier à la relecture.

## Intention

Aujourd'hui, les cuisiniers de Fourchette & Cie n'ont pas les commandes envoyées depuis la caisse. On construit l'écran cuisine (`fourchette-kitchen`) : un tableau de tickets à trois colonnes, *À faire*, *En cours*, *Prêt*, conforme à la maquette fournie (décrite ci-dessous). Un ticket avance d'une colonne par appui sur sa flèche et ne revient jamais en arrière. **[D]**

Réussite : tout plat de cuisine envoyé par la caisse apparaît sur l'écran sans action du cuisinier, avec ce qu'il doit savoir (quantité, note, allergies, annulation), et le cuisinier suit son avancement.

## Existant (vérifié dans le code)

- **API** : `GET /api/kitchen/tickets` et `POST /api/kitchen/tickets/:id/advance` répondent 501 (`src/routes/kitchen.ts`), et `test/kitchen.test.ts` vérifie ces 501. `kitchenRoutes()` ne reçoit pas la base. Aucun statut de ticket n'est stocké.
- **Contrat** : `fourchette-api/contract/ticket.ts` et `fourchette-kitchen/src/contract.ts` sont identiques.
- **Bug** : `dispatches.number` est `TEXT PRIMARY KEY` dans `src/schema.sql`. `GET /api/dispatches` renvoie des chaînes triées comme du texte (`"1","10","11","12","2"`…).
- **Poste** : `categories.station` vaut `kitchen` ou `bar` (les boissons sont au bar).
- **Après envoi** : la caisse peut modifier une note et annuler une ligne (`lines.cancelled = 1`, la ligne reste). Les allergies sont sur `orders.allergies` et changent tant que la commande n'est pas encaissée. `lines.modified` n'est ni lue ni écrite par le code de `src`.
- **Base** : en mémoire, recréée depuis `src/schema.sql` et `data/*.sql` à chaque démarrage. Pas de migration à prévoir.
- **Écran** : `src/App.tsx` est un squelette. `useData` ne recharge qu'au montage et au focus, et garde les données déjà reçues en cas d'erreur.
- **Design system de la caisse** (`fourchette-pos`) : jetons dans `src/styles.css`, composants `ui/{button,badge,card,alert}.tsx` modifiés, polices Bricolage Grotesque et Atkinson Hyperlegible (Next et Mono), `.slip` (bord dentelé en bas, utilisé par l'addition), `useLock`, `LoadError`. La cuisine est restée sur shadcn d'origine, Geist et gris.

## Objectifs

### Tickets
- Un ticket correspond à un **envoi**, pas à une commande : une table peut en avoir plusieurs. **[P]**
- Seules les lignes `station = 'kitchen'` figurent. Un envoi sans ligne de cuisine ne donne pas de ticket (cas de l'envoi n° 5). **[P]**
- Un ticket montre : n° d'envoi, table, lignes « quantité × plat », notes. **[D par la maquette, sauf notes : P]**
- Allergies de la table en bandeau, lues à jour. **[D : contrat étendu ; P : présentation]**
- Ligne annulée : barrée, avec le mot « Annulé ». Si toutes les lignes sont annulées, le ticket reste, marqué « Annulé », et s'avance normalement. **[D : contrat étendu ; P : présentation]**
- Note : toujours la dernière version, sans signaler qu'elle a changé. **[P]**
- Nom du plat sans son suffixe « … », retiré à l'affichage seulement. **[P]**

### Colonnes
- *À faire* et *En cours* : plus ancien (plus petit n°) en haut. *Prêt* : dernier prêt en haut. **[P]**
- Un ticket *Prêt* disparaît quand sa commande est encaissée. Un ticket *À faire* ou *En cours* d'une commande encaissée reste affiché. **[D]**
- Chaque colonne défile seule et affiche son nombre de tickets. **[P]**

### Avancer
- Un appui sur la flèche suffit, sans confirmation. **[D]** Pas de flèche dans *Prêt*. **[P]**
- Pas de retour, y compris dans l'API. **[D]**
- Plusieurs écrans sont supposés possibles : un ticket ne saute jamais une étape parce que deux personnes ont appuyé. **[P]**

### Fraîcheur et pannes
- Rechargement toutes les 5 secondes, et après chaque appui. **[P]**
- API injoignable : les derniers tickets restent affichés, avec « L'API ne répond pas » bien visible. Une erreur sur la flèche affiche le message de l'API. **[P]**

## Hors périmètre

Son, minuteur, impression, vue par poste de cuisine, glisser-déposer, geste « servi », signalement d'une note modifiée, croisement entre allergie et composition des plats (`contains`, `traces`), modification de la caisse.

## À éviter absolument

- Un plat envoyé qui n'apparaît pas, ou un ticket qui disparaît sans avoir été vu (hors *Prêt* encaissé).
- Une allergie ou une annulation signalée par la seule couleur.
- Un écran figé qui semble à jour.

## Contraintes

- Le README de l'API annonce un « filet automatique » qui rejouera une histoire par les routes. Son contenu est inconnu. On ajoute des champs au contrat sans renommer ni retirer, et `advance` reste appelable sans corps. Le risque qu'il vérifie la forme exacte est accepté. **[D : option A]**
- `npm run verify` vert dans les deux dépôts modifiés (règle du README).
- Branche `feature/<nom>` depuis `main` dans chaque dépôt touché.
- Les polices s'installent par le registre npm configuré (`http://127.0.0.1:4873/`), jamais contourné. S'il ne répond pas, s'arrêter et le dire.

## Approches

| # | Approche | Pour | Contre |
|---|---|---|---|
| **1 (choisie)** | Statut sur `dispatches`, sondage 5 s | Peu de code ; notes, annulations, allergies relues donc à jour ; `send()` inchangé | Jusqu'à 5 s de retard ; une donnée de cuisine dans la table des envois |
| 2 | Table `tickets` créée dans `send()`, sondage | Cuisine isolée, plusieurs tickets par envoi possibles | `send()` modifié, 12 envois existants à reprendre, séparation non demandée |
| 3 | Comme 1, avec SSE | Affichage immédiat | Chaque route de commande doit prévenir l'écran ; reconnexion à gérer |

La 1 a été choisie par le commanditaire : la plus courte, une seule source de vérité. **[D]**

## Comment : API (`fourchette-api`, en premier)

- `dispatches.number` devient `INTEGER PRIMARY KEY`. Ajout de `status` (`todo` par défaut, `CHECK` sur les trois valeurs) et `ready_at`. Les envois de départ sont donc *À faire*. **[P]**
- Contrat, deux copies identiques : `Ticket.allergies: string[]`, `Line.cancelled: boolean`. `id` et `number` valent tous deux le numéro d'envoi. **[D pour les champs ; C pour `id`]**
- `GET /api/kitchen/tickets` : règles ci-dessus. Lignes dans l'ordre de leur `id`. Ordre de la liste : *À faire*, puis *En cours*, puis *Prêt*, chacun trié comme sa colonne ; à égalité de `ready_at`, le plus grand numéro d'abord. **[C]**
- `POST /api/kitchen/tickets/:id/advance` **[P, codes : C]**
  - corps facultatif `{ "from": TicketStatus }`, à documenter dans le commentaire du contrat. Sans corps, avance d'une étape ;
  - ticket inconnu, sans ligne de cuisine ou id invalide : 404 `Ticket inconnu` ;
  - ticket déjà *Prêt* : 409 `Ticket déjà prêt` ;
  - `from` différent du statut actuel : 409 `Le ticket a déjà avancé` ; ce contrôle passe avant celui de *Prêt* ;
  - `from` présent mais invalide, ou corps non vide mal formé : 400 `Requête mal formée` ;
  - succès : 200 et le ticket. `ready_at` est posé au passage à *Prêt*.
  - Un ticket *À faire* ou *En cours* d'une commande encaissée avance normalement ; une fois *Prêt*, il disparaît de la liste.
- Les tests des 501 sont remplacés par des tests des règles, avec un test de tri numérique sur `GET /api/dispatches`.

## Comment : écran (`fourchette-kitchen`)

- Copier depuis la caisse : les jetons et polices de `styles.css`, les quatre composants `ui`, `useLock`, `LoadError`. Retirer Geist. Copie assumée, comme `api.ts` et `useData.ts` déjà dupliqués. **[P]**
- Le rechargement périodique s'ajoute à l'écran, sans chevauchement d'état (`useData` ne garde déjà que la réponse la plus récente).
- Le nom court est une fonction pure testée dans `format.ts`.
- `useLock` empêche deux appels sur le même ticket ; chaque ticket a son propre verrou, pour qu'un appel lent ne bloque pas les autres. **[C]**
- Conserver l'avis « Données fictives de formation » et le pied de page existants. **[C]**

### Apparence

Maquette : fond très sombre vert-noir ; en-tête « Fourchette & Cie — Cuisine » souligné d'un filet ambre ; trois colonnes à bord gris arrondi, titre centré et pointillés dessous ; tickets blancs à bord dentelé **en haut**, « n° X » à gauche et « Table Y » en pastille à droite, lignes « 2 × Plat », bouton ambre « → » en bas à droite. Le mot « maquette » en haut à droite n'est pas repris. L'écriture manuscrite est lue comme un style de croquis : on utilise les polices de la caisse. **[P]**

Couleurs : encre, ambre, rouge et blanc viennent des jetons de la caisse. Fonds sombres, relevés au pixel sur la maquette (absente des dépôts), à déclarer comme jetons dans `styles.css` : écran `#17211F`, colonne `#22322F`, bordure de colonne `#6B746F`, texte clair `#FBFAF6`. L'ambre et l'encre de la maquette (`#F2B21C`, `#131A2A`) correspondent aux jetons de la caisse. **[P ; texte clair : C]** Boutons d'au moins 44 px. Allergie et note : texte plein, lisible à distance.

## Laissé au constructeur

Découpage des composants et des fonctions, requêtes SQL, tailles de texte, mise en page sous 1024 px de large, textes des colonnes vides.
