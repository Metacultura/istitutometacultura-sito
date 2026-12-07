# Analisi del progetto — novembre 2026

**Data:** 14 novembre 2026
**Scopo:** ricostruire come funzionano il sito dell'Istituto MetaCultura e la
Scuola di Narrazione dopo l'uscita dello sviluppatore, che non ha lasciato
consegne.
**Metodo:** solo lettura. Nessun file esistente è stato modificato e nessun
servizio è stato toccato. Le uniche tracce lasciate sul server sono questo file
e alcune richieste `HEAD` di prova nel log di nginx (14/11, ore 17:55),
servite a capire se certi file erano pubblici.

> **Aggiornamento del 18 novembre 2026** (ultimo aggiornamento del registro
> alle 19:46). Dopo questa analisi, il 15 e il 18 novembre sono state fatte
> delle correzioni, una alla volta e con la verifica del committente. I §1-§10 descrivono il server **com'era il 14/11**; dove
> qualcosa è cambiato c'è una nota. Il registro completo degli interventi, con
> i backup, il modo di annullarli e cosa resta da fare, è nel **§11**.

Fonti lette: `CLAUDE.md` e `docs/` di questo progetto, `~/NEW-SITE-BRIEF.md`,
`~/istruzioni.txt`, `~/CLAUDE.md.nc-original.bak`, il `CLAUDE.md` della Scuola,
i vhost nginx, il codice, i log e la storia git. Dove la documentazione e la
realtà non coincidono, questo resoconto riporta **la realtà misurata** (vedi §8).

---

## 0. In breve

- Sul server `imc` (185.229.239.9) girano **due applicazioni Symfony distinte**:
  - il **sito dell'Istituto** (`istitutometacultura.org`), in
    `~/htdocs/istitutometacultura.org`, sotto l'utente `ame`;
  - la **Scuola di Narrazione** (`scuola.istitutometacultura.org`), in
    `/home/scuola/htdocs/scuola.istitutometacultura.org`, sotto un utente
    separato, `scuola`.
- **Il sito dell'Istituto non usa alcun database.** Notizie e pagine sono file.
  La **Scuola sì**: un database MariaDB, che oggi contiene soltanto gli
  account degli utenti.
- La Scuola ha **5 Ambienti**: l'Introduttivo, libero e senza login, e
  **quattro riservati** (Educativo, Interpretativo, Autoriale, Iperautoriale),
  cumulativi. Ogni livello vede anche tutto quello dei livelli sotto.
- `public/scuola` **non è la Scuola in funzione**. È una **copia integrale**
  fatta il 1° novembre, finita per errore dentro il sito pubblico dell'Istituto.
  **Espone su Internet le password della Scuola** (vedi §1).
- `public/progetto_babar` e `public/club-narrazione` sono **vecchi siti
  statici** copiati dal server Contabo: i materiali grezzi del Sistema Babar e
  alcuni video e flipbook.
- `~/scuola-narrazione` è **una bozza abbandonata**: lo scheletro vuoto da cui
  la Scuola è partita il 5 settembre. Non è usata da niente.
- **Git c'è, ma solo in locale** e fermo da mesi: nessuna copia remota, e gran
  parte del lavoro non è mai stato registrato. **Non esiste una procedura di
  deploy**: si lavora direttamente sul server di produzione.

---

## 1. Problemi urgenti trovati (da risolvere prima di tutto il resto)

> Non ho corretto niente: mi era stato chiesto di non modificare il server.
> Qui sotto ci sono il problema, la prova e il rimedio consigliato.
>
> **Stato al 18/11:** 1.1 risolto (copia tolta, password e `APP_SECRET`
> cambiati); 1.2 risolto (`/etc/sudoers.d/ame` rimosso); MariaDB ora ascolta
> solo su `127.0.0.1`. Restano aperti `10GB.bin`, l'account `luca` e
> Imunify360 senza licenza. Dettagli nel §11.

### 1.1 Le credenziali della Scuola sono scaricabili da chiunque — GRAVE

La cartella `public/scuola` sta dentro la cartella pubblica del sito
dell'Istituto, quindi nginx serve come file statico tutto quello che contiene.
Verificato il 14/11:

| Indirizzo | Risposta |
|---|---|
| `https://istitutometacultura.org/scuola/.env.local` | **200**, scaricabile |
| `https://istitutometacultura.org/scuola/.git/HEAD` | **200**: tutto il codice e la sua storia sono scaricabili |
| `https://istitutometacultura.org/scuola/CLAUDE.md`, `composer.json` | 200 |

Il file `.env.local` contiene **la password dell'utente MariaDB `scuola-app`**
e **l'`APP_SECRET` della Scuola**, cioè la chiave che firma i cookie «ricordami
per 30 giorni». Chi la conosce può fabbricarsi cookie validi. Il file è online
**dal 1° novembre**, giorno in cui la copia è comparsa.

Nel log di nginx, che parte dal 29/8, **non risultano download di `.env.local`
o di `.git` da parte di estranei**. Ci sono però scanner automatici che già a
ottobre cercavano `/scuola/.git/config` (allora la cartella non c'era e
ricevevano 404). L'assenza di prove non è una prova di assenza: le credenziali
vanno considerate compromesse.

Peggiora il quadro un altro fatto: in quella copia c'è anche
`public/index.php`, quindi `https://istitutometacultura.org/scuola/public/…`
potrebbe **eseguire la Scuola una seconda volta**, sotto l'utente `ame` e
collegata allo stesso database. Non l'ho provato apposta, per non eseguire
codice.

**Rimedio consigliato, in quest'ordine:**
1. togliere `public/scuola` dalla cartella pubblica, spostandola fuori da
   `htdocs` o cancellandola: la Scuola vera sta altrove e non ne ha bisogno (§5.1);
2. cambiare la password MariaDB di `scuola-app` e aggiornarla nel `.env.local`
   della Scuola **vera**;
3. generare un nuovo `APP_SECRET` per la Scuola: gli utenti dovranno rifare
   il login, ed è voluto.

### 1.2 `sudo` senza password per l'utente del sito — GRAVE

`/etc/sudoers.d/ame` contiene `ame ALL=(ALL:ALL) NOPASSWD: ALL`, creato il
29/8 alle 16:18 (il comando è nella cronologia della shell). Il `CLAUDE.md`
del progetto dice di averlo cancellato e avverte di **non rimetterlo mai**:
`ame` è anche l'utente con cui gira PHP, quindi qualunque falla nel sito
diventa subito accesso da amministratore all'intera macchina.

**Rimedio:** cancellare `/etc/sudoers.d/ame` (poi `sudo visudo -c`).
`ame` resta nel gruppo `sudo` e può ancora amministrare, ma con la password.

### 1.3 Altri punti da sistemare (meno urgenti)

- **`public/10GB.bin`**: file di prova da 10 GB, creato il 24/9 per i test
  di velocità HTTP/3 e scaricabile da chiunque. Si presta ad abusi di banda.
  Da cancellare.
- **MariaDB ascolta su tutte le interfacce** (`0.0.0.0:3306`). Oggi il
  firewall (ufw e Imunify360) non apre la porta 3306, quindi dall'esterno
  dovrebbe essere irraggiungibile. Non ho potuto verificarlo da fuori. Meglio
  comunque `bind-address = 127.0.0.1`.
- **L'account FTP `luca`** (uid 1007, registrato in CloudPanel) ha come
  cartella la `public/` del sito dell'Istituto, nel gruppo `ame`. Va chiarito
  chi lo usa. L'FTP (porta 21) è aperto.
- **Imunify360 non ha licenza** (dal `CLAUDE.md`): le protezioni sono
  installate ma inattive.

---

## 2. La mappa del server

Server `imc`: Debian 13, CloudPanel 6.0.8, nginx, PHP 8.5, MariaDB 12.3.
Disco da 224 GB, di cui 96 occupati. Ogni sito CloudPanel ha **un proprio
utente di sistema**:

