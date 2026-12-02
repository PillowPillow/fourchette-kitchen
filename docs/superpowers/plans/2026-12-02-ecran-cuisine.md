# Écran cuisine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Afficher en cuisine les tickets envoyés par la caisse, en trois colonnes (*À faire*, *En cours*, *Prêt*), et les faire avancer sans retour.

**Architecture:** Le statut est stocké sur `dispatches` dans `fourchette-api`, qui implémente les deux routes `/api/kitchen/tickets` aujourd'hui en 501. `fourchette-kitchen` relit la liste toutes les 5 secondes et affiche le tableau avec le design system copié de `fourchette-pos`.

**Tech Stack:** API : Node ≥ 24.15, Hono, `node:sqlite`, `node:test`. Écran : React 19, Vite, Tailwind 4, shadcn/ui, `node:test` (logique pure, sans test de composant).

**Spec:** `fourchette-kitchen/docs/superpowers/specs/2026-12-02-ecran-cuisine-design.md`

## Global Constraints

- Tâches 1 à 3 dans `fourchette-api`, 4 à 6 dans `fourchette-kitchen`. `fourchette-pos` est lu, jamais modifié.
- Branche `feature/ecran-cuisine` depuis `main` dans les deux dépôts. Ni push ni PR. Les `.DS_Store` non suivis de `fourchette-api` ne sont pas commités.
- `npm run verify` vert avant chaque commit.
- Registre npm configuré (`http://127.0.0.1:4873/`) jamais contourné ; s'il ne répond pas, s'arrêter et le dire.
- Contrat : deux copies identiques (`fourchette-api/contract/ticket.ts`, `fourchette-kitchen/src/contract.ts`). Champs ajoutés, aucun renommé ni retiré. `advance` reste appelable sans corps.
- Textes à l'écran en français. Pas de commentaire, sauf un *pourquoi* que le code ne montre pas, en une ligne.
- Hors périmètre : son, minuteur, impression, vue par poste, glisser-déposer, geste « servi », signalement d'une note modifiée, croisement allergie / composition.
- Chaque message de commit se termine par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **API qui accepte la connexion mais ne répond jamais** : l'appel doit échouer en 8 s avec « L'API ne répond pas », sinon l'écran est figé sans le dire (tâche 5).
2. **API plus lente que 5 s** : les relectures ne doivent pas se chevaucher, sinon chaque réponse est jetée par la suivante et rien ne s'affiche (tâche 5).
3. **API redémarrée (base en mémoire, numéros réutilisés)** : un appui sur un ticket d'avant le redémarrage doit être refusé, pas avancer un autre ticket à un statut différent (tâche 3).
4. **Nom de plat sans suffixe, ou réduit à un « … »** : jamais de ligne vide (tâche 5).
5. **Note de 200 caractères sans espace** : elle passe à la ligne sans élargir la colonne ni pousser la flèche hors du ticket (tâche 6).

---

### Task 1: Le numéro d'envoi redevient un nombre, l'envoi porte un statut

**Files:**
- Modify: `fourchette-api/src/schema.sql` (table `dispatches`)
- Test: `fourchette-api/test/dispatches.test.ts`

**Interfaces:**
- Produces: colonnes `dispatches.number INTEGER PRIMARY KEY`, `dispatches.status TEXT NOT NULL DEFAULT 'todo'` (`CHECK` sur `'todo'`, `'in-progress'`, `'ready'`), `dispatches.ready_at INTEGER` (millisecondes, `NULL` tant que non prêt).

- [ ] **Step 1: Créer la branche** : `git switch -c feature/ecran-cuisine`