| Sito | Utente | Cartella | PHP (porta interna) |
|---|---|---|---|
| `istitutometacultura.org` (+ `www.`) | `ame` | `/home/ame/htdocs/istitutometacultura.org` | 127.0.0.1:19001 |
| `scuola.istitutometacultura.org` | `scuola` | `/home/scuola/htdocs/scuola.istitutometacultura.org` | 127.0.0.1:20001 |
| `old.istitutometacultura.org` | `old` | `/home/old/…` (vecchi laboratori, es. Romeo e Giulietta) | — |
| `amcirese.it`, `robertorossellini.it` | `amcirese`, `rossellini` | — | — |

Altre macchine citate dai documenti:

- **nc** (`nc.istitutometacultura.org`, 159.195.111.80, Netcup): l'originale
  da cui questo sito è stato clonato il 29/8. Da allora le due copie
  **divergono**: nc è più vecchio e nessuna sincronizzazione le tiene allineate.
- **Contabo** (75.119.137.28): il vecchio server. Ci girano ancora
  `test.istitutometacultura.org` e soprattutto
  **`scuoladinarrazione.istitutometacultura.org`**, il vecchio WordPress
  della Scuola, che risulta ancora in uso.

---

## 3. Il sito dell'Istituto (`istitutometacultura.org`)

### 3.1 Com'è fatto

- **Symfony 8.1.5 su PHP 8.5**, partito dal template commerciale «Riteflow»
  (Shreethemes) e poi trasformato a mano.
- Grafica con **Tailwind CSS v4**, compilato da **Webpack Encore**
  (`npm run build` → `public/build/`).
- **Le pagine di testo sono file**, non righe di un database:
  `templates/pages/<sezione>/<pagina>.html.twig` (33 file). Ogni pagina va
  registrata nell'elenco `PageController::PAGES` (in PHP) e un'unica rotta
  generica `/{slug}` le serve tutte.