- [ ] **Step 2: Écrire le test qui échoue** (ajouter `serviceApp` à l'import de `../test-utils/app.ts`)

```ts
test('dispatch numbers are numbers, in numeric order', async () => {
  const { body } = await call<Dispatch[]>(serviceApp(), 'GET', '/api/dispatches')
  assert.deepEqual(body.map((dispatch) => dispatch.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
})
```

- [ ] **Step 3: Vérifier l'échec** : `node --test test/dispatches.test.ts`. Attendu : FAIL, reçu `'1', '10', '11'…`
- [ ] **Step 4: Modifier la table `dispatches`** avec les trois colonnes ci-dessus. `send()` et `data/service.sql` ne changent pas.
- [ ] **Step 5: Vérifier** : `npm run verify`. Attendu : PASS
- [ ] **Step 6: Commit** : `fix: store dispatch numbers as integers, with a kitchen status`

---

### Task 2: `GET /api/kitchen/tickets`

**Files:**
- Modify: `fourchette-api/contract/ticket.ts`, `fourchette-api/src/routes/kitchen.ts`, `fourchette-api/src/app.ts` (passer `db`)
- Create: `fourchette-api/src/domain/kitchen.ts`
- Test: `fourchette-api/test/kitchen.test.ts`

**Interfaces:**
- Consumes: colonnes de la tâche 1.
- Produces: `Line.cancelled: boolean`, `Ticket.allergies: string[]` (contrat) ; `listTickets(db: DatabaseSync): Ticket[]` ; `kitchenRoutes(db: DatabaseSync): Hono`.

- [ ] **Step 1: Étendre le contrat** avec les deux champs, et remplacer le commentaire de la route POST par :

```ts
// POST /api/kitchen/tickets/:id/advance  → Ticket, ou 409 { error: string }
//      corps facultatif { from: TicketStatus } : 409 si le ticket n'est plus à ce statut
```

- [ ] **Step 2: Écrire les tests qui échouent** dans `test/kitchen.test.ts`. Le test des 501 ne garde que la route `advance`, jusqu'à la tâche 3.

```ts
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'
import type { Ticket } from '../contract/ticket.ts'

const list = async (app: Hono) => (await call<Ticket[]>(app, 'GET', '/api/kitchen/tickets')).body

test('one ticket per dispatch with kitchen lines, oldest first, all to do', async () => {
  const tickets = await list(serviceApp())
  assert.deepEqual(tickets.map((ticket) => ticket.number), [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12])
  assert.ok(tickets.every((ticket) => ticket.status === 'todo' && ticket.id === ticket.number))
})

test('a ticket carries its table and its kitchen lines, without drinks', async () => {
  assert.deepEqual((await list(serviceApp()))[0], {
    id: 1, number: 1, table: 6, status: 'todo', allergies: [],
    lines: [
      { id: 1, dish: 'Œuf mayonnaise « valeur sûre »', quantity: 1, note: null, cancelled: false },
      { id: 2, dish: 'Foie gras « premium »', quantity: 1, note: null, cancelled: false },
    ],
  })
})

test('a new dispatch arrives; allergies declared afterwards show on it', async () => {
  const app = serviceApp()
  await call(app, 'POST', '/api/orders/7/send')
  const find = async () => (await list(app)).find((ticket) => ticket.number === 13)
  assert.deepEqual((await find())?.allergies, ['arachide'])
  await call(app, 'PUT', '/api/orders/7/allergies', { allergies: ['lait'] })
  assert.deepEqual((await find())?.allergies, ['lait'])
})

test('cancelled lines and edited notes are up to date; a fully cancelled ticket stays', async () => {
  const app = serviceApp()
  await call(app, 'PATCH', '/api/orders/1/lines/1', { note: 'sans sel' })
  await call(app, 'DELETE', '/api/orders/1/lines/1')
  await call(app, 'DELETE', '/api/orders/1/lines/2')
  assert.deepEqual((await list(app))[0]?.lines.map((line) => [line.note, line.cancelled]), [['sans sel', true], [null, true]])
})

test('order: to do, in progress, then ready with the latest first; a tie puts the highest number first', async () => {
  const db = openDb('service')
  db.exec("UPDATE dispatches SET status = 'in-progress' WHERE number IN (2, 1)")
  db.exec("UPDATE dispatches SET status = 'ready', ready_at = 100 WHERE number IN (6, 7)")
  db.exec("UPDATE dispatches SET status = 'ready', ready_at = 200 WHERE number = 3")
  assert.deepEqual((await list(createApp(db))).map((ticket) => ticket.number), [4, 8, 9, 10, 11, 12, 1, 2, 3, 7, 6])
})

test('payment removes ready tickets only', async () => {
  const db = openDb('service')
  db.exec("UPDATE dispatches SET status = 'ready', ready_at = 1 WHERE number = 1")
  const app = createApp(db)
  await call(app, 'POST', '/api/orders/1/pay')
  const numbers = (await list(app)).map((ticket) => ticket.number)
  assert.ok(!numbers.includes(1))
  assert.ok(numbers.includes(3) && numbers.includes(10))
})
```

- [ ] **Step 3: Vérifier l'échec** : `node --test test/kitchen.test.ts`. Attendu : FAIL (501)
- [ ] **Step 4: Implémenter `listTickets`** dans `src/domain/kitchen.ts` et la brancher dans `kitchenRoutes(db)`. Les lignes suivent leur `id` et la `station` vient de `categories` par `dishes.category`.
- [ ] **Step 5: Vérifier** : `npm run verify`. Attendu : PASS
- [ ] **Step 6: Commit** : `feat: list kitchen tickets`

---

### Task 3: `POST /api/kitchen/tickets/:id/advance`

**Files:**
- Modify: `fourchette-api/src/domain/kitchen.ts`, `fourchette-api/src/routes/kitchen.ts`
- Test: `fourchette-api/test/kitchen.test.ts`

**Interfaces:**
- Consumes: `listTickets`, `kitchenRoutes(db)`, `reject` / `isRejection`, `parseId`.
- Produces: `advance(db: DatabaseSync, id: number, from: TicketStatus | null): Ticket | Rejection`.

- [ ] **Step 1: Écrire les tests qui échouent** (le test des 501 disparaît)

```ts
const advance = (app: Hono, id: number | string, body?: unknown) =>
  call<Ticket & { error?: string }>(app, 'POST', `/api/kitchen/tickets/${id}/advance`, body)

test('advance without a body: to do, in progress, ready, then 409', async () => {
  const app = serviceApp()
  const first = await advance(app, 1)
  assert.deepEqual([first.status, first.body.status], [200, 'in-progress'])
  assert.equal((await advance(app, 1)).body.status, 'ready')
  const rejected = await advance(app, 1)
  assert.equal(rejected.status, 409)
  assert.deepEqual(rejected.body, { error: 'Ticket déjà prêt' })
})

test('two screens press at once: the ticket moves one step only', async () => {
  const app = serviceApp()
  assert.equal((await advance(app, 1, { from: 'todo' })).status, 200)
  const second = await advance(app, 1, { from: 'todo' })
  assert.equal(second.status, 409)
  assert.deepEqual(second.body, { error: 'Le ticket a déjà avancé' })
  assert.equal((await list(app)).find((ticket) => ticket.number === 1)?.status, 'in-progress')
})

test('a stale from is refused before the ready check, and after an API restart', async () => {
  const app = serviceApp()
  await advance(app, 1)
  await advance(app, 1)
  assert.deepEqual((await advance(app, 1, { from: 'todo' })).body, { error: 'Le ticket a déjà avancé' })
  assert.equal((await advance(serviceApp(), 1, { from: 'in-progress' })).status, 409)
})

test('unknown, invalid or drinks-only ticket: 404', async () => {
  const app = serviceApp()
  for (const id of [99, 5, 'abc']) {
    const { status, body } = await advance(app, id)
    assert.equal(status, 404, String(id))
    assert.deepEqual(body, { error: 'Ticket inconnu' })
  }
})

test('malformed body or invalid from: 400, the ticket does not move', async () => {
  const app = serviceApp()
  for (const body of [{ from: 'done' }, { from: null }, { from: 1 }, []]) {
    const response = await advance(app, 1, body)
    assert.equal(response.status, 400, JSON.stringify(body))
    assert.deepEqual(response.body, { error: 'Requête mal formée' })
  }
  const raw = await app.request('/api/kitchen/tickets/1/advance', { method: 'POST', body: '{' })
  assert.equal(raw.status, 400)
  assert.equal((await list(app))[0]?.status, 'todo')
})

test('an empty object advances like no body', async () => {
  assert.equal((await advance(serviceApp(), 1, {})).body.status, 'in-progress')
})

test('a paid order still advances, and leaves the list once ready', async () => {
  const app = serviceApp()
  await call(app, 'POST', '/api/orders/1/pay')
  await advance(app, 1)
  const ready = await advance(app, 1)
  assert.deepEqual([ready.status, ready.body.status], [200, 'ready'])
  assert.ok(!(await list(app)).some((ticket) => ticket.number === 1))
})
```

- [ ] **Step 2: Vérifier l'échec** : `node --test test/kitchen.test.ts`. Attendu : FAIL (501)
- [ ] **Step 3: Implémenter `advance` et la route.** Ordre des contrôles : ticket (404), corps (400), `from` périmé (409), déjà prêt (409). Lire le corps avec `c.req.text()` : vide vaut « sans corps », ce que `readBody` ne distingue pas. Poser `ready_at = Date.now()` au passage à `ready`.
- [ ] **Step 4: Vérifier** : `npm run verify`. Attendu : PASS
- [ ] **Step 5: Commit** : `feat: advance kitchen tickets`

---

### Task 4: Le design system de la caisse dans la cuisine

**Files:**
- Modify: `fourchette-kitchen/package.json`, `package-lock.json`, `src/styles.css`, `src/contract.ts`
- Replace (copie de `fourchette-pos`) : `src/components/ui/{button,badge,card,alert}.tsx`
- Create (copie de `fourchette-pos`) : `src/components/LoadError.tsx`, `src/lib/useLock.ts`

**Interfaces:**
- Produces: `useLock(): { busy, guard }`, `LoadError({ message, onRetry })` ; classes `bg-screen`, `bg-column`, `border-column-border`, `text-on-screen`, `.ticket-slip` ; le contrat de la tâche 2.

- [ ] **Step 1: Branche et documents** : `git switch -c feature/ecran-cuisine`, puis commit de `docs/` : `docs: design and plan of the kitchen screen`
- [ ] **Step 2: Polices** : `npm install @fontsource-variable/bricolage-grotesque@^5.3.0 @fontsource-variable/atkinson-hyperlegible-next@^5.3.0 @fontsource-variable/atkinson-hyperlegible-mono@^5.3.0 && npm uninstall @fontsource-variable/geist`
- [ ] **Step 3: Copier** les six fichiers et le contrat. Vérifier que `diff ../fourchette-api/contract/ticket.ts src/contract.ts` ne renvoie rien.
- [ ] **Step 4: `styles.css`** : reprendre celui de la caisse sans `.slip` ni `.dark`. Garder ses jetons **tels quels** : `background`, `card` et `foreground` servent aux composants sur papier blanc, donc ne pas les assombrir. Ajouter `--screen: #17211F`, `--column: #22322F`, `--column-border: #6B746F`, `--on-screen: #FBFAF6`, déclarés dans `@theme inline`, et `body` en `bg-screen text-on-screen`. Ajouter `.ticket-slip`, symétrique de `.slip` : dents en haut, couleur `var(--column)`.
- [ ] **Step 5: Vérifier** : `npm run verify && npm run build`. Attendu : PASS
- [ ] **Step 6: Commit** : `feat: bring the till's design system to the kitchen`

---

### Task 5: La logique de l'écran

**Files:**
- Modify: `fourchette-kitchen/src/lib/format.ts`, `src/lib/api.ts`
- Create: `fourchette-kitchen/src/lib/board.ts`, `src/lib/poll.ts`
- Test: `src/lib/format.test.ts`, `src/lib/api.test.ts`, `src/lib/board.test.ts`, `src/lib/poll.test.ts`

**Interfaces:**
- Produces:
  - `shortName(dish: string): string`
  - `COLUMNS: { status: TicketStatus; title: string }[]` (« À faire », « En cours », « Prêt »), `ticketsIn(tickets: Ticket[], status: TicketStatus): Ticket[]`, `isCancelled(ticket: Ticket): boolean`
  - `poll(task: () => Promise<void>, delayMs: number): () => void`
  - `call<T>(method, url, body?, timeoutMs = 8000)`

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// format.test.ts
test('shortName drops the trailing suffix, never the whole name', () => {
  assert.equal(shortName("Soupe à l'oignon « retour d'expérience »"), "Soupe à l'oignon")
  assert.equal(shortName('Pad thaï'), 'Pad thaï')
  assert.equal(shortName('« MVP »'), '« MVP »')
})

// board.test.ts
const line = (cancelled: boolean) => ({ id: 1, dish: 'Soupe', quantity: 1, note: null, cancelled })
const ticket = (number: number, status: TicketStatus, cancelled: boolean[] = [false]): Ticket => ({
  id: number, number, table: 1, status, allergies: [], lines: cancelled.map(line),
})

test('ticketsIn keeps the order of the API', () => {
  const tickets = [ticket(3, 'todo'), ticket(9, 'ready'), ticket(4, 'todo'), ticket(2, 'ready')]
  assert.deepEqual(ticketsIn(tickets, 'ready').map((t) => t.number), [9, 2])
  assert.deepEqual(COLUMNS.map((column) => column.title), ['À faire', 'En cours', 'Prêt'])
})

test('a ticket is cancelled when every line is', () => {
  assert.equal(isCancelled(ticket(1, 'todo', [true, true])), true)
  assert.equal(isCancelled(ticket(1, 'todo', [true, false])), false)
})

// poll.test.ts
test('poll waits for the task before counting again, and stops', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let runs = 0
  let finish = () => {}
  const stop = poll(() => { runs++; return new Promise<void>((done) => { finish = done }) }, 5000)
  assert.equal(runs, 0)
  t.mock.timers.tick(5000)
  t.mock.timers.tick(20000)
  assert.equal(runs, 1)
  finish()
  await new Promise(setImmediate)
  t.mock.timers.tick(5000)
  assert.equal(runs, 2)
  stop()
  finish()
  await new Promise(setImmediate)
  t.mock.timers.tick(20000)
  assert.equal(runs, 2)
})