- **News**: un file JSON per notizia in `data/news/` (oggi ce n'è una), con le
  copertine in `public/uploads/news/`. Si gestiscono dal pannello
  `/gestione-news`, protetto da **una sola password** che sta in `.env.local`
  (`NEWS_ADMIN_PASSWORD`). Non ci sono utenti.
- **Mappa del sito**: il pulsante in basso a sinistra apre
  `public/sitemap/sitemap.json`. Si modifica dall'editor `/mappa/`, protetto
  da una password di nginx. I suoi 71 link puntano ancora agli indirizzi del
  vecchio WordPress e rispondono 404: è un lavoro da fare.
- **Chi modifica i testi**: il committente, dal suo Mac, con **HyperEdit**
  (un'app SwiftUI scritta apposta), che salva i file via SFTP direttamente
  sul server. Twig ricarica da solo i template modificati
  (`twig.auto_reload: true`), quindi non serve altro.
- Restano ancora pagine demo del template, in inglese (`/about`, `/pricing`,
  `/blog`, `/index-2`…). Il modulo contatti **non funziona**: il destinatario
  è ancora un segnaposto.

### 3.2 Il database

**Non ce n'è uno.** Doctrine (lo strato di Symfony per i database) è installato
ma inutilizzato: niente entità, niente migrazioni, e il `DATABASE_URL` è
quello d'esempio (PostgreSQL), che non punta a nulla. Secondo il `CLAUDE.md`
è stata una scelta: le poche notizie stanno meglio in file che si copiano e si
leggono a occhio.

### 3.3 Come viene servito

```
Browser ──HTTPS──▶ nginx :443 ──▶ nginx :8080 (solo interno) ──▶ PHP-FPM :19001 (utente ame)
                    TLS, redirect,       cartella public/,
                    password /mappa/     rotte Symfony
```

- **Attenzione a CloudPanel:** la configurazione nginx (il «vhost») vive in
  **due posti**, il file `/etc/nginx/sites-enabled/istitutometacultura.org.conf`
  e la colonna `site.vhost_template` del database di CloudPanel
  (`/home/clp/htdocs/app/data/db.sq3`). CloudPanel rigenera il file dal
  database a ogni modifica e cancella i cambiamenti fatti solo nel file. Va
  modificato sempre in entrambi.
- Certificato Let's Encrypt emesso con `clpctl`. **Mai usare certbot** su
  questa macchina. Il rinnovo è automatico, ogni notte alle 05:15.
- HTTP/3 è **spento**, per scelta definitiva, dal 30/9: i filtri anti-DDoS del
  provider bloccano l'UDP.
- Il `.htaccess` in `public/` non fa nulla: qui non c'è Apache.

---

## 4. La Scuola di Narrazione (`scuola.istitutometacultura.org`)

### 4.1 Dove sta e come viene servita

- Codice: `/home/scuola/htdocs/scuola.istitutometacultura.org`, utente di
  sistema `scuola`. Lo stesso schema del sito principale:
  nginx :443 → :8080 → PHP-FPM sulla porta **20001**, utente `scuola`.
- Vhost: `/etc/nginx/sites-enabled/scuola.istitutometacultura.org.conf`,
  anche lui **in due posti** (file + riga del database di CloudPanel).
  Contiene un'eccezione voluta: `/build/app.css` resta sempre pubblico,
  perché l'anteprima dell'editor sul Mac ne ha bisogno.
- Tecnologia: **Symfony 8.1**, ma con un'impostazione diversa dal sito
  principale: **AssetMapper** al posto di Webpack, Tailwind compilato dal
  bundle `symfonycasts/tailwind-bundle` e **Doctrine con MariaDB**.
- Un servizio di sistema, **`scuola-watch`** (attivo), ricompila il CSS a ogni
  salvataggio. Log: `/home/scuola/logs/scuola-watch.log`.
- Verificato il 14/11: `/` rimanda a `/accedi`, `/accedi` e `/introduzione`
  rispondono 200, `/bacheca` senza login rimanda a `/accedi`.

### 4.2 Il database

- MariaDB, database **`scuola-narrazione`**, utente **`scuola-app`**, solo
  da 127.0.0.1. Credenziali in `.env.local`.
- Contiene **una sola tabella applicativa**, `utente`: email, nome, password
  (solo l'impronta, mai in chiaro), Ambiente, ruoli aggiuntivi
  (es. amministratore), attivo sì/no, data di creazione, ultimo accesso.
- **I contenuti non sono nel database.** I Sistemi di Studio sono descritti in
  file JSON (`config/sistemi/*.json`), i testi stanno in file HTML
  (`templates/contenuti/…`) e i media in `public/media/`. È la condizione
  perché l'app SwiftUI possa gestirli (contratto in `editor.json`).
- La cartella `migrations/` è **vuota**: la tabella è stata creata senza file
  di migrazione, quindi non c'è uno storico delle modifiche allo schema.
- Backup del database: `/home/scuola/backups/databases/scuola-narrazione/`,
  una cartella per data, dal 6/9 ad almeno il 6/11 (sembrano i backup
  automatici di CloudPanel).
- Non ho potuto contare gli utenti registrati: l'accesso a MariaDB da
  amministratore mi è stato negato, e non ho voluto usare le credenziali
  dell'applicazione.

### 4.3 Utenti e accesso

- **Non esiste registrazione autonoma** né «password dimenticata». Gli
  account si creano **solo da riga di comando** sul server:

  ```bash
  sudo -u scuola php bin/console scuola:accesso nome@esempio.it "Nome Cognome" autoriale
  ```

  Senza `--password` la password viene generata e mostrata **una sola volta**.
  Con `--admin` si aggiunge il ruolo di amministratore. Lo stesso comando
  rilanciato su un'email esistente aggiorna l'account. Non c'è un'interfaccia
  web di amministrazione.
- Login su **`/accedi`** con email e password (protezione CSRF attiva),
  «ricordami» per 30 giorni, uscita su **`/esci`**.
- Regole d'accesso (`config/packages/security.yaml`):
  - libere: `/`, `/accedi`, `/introduzione` e gli asset (`/assets`,
    `/build`, `/img`);
  - **tutto il resto richiede almeno l'Ambiente Educativo.**

### 4.4 I quattro Ambienti (più uno)

| Ambiente | Accesso | Ruolo tecnico | Vede |
|---|---|---|---|
| Introduttivo | libero, senza login | nessuno | solo una vetrina di contenuti dimostrativi |
| Educativo | login | `ROLE_EDUCATIVO` | il proprio livello |
| Interpretativo | login | `ROLE_INTERPRETATIVO` | il suo + Educativo |
| Autoriale | login | `ROLE_AUTORIALE` | il suo + i precedenti |
| Iperautoriale | login | `ROLE_IPERAUTORIALE` | tutto |
| (amministratore) | login | `ROLE_ADMIN` | tutto |

Come funziona, in parole semplici:

- **Ogni utente ha un solo Ambiente**, il più alto a cui ha diritto. Il fatto
  che «chi sta più in alto vede anche quello che sta sotto» è scritto **in un
  solo punto**, la `role_hierarchy` di `security.yaml`. Nomi ed etichette
  stanno in `src/Scuola/Ambiente.php`.
- **L'Ambiente non compare mai nell'indirizzo** della pagina. Il sito è
  unico: Bacheca, Cicli di Lezioni, Sistemi di Studio e Sentieri Esplorativi
  sono gli stessi per tutti, e cambia solo quanto se ne vede. Il contenuto non
  autorizzato **non viene proprio inviato** al browser, non è semplicemente
  nascosto.
- Ogni Sistema di Studio dichiara il suo livello nel campo `tier` del proprio
  JSON:
  - **«Le Storie di Babar»**: `educativo`, interfaccia a «pannelli»,
    28 scene;
  - **«Romeo e Giulietta»**: `autoriale`, interfaccia a «scrivania» con
    riquadri sganciabili, 26 scene e 34 principi. Il materiale viene da
    `old.istitutometacultura.org`.

**Cosa non è ancora fatto** rispetto alle richieste di `~/istruzioni.txt`:

- l'accesso per ora è **tutto o niente per Sistema**. Manca il meccanismo che
  dia ai livelli inferiori «una parte via via a scendere» di un Sistema;
- l'Ambiente Introduttivo è un guscio: il riquadro «In mostra» dice che le
  demo «compariranno qui». Non c'è ancora modo di marcare un contenuto come
  demo;
- Cicli di Lezioni e Sentieri Esplorativi sono pagine segnaposto.

### 4.5 I media della Scuola: collegamenti fisici, non copie

`public/media/babar` e `public/media/romeo-e-giulietta` della Scuola **non
occupano spazio proprio**: sono *hard link*, cioè lo stesso file su disco
raggiungibile da due percorsi diversi. Puntano a
`~/htdocs/istitutometacultura.org/public/progetto_babar` e a `/home/old/…`.
Misurato: su 30.725 file, solo 206 sono copie vere (file modificati apposta).
Conseguenza pratica: **cancellare `progetto_babar` non libererebbe quei
29.562 file**, e non romperebbe la Scuola, che conserva i suoi collegamenti.

---

## 5. Le grandi cartelle dentro `public/` del sito dell'Istituto

Tutto ciò che sta in `public/` è **pubblico su Internet**. Nessuna di queste
cartelle è registrata in git.

### 5.1 `public/scuola` — 6,6 GB, 37.514 file

- È una **copia completa della Scuola** (codice, `vendor`, `.git`, `.env.local`,
  media), creata il **1° novembre 2026** tra le 14:10 e le 14:51.
- Confrontata file per file con la Scuola vera: **identica**, a parte la
  cartella `.well-known`. Ha anche la stessa storia git, ferma al commit
  `7cba57f` del 6/9.
- **Nessun sito la usa**: `scuola.istitutometacultura.org` è servito da
  `/home/scuola/…`. Nel log, le poche richieste a `/scuola/…` sono vecchi
  link (`scuola_modalita.html`, una brochure PDF) che rispondono 404.
- A differenza dell'originale, qui i media **sono copie vere** (tutti i 30.723
  file sono indipendenti), quindi occupano **6,5 GB in più** sul disco.
- Chi l'abbia creata e perché non risulta da nessuna parte: non c'è traccia
  nella cronologia dei comandi. Sembra un backup o un trasferimento finito
  nel posto sbagliato. Nota a margine: oggi, 14/11, tra le 16:42 e le 16:50
  qualcuno ha creato `/home/scuola/archive.zip` (6,5 GB, 39.590 file), un
  archivio dell'intera home di `scuola`, che invece **non** è pubblico.
- **Va tolta dalla cartella pubblica subito** (§1.1).

### 5.2 `public/progetto_babar` — 26 GB, 74.644 file

- È il **vecchio sito statico del progetto Babar**, copiato il 30/8 dal server
  Contabo. È il materiale grezzo da cui nasce il Sistema «Le Storie di Babar»
  della Scuola.
- Contiene soprattutto immagini di pagine di flipbook (56.000 PNG), script,
  audio (781 MP3), ePub e archivi ZIP. **20 GB su 26 stanno in
  `sentiero_esplorativo/`**; seguono `correlati_lezioni` (1,8 GB),
  `spettacolo_multimediale` (1,3 GB) e `microstorie` (1,1 GB).
- Secondo la documentazione della Scuola contiene 346 MB di motori JavaScript
  duplicati (63 copie dello stesso). Inoltre, **il grafo del «labirinto» esiste
  solo dentro gli ePub** (`domande/<NN>/index.xhtml`) e va estratto prima di
  toccare quei file.
- **È ancora in uso**: il vecchio WordPress
  `scuoladinarrazione.istitutometacultura.org` (su Contabo) carica i media da
  qui. Nel log ci sono 93 richieste arrivate da lì, e sono una sottostima,
  perché nginx non registra immagini e video.
- `GET /progetto_babar/` risponde 403 di proposito: non c'è un indice, ci si
  arriva solo da link diretti.
- Il `CLAUDE.md` dice «50 GB». Misurati oggi sono **26 GB**.

### 5.3 `public/club-narrazione` — 2,6 GB, 979 file

- Altro **piccolo sito statico legacy** copiato da Contabo il 30/8, legato a
  un «Club di narrazione».
- Quasi tutto il peso è **un solo video**, `Analisi Scena 11 Notorious.mp4`
  (2,3 GB). Poi una clip di Frankenstein (251 MB), un flipbook «julesverne1»
  (100 MB), la sceneggiatura e l'intreccio della scena 11 di *Notorious*,
  due cartelle di gruppo (adulti, con un PDF, e infanzia, vuota).
- Nessuna pagina del sito attuale lo collega. Nel log ci sono solo 2 richieste
  registrate.

### 5.4 Altre cose in `public/`

`progetto_peter_pan` (284 KB) e `risorse_fiabe` (2,2 MB), anch'essi legacy;
`img/` (112 MB di AVIF convertiti dai vecchi siti); due PDF caricati il 2/10
(`francesco.pdf`, `maicmusicacademy.pdf`); `files/` con una presentazione;
`10GB.bin` (vedi §1.3).

---

## 6. Che cos'è `~/scuola-narrazione`

È **lo scheletro iniziale della Scuola, abbandonato**:

- creato il 5 settembre alle 16:44 con `symfony new`, ma in modalità *webapp
  leggera* (AssetMapper). Lo stesso minuto risulta nei primi file della
  Scuola vera, per esempio `AGENTS.md`, che è identico;
- **non contiene codice**: niente controller, niente Doctrine, niente login,
  nessun Sistema. Il suo `CLAUDE.md` importa soltanto `AGENTS.md`, un testo
  generico di convenzioni Symfony;
- **non è sotto git**, è in modalità `dev` e **nessun vhost lo serve**;
- l'unica aggiunta successiva sono due font (`Calligraffitti`,
  `TheOnlyException`) copiati in `public/fonts/` alle 23:26 dello stesso giorno.

Tutto lascia pensare che lo sviluppatore sia ripartito poco dopo dentro
`/home/scuola`, dove CloudPanel impone che stia ogni sito (un sito, un utente),
e abbia lasciato qui la bozza. Occupa 30 MB. **Si può archiviare o cancellare**,
dopo aver controllato che i due font esistano anche nella Scuola vera.

---

## 7. Git e deploy

### 7.1 Il controllo di versione

| | Sito dell'Istituto | Scuola |
|---|---|---|
| Repository | `~/htdocs/istitutometacultura.org/.git` | `/home/scuola/htdocs/…/.git` |
| Copia remota (GitHub, ecc.) | **nessuna** | **nessuna** |
| Commit | 12, ramo `main` | 17, tutti firmati «Claude» |
| Ultimo commit | **22 agosto 2026** | **6 settembre 2026** |
| Lavoro mai registrato | 266 file modificati, 2 cancellati, 41 elementi nuovi (modulo News, pagine dell'Accademia, `data/`…) | file modificati e nuovi, tra cui **tutto Romeo e Giulietta** |

In pratica **git c'è, ma non protegge niente**: quasi tutto il lavoro degli
ultimi tre mesi non è mai stato salvato in un commit, e nessuna copia sta
fuori dal server. Se il disco si rompesse, restano i backup di CloudPanel, se
configurati, e nc, che però è una versione vecchia del solo sito principale.

Un'avvertenza per chi farà il primo commit: `public/progetto_babar`,
`public/scuola`, `public/club-narrazione`, `public/img` e `10GB.bin` **non
sono esclusi** dal `.gitignore`. Un `git add -A` proverebbe a mettere in git
più di 35 GB. Vanno aggiunti al `.gitignore` prima.

### 7.2 Come si fa il «deploy»

**Non c'è un deploy**: niente pipeline, niente server di prova, niente
copia locale da cui pubblicare. **Il server di produzione è anche l'ambiente
di sviluppo.** Lo sviluppatore lavorava via SSH direttamente sui file in
produzione (con sessioni di Claude Code, come mostrano i `CLAUDE.md`), e il
committente modifica i testi dal Mac via SFTP.

Le procedure, ricostruite dai documenti:

**Sito dell'Istituto** (da `~/htdocs/istitutometacultura.org`, come `ame`):

```bash
# dopo modifiche a codice PHP o configurazione
composer install --no-dev --optimize-autoloader
php bin/console cache:clear

# dopo modifiche a CSS/JS in assets/
npm run build          # versione di produzione, minificata, con hash nel nome
# (il watcher imc-watch esiste ma è spento di proposito: compila in modalità
#  dev e sovrascriverebbe la versione di produzione)

# le pagine in templates/pages/ e le news si aggiornano da sole
```

**Scuola** (da `/home/scuola/htdocs/scuola.istitutometacultura.org`):

```bash
sudo -u scuola php bin/console tailwind:build   # il CSS (di solito ci pensa scuola-watch)
sudo -u scuola php bin/console cache:clear
```

**Configurazione nginx:** modificare **sia** il file in `sites-enabled` **sia**
la colonna `vhost_template` nel database di CloudPanel, poi
`nginx -t && systemctl reload nginx`.

---

## 8. Dove la documentazione non corrisponde alla realtà

| Il documento dice | La realtà (14/11/2026) |
|---|---|
| `CLAUDE.md`: il `NOPASSWD` di `ame` è stato cancellato e non va rimesso | `/etc/sudoers.d/ame` con `NOPASSWD: ALL` esiste (§1.2). **Rimosso il 18/11**: ora il documento è di nuovo vero |
| `CLAUDE.md`: «HTTP/3 è acceso» | spento in modo definitivo dal 30/9 (`http3 off` nei vhost) |
| `CLAUDE.md`: `progetto_babar` pesa 50 GB | 26 GB |
| `CLAUDE.md`: «MariaDB gira ma non ha alcun database» | vale per il sito principale; la Scuola ha il suo database dal 5/9 |
| `CLAUDE.md` della Scuola: le tre sezioni oltre la bacheca sono segnaposto | i Sistemi ora hanno un elenco e due Sistemi; Cicli e Sentieri restano segnaposto |
| `istruzioni.txt`: «l'unico escluso è l'Ambiente **Interpretativo** che servirà come demo» | quasi certamente un refuso per **Introduttivo**: il codice esclude l'Introduttivo dalla catena, ed è l'unica lettura coerente col resto del testo |
| Si parla di «quattro Ambienti» | sono cinque: quattro riservati più l'Introduttivo libero |

Il 18/11 le righe di questa tabella che riguardano il `CLAUDE.md` del sito
sono state corrette nel file stesso, insieme ad altre affermazioni superate
(elenco nel §11.3). Il `CLAUDE.md` della Scuola non è stato toccato.

---

## 9. Cosa non ho potuto verificare

- **Il contenuto del database della Scuola** (quanti utenti, con quale
  Ambiente): l'accesso amministrativo a MariaDB mi è stato bloccato.
  Per contarli basta, sul server:
  `sudo mysql -e "SELECT ambiente, COUNT(*) FROM \`scuola-narrazione\`.utente GROUP BY ambiente"`.
- **Se la copia in `public/scuola` esegua davvero PHP**: non l'ho provato
  apposta. *(Dal 15/11 la domanda non si pone più: la copia è fuori dalla
  cartella pubblica.)*
- **Se la porta 3306 sia raggiungibile dall'esterno**: serve una prova da
  un'altra macchina. *(Dal 15/11 MariaDB ascolta solo su `127.0.0.1`, quindi
  dall'esterno non è raggiungibile in nessun caso.)*
- **Chi abbia creato `public/scuola` (1/11) e `archive.zip` (14/11)**.
- Lo stato del server nc e del vecchio server Contabo.

---

## 10. Cosa fare, in ordine

*(Stato al 18/11: i punti 1 e 2 sono fatti, il 3 in parte. L'elenco
aggiornato di cosa resta è nel §11.4.)*

1. ~~**Oggi:** togliere `public/scuola` dalla cartella pubblica, poi cambiare
   la password del database e l'`APP_SECRET` della Scuola (§1.1).~~ Fatto il 15/11.
2. ~~**Oggi:** cancellare `/etc/sudoers.d/ame` (§1.2).~~ Fatto il 18/11.
3. Cancellare `public/10GB.bin`. ~~Limitare MariaDB a `127.0.0.1`.~~ (fatto il
   15/11) Chiarire a chi serve l'account FTP `luca`.
4. **Mettere al sicuro il codice:** aggiornare i `.gitignore`, fare un commit
   di tutto il lavoro in sospeso nei due repository e collegarli a un
   repository remoto privato.
5. Decidere che cosa fare di `progetto_babar` e `club-narrazione`. Finché il
   vecchio WordPress della Scuola su Contabo resta acceso, `progetto_babar`
   serve. I suoi media usati dalla Scuola sono comunque al sicuro grazie agli
   hard link.
6. Archiviare o cancellare `~/scuola-narrazione`.
7. ~~Aggiornare i `CLAUDE.md` con le correzioni del §8.~~ Fatto il 18/11 per
   quello del sito; quello della Scuola resta da rivedere.
8. Più avanti: una copia di prova del sito (anche solo un secondo sottodominio)
   per smettere di sviluppare direttamente in produzione.

---

## 11. Registro degli interventi (15 e 18 novembre 2026)

Ogni intervento è stato fatto su richiesta esplicita del committente, uno alla
volta, con il backup dei file prima di modificarli e una verifica dopo. Gli
orari sono quelli italiani.

Da **18/11 alle 17:33**, `sudo` chiede la password anche all'utente `ame`.
Tutti i comandi di ripristino qui sotto che cominciano con `sudo` vanno quindi
lanciati da chi conosce quella password, oppure da un terminale di root
(senza la parola `sudo`).

### 11.1 Riepilogo

| # | Quando | Cosa | Stato |
|---|---|---|---|
| 1 | 15/11 | Copia esposta `public/scuola` spostata fuori dalla cartella pubblica | fatto, verificato |
| 2 | 15/11 13:33 | MariaDB limitata a `127.0.0.1` | fatto, verificato |
| 3 | 15/11 | Controllo della storia git della Scuola in cerca di segreti | solo lettura |
| 4 | 15/11 13:47 | Nuova password di `scuola-app` e nuovo `APP_SECRET` della Scuola | fatto, verificato |
| 5 | 15/11 | Elenco di chiavi SSH, utenti con sudo e account FTP | solo lettura |
| 6 | 15/11 | Controllo del profiler di Symfony su entrambi i siti | solo lettura |
| 7 | 15/11 14:25 | Blocco preventivo di `/_profiler` e `/_wdt` sulla Scuola | fatto, verificato |
| 8 | 18/11 17:33 | Rimosso `/etc/sudoers.d/ame` (`NOPASSWD: ALL`) | fatto, verificato |
| 9 | 18/11 | Aggiornati questo file e il `CLAUDE.md` del sito | fatto |
| 10 | 18/11 18:23-19:11 | Ispezione del repository della Scuola prima del commit, e copia del codice per studiarlo | solo lettura |
| 11 | 18/11 19:17 | Spiegazione dei contenuti della Scuola (`CONTENUTI.md`) | scritta, **non ancora copiata** nella Scuola |
| 12 | 18/11 | Commit git «prima» della Scuola | script pronto, **esito non verificato** |
| 13 | 18/11 19:20-19:45 | Piano per il campo `tier` e per i media riservati; misure; moduli di nginx | solo lettura, **in attesa di decisione** |
| 14 | 18/11 | Aggiornamento di questo registro (punti 10-14) | fatto |

Dalle 18:00 del 18/11 **nessuna modifica è stata applicata** né alla Scuola
né a nginx. Gli interventi 10-13 sono letture, misure, documenti preparati e
script pronti da lanciare.

### 11.2 Il dettaglio, intervento per intervento

#### 1. La copia esposta della Scuola (15/11)

- **Cosa è cambiato:** il committente ha spostato a mano `public/scuola` in
  `~/da-verificare/scuola-copia-esposta`, fuori dalla cartella pubblica.
- **Verifica:** `https://istitutometacultura.org/scuola/.env.local` e
  `/scuola/.git/HEAD` rispondono **404**.
- **Backup:** la cartella stessa, intatta in `~/da-verificare/`.
- **Come annullare:** **da non fare.** Rimetterla in `public/` esporrebbe di
  nuovo il codice. Le password che conteneva, però, non valgono più (punto 4).
- **Da decidere:** cancellarla, dopo aver controllato che non contenga niente
  che manchi nella Scuola vera (il 14/11 era identica). Libera 6,6 GB.

#### 2. MariaDB solo in locale (15/11, 13:33)

- **Cosa è cambiato:** nuovo file `/etc/mysql/mariadb.conf.d/zz-solo-locale.cnf`
  con `bind-address = 127.0.0.1`, poi riavvio di MariaDB. I file esistenti,
  compreso `100-cloudpanel.cnf`, non sono stati toccati.
- **Perché si poteva:** nessun servizio esterno usa il database; la Scuola si
  collega a `127.0.0.1`.
- **Verifica:** MariaDB ascolta solo su `127.0.0.1:3306` (ricontrollato il
  18/11 con `ss -ltn`); la Scuola funziona.
- **Backup:** non serve, il file è nuovo.
- **Come annullare:**
  ```bash
  sudo rm /etc/mysql/mariadb.conf.d/zz-solo-locale.cnf
  sudo systemctl restart mariadb
  ```
- **Nota:** dopo il riavvio compare nel log l'errore
  `debian-start: Access denied for root`. Era già presente il 4/9 e il 10/11,
  quindi non dipende da questa modifica.

#### 3. Segreti nella storia git della Scuola (15/11, solo lettura)

- I 17 commit della Scuola, senza copia remota, sono stati letti tutti.
- **La password del database e l'`APP_SECRET` di `.env.local` non sono mai
  entrati in git.**
- **Però** la Scuola gira in modalità sviluppo (`APP_ENV=dev`), e in quella
  modalità Symfony usava l'`APP_SECRET` di `.env.dev`, che **è** in git ed era
  scaricabile con la cartella `.git` esposta. Anche quello quindi era
  compromesso, ed è stato sostituito al punto 4.
- Nessun'altra password o chiave nella storia.

#### 4. Nuove credenziali della Scuola (15/11, 13:47)

Il committente ha scelto di **lasciare la Scuola in modalità sviluppo**
(«modalità B»).

- **Cosa è cambiato:**
  - la password dell'utente MariaDB `scuola-app`, con
    `SET PASSWORD = PASSWORD(…)`. `ALTER USER` non è permesso a
    quell'utente, perché richiede il privilegio CREATE USER;
  - `/home/scuola/htdocs/scuola.istitutometacultura.org/.env.local`: nuova
    password dentro `DATABASE_URL` e nuovo `APP_SECRET`;
  - **nuovo file** `.env.dev.local` nella stessa cartella, con lo stesso nuovo
    `APP_SECRET`. In modalità dev Symfony legge `.env.dev` **dopo**
    `.env.local`, quindi senza questo file vincerebbe ancora il segreto vecchio
    salvato in git. Il `.gitignore` lo esclude già;
  - la cache svuotata.
- I nuovi valori sono stati generati da uno script e scritti direttamente nei
  file: non sono mai comparsi a schermo. Chi ne ha bisogno li trova in
  `.env.local`.
- **Verifiche:**
  - l'app usa il nuovo `APP_SECRET` (impronta `ceda84258f`);
  - la nuova password funziona e quella vecchia è **rifiutata** da MariaDB;
  - su `/accedi` un login con un indirizzo inesistente risponde «Invalid
    credentials.», quindi l'app interroga il database senza errori;
  - senza l'intestazione `Origin` la risposta è «Invalid CSRF token.»;
  - `/accedi`, `/introduzione` e `/build/app.css` rispondono 200, mentre `/`
    e `/bacheca` senza login rimandano a `/accedi`;
  - nessun errore nei log.
- **Effetti per gli utenti:** i cookie «ricordami per 30 giorni» non valgono
  più: al prossimo ingresso serve di nuovo la password. Le password degli
  utenti non sono cambiate.
- **Backup** in `/home/scuola/backups/rotazione-segreti-20261115/` (cartella
  `700`, utente `scuola`): `env.local.prima`, `env.dev.prima`, `env.prima`.
  **Contengono i segreti vecchi.**
- **Come annullare:** **da non fare.** I valori vecchi sono compromessi. Se un
  giorno la Scuola non riuscisse più a collegarsi al database, la password
  giusta è quella in `.env.local`. Si reimposta da root in MariaDB con
  `SET PASSWORD FOR 'scuola-app'@'%' = PASSWORD('<valore di .env.local>');`.
- **Rimasto indietro:** CloudPanel conserva nel suo database una copia cifrata
  della password **vecchia** di `scuola-app`, e `clpctl` non ha un comando per
  aggiornarla. Al sito non serve. Se si vuole aprire il database dal pannello,
  bisogna prima reimpostare lì la password di `scuola-app` con quella di
  `.env.local`.

#### 5. Accessi al server (15/11, solo lettura)

- **Chiavi SSH di `ame`** (5, identiche a quelle registrate in CloudPanel):
  `info@istitutometacultura.org`, `hyperedit@iMac Pro di Istituto`,
  `MacBookAmedeo`, `hyperedit@Mac Studio di Istituto` (tutte ED25519) e
  **`rsa-key-20260923`** (RSA 2048), **ancora da identificare**.
- **Chiavi SSH di `scuola`:** nessuna.
- **Utenti con sudo:** `root`, `ame` (unico membro del gruppo `sudo`), `clp`
  (CloudPanel), più il comando `clpctlWrapper` concesso a tutti da CloudPanel.
- **Account FTP:** solo **`luca`**, creato il **24/10/2026 alle 20:35**
  dall'amministratore CloudPanel `metacultura`, dall'indirizzo
  31.191.124.145, e modificato alle 20:50. Ha come cartella la `public/` del
  sito dell'Istituto, nel gruppo `ame`, senza shell. Il 25/10 ci sono 6
  accessi SSH con la sua password, tutti chiusi entro un secondo. Nei log del
  server FTP (ProFTPD) dell'ultima settimana non compare. Ha
  `allowtcpforwarding yes`, cioè può usare il server come ponte verso altre
  porte.
- **SSH accetta le password, anche per root** (`PermitRootLogin yes`). Dal
  1/10 ci sono circa **160.000 tentativi falliti su root**, nessuno riuscito:
  root è entrato solo il 29/8. Imunify360 è senza licenza e fail2ban è spento,
  quindi **nessuno blocca questi tentativi**.

#### 6. Il profiler di Symfony (15/11, solo lettura)

- `/_profiler`, `/_profiler/latest`, `/_profiler/phpinfo` e `/_wdt`
  rispondevano 404 da Symfony su entrambi i siti: **il profiler non è
  installato** in nessuna delle due app.
- Il sito dell'Istituto gira davvero in produzione (`APP_ENV=prod`,
  `APP_DEBUG=0`, installato senza gli strumenti di sviluppo).
- La Scuola gira in sviluppo: ogni errore mostra ai visitatori la pagina di
  debug di Symfony, con i percorsi dei file sul server. È una scelta del
  committente (punto 4).

#### 7. Blocco preventivo del profiler sulla Scuola (15/11, 14:25)

- **Perché:** la Scuola è in modalità sviluppo. Se un giorno qualcuno
  installasse il profiler, comparirebbe subito su Internet senza password,
  mostrando tra l'altro i segreti appena cambiati.
- **Cosa è cambiato:** nel vhost della Scuola, subito prima di `location / {`,
  è stato aggiunto un blocco (9 righe con il commento):
  ```nginx
  location ~ ^/(_profiler|_wdt)(/|$) {
    return 404;
  }
  ```
  È stato messo **in entrambi i posti**, come vuole CloudPanel:
  - `/etc/nginx/sites-enabled/scuola.istitutometacultura.org.conf`;
  - la colonna `vhost_template` del sito 5 in
    `/home/clp/htdocs/app/data/db.sq3`.
  Gli altri siti non sono stati toccati.
- **Verifiche:**
  - tutti i percorsi `/_profiler…` e `/_wdt…` rispondono con il 404 di nginx,
    anche quelli che finiscono in `.js` o `.css`;
  - `/_profilerx` e `/_wdtx` arrivano all'app, come deve essere;
  - la Scuola, il sito dell'Istituto e `old.` funzionano;
  - i rinnovi del certificato (`/.well-known/`) non sono bloccati.
- **Backup** in `/home/ame/backups/profiler-scuola-20261115/` (solo root):
  - `vhost.conf.prima`: il vhost di prima;
  - `vhost_template.prima`: il template di prima;
  - `db.sq3.prima`: una copia completa del database di CloudPanel, con
    l'integrità verificata;
  - i file `*.dopo`.
- **Come annullare:**
  ```bash
  B=/home/ame/backups/profiler-scuola-20261115
  sudo cp $B/vhost.conf.prima /etc/nginx/sites-enabled/scuola.istitutometacultura.org.conf
  sudo sqlite3 /home/clp/htdocs/app/data/db.sq3 \
    "update site set vhost_template = cast(readfile('$B/vhost_template.prima') as text) where id=5;"
  sudo nginx -t && sudo systemctl reload nginx
  ```

#### 8. `sudo` senza password per `ame` (18/11, 17:33)

- **Prima:** il committente ha cambiato la password di `ame` e ha tenuto
  aperto un terminale di root come rete di sicurezza.
- **Cosa è cambiato:** è stato cancellato `/etc/sudoers.d/ame`, che conteneva
  `ame ALL=(ALL:ALL) NOPASSWD: ALL` (creato il 29/8 alle 16:18). `ame` resta
  nel gruppo `sudo` e può ancora amministrare il server, **ma con la
  password**.
- **Verifiche:**
  - `visudo -c` dà esito positivo su tutti i file rimasti (`/etc/sudoers`,
    `README`, `cloudpanel`);
  - `sudo -n true` risponde «a password is required»;
  - `sudo -l` mostra `(ALL : ALL) ALL` (con password) e la regola di
    CloudPanel `NOPASSWD: /usr/bin/clpctlWrapper`.
  - **Resta al committente** la prova da un terminale di `ame`:
    `sudo -k; sudo whoami` deve chiedere la nuova password e rispondere `root`.
- **Backup:** `/root/backup-sudoers-20261115/ame`, identico all'originale
  (md5 `b6aa0f01c0a7723b5f39edaefd344b8c`).
- **Come annullare** (da root, **sconsigliato**):
  ```bash
  cp -p /root/backup-sudoers-20261115/ame /etc/sudoers.d/ame && visudo -c
  ```
- **Conseguenza pratica:** Claude Code non può più eseguire da solo comandi
  da amministratore. Li prepara e li lancia il committente.

#### 9. Documentazione (18/11)

- **Cosa è cambiato:** questo file e il `CLAUDE.md` del sito. Le correzioni
  del `CLAUDE.md` sono elencate nel §11.3.
- **Backup** in `/home/ame/backups/documentazione-20261118/`:
  `ANALISI-2026-11.md.prima` e `CLAUDE.md.prima`.
- **Come annullare:**
  ```bash
  B=/home/ame/backups/documentazione-20261118
  cp -p $B/CLAUDE.md.prima ~/htdocs/istitutometacultura.org/CLAUDE.md
  cp -p $B/ANALISI-2026-11.md.prima ~/htdocs/istitutometacultura.org/docs/ANALISI-2026-11.md
  ```

#### 10. Ispezione del repository della Scuola (18/11, sola lettura)

- **Perché:** il committente ha chiesto un commit dello stato attuale prima di
  lavorare sui contenuti, controllando che i file con i segreti restino
  esclusi.
- **Come:** dopo il punto 8, `ame` non può più entrare in `/home/scuola`
  (cartella `770`) e non può usare `sudo` senza password. Gli script vengono
  quindi preparati da Claude in una cartella temporanea e **lanciati dal
  committente** dal terminale di root.
- **Script `scuola-ispeziona.sh`** (sola lettura, lanciato alle 19:11).
  Risultato:
  - nel commit entrerebbero **838 file, 4,3 MB**: 772 testi di «Romeo e
    Giulietta» in `templates/contenuti/`, 30 file in `config/sistemi/`, i
    template, `docs/`, `tools/` e il `CLAUDE.md`;
  - `.env.local` e `.env.dev.local` sono **ignorati** da git. Lo sono anche
    `public/media` (6,5 GB), `public/fonts` (font con licenza), `vendor` e
    `var`;
  - **nessun file da aggiungere contiene** le password del database o gli
    `APP_SECRET`, né quelli attuali né quelli vecchi. La ricerca usa i valori
    veri presi dai file `.env`, senza mostrarli, e ha un controllo che la
    ricerca funzioni;
  - nessun nome di file sospetto (chiavi, dump SQL, archivi);
  - `.env` e `.env.dev` sono in git dal 5/9. `.env.dev` contiene il vecchio
    `APP_SECRET`, già sostituito il 15/11 (punto 4) e non più usato.
- **Errore trovato e corretto:** la verifica sui file *già* in git aveva
  dato «nessun risultato» per un difetto dello script (`xargs` non può
  lanciare `command grep`), non perché fosse davvero pulita. Nello script del
  commit (punto 12) è stata rifatta con `git grep`, con un controllo che deve
  trovare il segreto noto di `.env.dev`.
- **Copia del codice:** per scrivere la spiegazione del punto 11 è stato
  copiato il codice della Scuola, **senza** `.env*`, `.git`, `vendor`, `var`,
  media e immagini, in
  `/tmp/claude-1002/-home-ame/69697864-cc67-4a77-a049-3c851e96fd6d/scratchpad/`
  (`scuola-codice.tar` e la cartella `scuola/`). La cartella è leggibile solo
  da `ame`. Va cancellata a lavoro finito (§11.4).

#### 11. Spiegazione dei contenuti della Scuola (18/11, 19:17)

- **Cosa:** un documento, `CONTENUTI.md`, che spiega:
  - dove stanno i contenuti e in che formato;
  - come si aggiunge un Sistema di Studio, una scena, una lezione o una
    risorsa;
  - perché Cicli di Lezioni e Sentieri Esplorativi oggi non si possono
    aggiungere: manca il modello;
  - come si assegna un Ambiente;
  - quali parti sono segnaposto.
- **Dove sta oggi:** solo nella cartella temporanea
  (`…/scratchpad/CONTENUTI.md`). **Non è ancora stato copiato** in
  `/home/scuola/htdocs/scuola.istitutometacultura.org/docs/`. Il comando di
  copia, che non sovrascrive un file già esistente, è stato dato al
  committente insieme a quello del commit.
- **Cose nuove emerse scrivendolo**, verificate sul codice e in parte in rete:
  - **un `tier` scritto male apre il Sistema** a tutti gli utenti
    registrati. Se il valore manca o è sbagliato (per esempio `"Autoriale"`),
    il codice non applica controlli oltre al minimo, l'Educativo;
  - **i media non sono protetti dall'Ambiente.** Alle 19:20 le richieste
    senza login a un PDF di Romeo, a un flipbook di Babar e alla copertina di
    Romeo hanno ricevuto il file, mentre `/sistemi/romeo-e-giulietta`
    rimandava al login. nginx serve i file statici prima che l'app possa
    controllare. Gli stessi file sono comunque pubblici anche su
    `istitutometacultura.org/progetto_babar` e su `old.`, di cui sono gli
    originali (collegamenti fisici);
  - le 354 lezioni di Romeo coincidono nei file e nei due indici, e i
    conteggi delle risorse sono esatti in tutte le 26 scene;
  - il `CLAUDE.md` della Scuola dice ancora che i Sistemi di Studio «non sono
    iniziati», e la sezione `todo` di `editor.json` non è aggiornata.

#### 12. Commit «prima» della Scuola (18/11, esito non verificato)

- **Script `scuola-commit.sh`**, pronto nella cartella temporanea. Fa queste
  cose:
  1. si ferma senza toccare nulla se trova già qualcosa pronto per il commit;
  2. rifà tutti i controlli sui segreti, ognuno con una prova che la ricerca
     funzioni, sia sui file che entrerebbero sia, dopo `git add`, su quello
     che sta per essere registrato;
  3. se un controllo fallisce, toglie tutto dalla lista del commit (`git
     reset`) e si ferma;
  4. fa il commit con lo stesso autore dei commit precedenti e il messaggio
     «Stato al 18/11/2026, prima del lavoro sui contenuti».

  Non invia niente all'esterno: il repository non ha una copia remota.
- **Stato: non verificato.** Il committente ha riferito di aver lanciato i
  comandi, ma al controllo successivo nella cartella temporanea **non c'erano** né l'esito
  del commit (`scuola-commit.txt`) né gli altri file attesi. Claude non può
  leggere il repository della Scuola per controllarlo. Va accertato con:
  ```bash
  sudo -u scuola git -C /home/scuola/htdocs/scuola.istitutometacultura.org log --oneline -3
  ```
  Se il commit non c'è, va rilanciato lo script. Il comando completo è nel
  messaggio del 18/11 e nel punto 13.
- **Come annullare** (se è stato fatto): il commit non cambia nessun file di
  lavoro, li registra soltanto. Per toglierlo dalla storia lasciando i file
  come sono:
  `sudo -u scuola git -C /home/scuola/htdocs/scuola.istitutometacultura.org reset --soft HEAD~1`.

#### 13. Piano per `tier` e media riservati (18/11, sola lettura)

Il committente ha chiesto due correzioni da applicare prima di aggiungere
contenuti, con un commit prima e uno dopo, e di vedere il piano prima.

- **Correzione 1: `tier` che fallisce in modo chiuso.**
  - Un valore non riconosciuto deve negare l'accesso a tutti (403), segnalare
    l'errore nel log e togliere il Sistema da `/sistemi`.
  - È previsto un comando `scuola:verifica-sistemi` che controlla tutti i
    file di `config/sistemi/`.
  - **Decisione del committente:** `introduttivo` sarà rifiutato come `tier`
    finché non esisteranno le demo.
- **Correzione 2: media consegnati solo dopo il controllo dell'Ambiente.**
  Previsti:
  - un controller nell'app che controlla l'Ambiente e risponde con
    `X-Accel-Redirect` verso una location interna di nginx;
  - un campo `media` in ogni registry, per legare ogni cartella dei media al
    suo Sistema;
  - una cache del browser privata di 7 giorni;
  - le modifiche al vhost sia nel file sia nel template di CloudPanel.
- **Decisione del committente:** sì agli **account di prova temporanei** per
  le verifiche, con conferma finale della loro cancellazione. Non ne è stato
  ancora creato nessuno.
- **Misure delle prestazioni**, dal server, mediana di 40 richieste:

  | Richiesta | Tempo |
  |---|---|
  | un media servito da nginx (oggi) | 0,4 ms |
  | 120 media di un flipbook di Babar (oggi) | 0,06-0,08 s in tutto |
  | Scuola in dev: `/sistemi` da anonimo / `/introduzione` / `/accedi` | 12,5 / 12,9 / 19,4 ms |
  | sito dell'Istituto in prod: pagina completa | 5,7-6,6 ms |

- **Stima del costo di X-Accel-Redirect su ogni file:**
  - circa 14-16 ms per file in dev, circa 3-5 ms in prod. Il valore in prod è
    **stimato, non misurato**;
  - le sessioni PHP su file mettono in fila le richieste dello stesso utente.
    Alla prima apertura di un flipbook (circa 120 file) si aggiungerebbero
    quindi circa **1,7-1,9 s in dev** e circa **0,4-0,6 s in prod**;
  - le visite successive userebbero la cache del browser.
- **Moduli di nginx:** l'nginx di CloudPanel (1.30.4) **non include
  `secure_link`**, né compilato dentro né come modulo caricabile. La variante
  proposta prima, con cookie firmati verificati da nginx senza passare da
  PHP, **non è realizzabile** senza ricompilare nginx, ed è sconsigliato
  farlo. Ci sono invece `auth_request` e il supporto a `X-Accel-Redirect`.
- **Proposta di Claude:** X-Accel-Redirect su ogni file, con la cache privata
  del browser e la sessione chiusa subito, e una misura reale dopo
  l'applicazione. Le leve per ridurre il costo sono la modalità prod e le
  sessioni su Redis, che sul server è già in funzione. Con Redis tutti gli
  utenti rifarebbero il login una volta.
- **Stato:** in attesa della scelta del committente. Mancano anche le copie
  del vhost, del template e delle impostazioni del pool PHP, perché i comandi
  che dovevano crearle non hanno lasciato file.

#### 14. Aggiornamento di questo registro (18/11)

- **Backup:** `/home/ame/backups/documentazione-20261118/ANALISI-2026-11.md.prima-2`
  (la versione prima di questo aggiornamento). `ANALISI-2026-11.md.prima` è
  quella di prima del punto 9.
- **Come annullare:**
  `cp -p /home/ame/backups/documentazione-20261118/ANALISI-2026-11.md.prima-2 ~/htdocs/istitutometacultura.org/docs/ANALISI-2026-11.md`

### 11.3 Correzioni fatte al `CLAUDE.md` del sito (18/11)

Ogni correzione è segnata nel file con «(corretto il 18/11/2026)». Prima di
scriverle sono state ricontrollate sul server.

| Il `CLAUDE.md` diceva | Ora dice |
|---|---|
| Il dominio principale risolve ancora sul vecchio server Contabo | Risolve qui (A 185.229.239.9, AAAA 2a00:82e0:0:16c::2); su Contabo resta `test.` |
| «HTTP/3 è acceso» e il DNS annuncia `h3` | Spento dal 30/9 (`http3 off`), nessun header `alt-svc`, record DNS HTTPS con `alpn="h2"` |
| «DNS spezzato» (A su Contabo, AAAA qui) | Superato: A e AAAA puntano entrambi qui |
| Le icone MDI da jsDelivr sono ancora caricate | Tolte il 17/9: in `base.html.twig` non c'è più alcuna richiesta a jsDelivr |
| MariaDB non ha nessun database | Vale per questo sito; la Scuola ha il suo dal 5/9. MariaDB ascolta solo su `127.0.0.1` dal 15/11 |
| `progetto_babar` pesa 50 GB | 26 GB |
| I testi si modificano con Pinegrow, con un commento di anteprima in riga 1 dei partial; tra i TODO c'è il CSS di anteprima sul vecchio server | Pinegrow non si usa più: si usa HyperEdit. Nessuno dei 33 partial ha più quel commento, e nessun template punta a `test.` |
| Il watcher ricompila a ogni salvataggio, il certificato è autofirmato e c'è una password d'anteprima | Il watcher è spento, il certificato è Let's Encrypt e il sito è pubblico |
| Il confronto con nc deve dare un risultato identico, barra di debug a parte | Il sito è in prod e diverge da nc dal 29/8, quindi il confronto non ha più senso |
| PHP 8.4 predefinito (tabella del vecchio server) | PHP 8.5.9 |
| Il `NOPASSWD` di `ame` era stato cancellato il 29/8 | In realtà è esistito dal 29/8 al 18/11; cancellato il 18/11 |
| Imunify360 sostituisce fail2ban | Senza licenza non protegge da nulla, e fail2ban è spento |

### 11.4 Cosa resta da fare

**Sicurezza, in ordine di urgenza:**

1. **Provare `sudo` con la nuova password** da un terminale di `ame`
   (`sudo -k; sudo whoami`). Poi si può chiudere il terminale di root.
2. **Accesso SSH:**
   - impostare `PermitRootLogin no`, dopo aver verificato di poter entrare
     come `ame` con la chiave;
   - meglio ancora, disattivare l'accesso con password per tutti;
   - attivare una difesa contro i tentativi a forza bruta: la licenza di
     Imunify360 oppure fail2ban.
3. **Account `luca`:** chiarire chi lo usa. Poi toglierlo, oppure lasciargli
   solo l'FTP: niente SSH e niente `allowtcpforwarding`.
4. **Identificare la chiave `rsa-key-20260923`** di `ame`; se nessuno la
   riconosce, toglierla sia dal file `authorized_keys` sia da CloudPanel.
5. **Confermare che 31.191.124.145 sia un indirizzo del committente.** Da lì
   è stato creato `luca` e sono stati fatti 26 accessi SSH di `ame` con
   password.
6. **Cancellare `public/10GB.bin`**, che è ancora scaricabile da chiunque.
7. **Scuola in modalità sviluppo:** finché resta così, ogni errore mostra i
   percorsi del server. Passarla in produzione quando lo sviluppo lo consente.
8. **Fare una prova di login completa sulla Scuola** con un account vero.
9. **Allineare la password di `scuola-app` in CloudPanel**, ma solo se si
   vuole usare il database dal pannello.

**Scuola, prima di aggiungere contenuti** (aggiunto il 18/11, punti 10-13):

- **A. Accertare il commit «prima»** (punto 12) e, se manca, rilanciarlo.
- **B. Scegliere come proteggere i media** (punto 13): X-Accel-Redirect su
  ogni file, eventualmente insieme alla modalità prod o alle sessioni su
  Redis.
- **C. Applicare le due correzioni:**
  - il `tier` deve fallire in modo chiuso (oggi un valore sbagliato apre il
    Sistema a tutti i registrati);
  - i media riservati devono passare dal controllo dell'Ambiente (oggi si
    scaricano senza login).

  Poi verificare con gli account di prova, **cancellarli**, e fare il commit
  «dopo».