// api.test.ts
test('an API that never answers: the call fails', async (t) => {
  t.mock.method(globalThis, 'fetch', (_url: string, init: RequestInit) =>
    new Promise((_, refuse) => {
      const keepAlive = setTimeout(() => {}, 1000)
      init.signal?.addEventListener('abort', () => { clearTimeout(keepAlive); refuse(init.signal?.reason) })
    }))
  await assert.rejects(call('GET', '/api/kitchen/tickets', undefined, 10), { message: "L'API ne répond pas" })
})

test('a body cut short is a failure, not empty data', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('[{', { status: 200 }))
  await assert.rejects(call('GET', '/api/kitchen/tickets'), { message: "L'API ne répond pas" })
})
```

- [ ] **Step 2: Vérifier l'échec** : `node --test`. Attendu : FAIL (exports manquants)
- [ ] **Step 3: Implémenter.** `call` utilise `AbortSignal.timeout(timeoutMs)` et traite toute réponse au corps JSON illisible comme « L'API ne répond pas », sauf une erreur 4xx qui garde `errorMessage`. `poll` attend `delayMs`, lance la tâche, puis recommence seulement quand elle est finie, même en échec.
- [ ] **Step 4: Vérifier** : `npm run verify`. Attendu : PASS
- [ ] **Step 5: Commit** : `feat: kitchen board logic, sequential polling and call timeout`

---

### Task 6: Le tableau

**Files:**
- Modify: `fourchette-kitchen/src/App.tsx`
- Create: `fourchette-kitchen/src/components/TicketCard.tsx`, `src/components/Board.tsx`

**Interfaces:**
- Consumes: tout ce que produisent les tâches 4 et 5, `useData`, `call`, `sentence`, `quantity`.
- Produces: `Board({ tickets, onAdvance })`, `TicketCard({ ticket, onAdvance })` avec `onAdvance: (ticket: Ticket) => Promise<void>`.

- [ ] **Step 1: `TicketCard`** : `article` blanc `.ticket-slip`. « n° X » et pastille « Table Y » ; bandeau « Allergie : arachide, lait » sur fond `destructive`, texte blanc, absent si la liste est vide ; lignes `quantity(line.quantity, shortName(line.dish))` ; note sur fond `accent`, en gras ; ligne annulée barrée avec un badge « Annulé » ; badge « Annulé » en tête si `isCancelled`. Notes et noms avec `wrap-anywhere`. Bouton ambre « → » (au moins 44 px, `aria-label="Faire avancer le ticket n° X"`), absent si `ready`, désactivé par le `useLock` du ticket.
- [ ] **Step 2: `Board`** : une `section` par colonne de `COLUMNS`, titre « À faire (9) » centré et pointillés dessous, liste qui défile seule. Tickets indexés par `id`. Colonne vide : « Aucun ticket ». À partir de 1024 px : trois colonnes dans la hauteur de l'écran ; en dessous, colonnes empilées.
- [ ] **Step 3: `App`** : `useData<Ticket[]>('/api/kitchen/tickets')` et `useEffect(() => poll(reload, 5000), [reload])`. `onAdvance` appelle `call('POST', '/api/kitchen/tickets/<id>/advance', { from: ticket.status })`, met l'erreur dans une alerte `destructive` avec « Fermer » (comme `App.tsx` de la caisse), l'efface en cas de succès, puis attend `reload()` dans tous les cas. Erreur de chargement : `LoadError` si aucune donnée, sinon alerte au-dessus du tableau, qui reste affiché. En-tête souligné d'un filet ambre ; avis « Données fictives » et pied de page conservés.
- [ ] **Step 4: Vérifier** : `npm run verify && npm run build`. Attendu : PASS
- [ ] **Step 5: Vérifier à l'écran.** Les ports 3000 et 5173 doivent être libres. `npm run dev` dans `fourchette-api` et `fourchette-kitchen`, navigateur sur http://localhost:5173, écran de 1280 × 800 :
  - 11 tickets en *À faire*, n° 1 en haut, pas de n° 5, chaque colonne défile seule ;
  - `curl -X POST localhost:3000/api/orders/7/send` : le n° 13 apparaît en moins de 6 s, avec « Allergie : arachide » ;
  - avancer deux tickets jusqu'à *Prêt* : le dernier est en haut, sans flèche ;
  - `curl -X DELETE localhost:3000/api/orders/7/lines/27` : ligne barrée avec « Annulé » ;
  - `curl -X PATCH localhost:3000/api/orders/7/lines/28 -H 'Content-Type: application/json' -d "{\"note\":\"$(printf 'x%.0s' {1..200})\"}"` : la note passe à la ligne, la flèche reste dans le ticket ;
  - avancer le n° 1 en double par `curl` puis à l'écran avant la relecture : « Le ticket a déjà avancé », ticket remis à jour ;
  - arrêter l'API : tickets toujours visibles et « L'API ne répond pas » ; la relancer : l'alerte disparaît seule.
- [ ] **Step 6: Commit** : `feat: kitchen board`
- [ ] **Step 7: Vérification finale** : `npm run verify` dans les deux dépôts, `git status` propre (hors `.DS_Store`), les deux contrats identiques.