- **D. Copiare `CONTENUTI.md`** nella cartella `docs/` della Scuola,
  aggiornandolo prima con le correzioni del punto C (§5.3 e §8.3).
- **E. Aggiornare il `CLAUDE.md` della Scuola**, che dice ancora che i Sistemi
  di Studio non sono iniziati.
- **F. Decidere se proteggere anche gli originali dei media**: sono pubblici
  su `istitutometacultura.org/progetto_babar` e su `old.`.

**Pulizia, dopo le verifiche:**

10. Cancellare `~/da-verificare/scuola-copia-esposta` (6,6 GB) e
    `/home/scuola/archive.zip` (6,5 GB, se non serve).
11. Cancellare i backup che contengono i segreti vecchi:
    `/home/scuola/backups/rotazione-segreti-20261115/`.
12. Cancellare dal server l'esportazione della conversazione
    (`/home/ame/conversazione-claude-2026-11-14_15.md`), una volta scaricata.
13. A lavoro sulla Scuola finito, cancellare la copia del suo codice e gli
    script nella cartella temporanea
    `/tmp/claude-1002/-home-ame/69697864-cc67-4a77-a049-3c851e96fd6d/scratchpad/`:
    `scuola-codice.tar`, `scuola/`, `scuola-*.sh`, `scuola-*.txt` e gli
    elenchi di prova `media-campione.txt` e `curl-campione.cfg`. Non
    contengono segreti, ma il codice va tenuto solo dove serve. Un riavvio del
    server li cancella comunque.

**Restano validi i punti 4-8 del §10**: git con una copia remota, le
decisioni su `progetto_babar` e `club-narrazione`, `~/scuola-narrazione`, il
`CLAUDE.md` della Scuola e una copia di prova del sito.

---

## Glossario minimo

- **Symfony**: il framework PHP con cui sono scritti entrambi i siti.
- **Twig**: il linguaggio dei modelli di pagina (`.html.twig`).
- **Doctrine / MariaDB**: lo strato che collega Symfony al database / il
  database stesso.
- **nginx / PHP-FPM**: il server web che riceve le richieste / il programma
  che esegue il codice PHP.
- **CloudPanel**: il pannello di controllo del server. Crea i siti, gli utenti
  e i certificati.
- **vhost**: la configurazione di nginx per un singolo sito.
- **Docroot / cartella pubblica**: la cartella (`public/`) i cui file sono
  scaricabili da Internet.
- **`.env.local`**: il file con le impostazioni segrete (password, chiavi).
  Non deve mai stare in una cartella pubblica.
- **Hard link**: lo stesso file su disco raggiungibile da due percorsi, senza
  occupare spazio due volte.
- **git / commit / remoto**: lo storico delle versioni del codice / un punto
  salvato di quello storico / una copia dello storico su un altro server.
- **Deploy**: la procedura per pubblicare in produzione le modifiche fatte
  altrove. Qui non esiste.
