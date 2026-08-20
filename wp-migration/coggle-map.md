# WP → Riteflow migration: Coggle map + page mapping

The navbar structure comes from the Coggle map:
https://coggle.it/diagram/alD82fFF1cHc-Qx7/t/l'accademia-umanistica-dell'arte-narrativa-e-compositiva/osMbjsOerp-7l5iJbOLjL-_zIBOTLwoaYL7jQTjcNOc

The map's node data is embedded in the page itself: fetch the URL and parse
`window._coggle_bootstrap` (JSON; key `deltas` holds every node with
`data.text` in markdown `[label](old-url)` form and `data.parent_id`).
No browser needed.

## Migrated 2026-08-19 (first draft — navbar-linked pages)

Architecture: `src/Controller/PageController.php` (slug → title map, catch-all
route `app_page`, priority -1) + shared model `templates/page.html.twig` +
content partials `templates/pages/<slug>.html.twig`.

**URL scheme: `<section>/<page>`, slugified from the NEW menu names** (user
decision 2026-08-19: it's a new site from scratch — NO legacy redirects, old
WP paths 404). Slugify rule from the user's examples: keep articles (il/la/le),
drop the bare "I" and elided "L'" ("I presupposti Teorici" → presupposti-teorici,
"L'Esposizione Multimediale" → esposizione-multimediale, but "Il Team" → il-team).

| New menu entry | New URL | Source file (Istituto MetaCultura/) |
|---|---|---|
| Il Team | chi-siamo/il-team | Chi siamo.html |
| La Missione | chi-siamo/la-missione | La nostra Missione.html |
| La Storia | chi-siamo/la-storia | La nostra Storia.html |
| La Forma Associativa | chi-siamo/la-forma-associativa | La nostra Forma Associativa.html |
| Perché siamo non profit | chi-siamo/perche-siamo-non-profit | Perché siamo Non Profit.html |
| Statuto e Regolamento | chi-siamo/statuto-e-regolamento | Statuto e Regolamento.html |
| Da Offline a Online | infrastruttura/da-offline-a-online | Continuità e Novità.html |
| Il Portale | infrastruttura/il-portale | L'Infrastruttura.html |
| Funzionalità | infrastruttura/funzionalita | Il Nuovo Portale.html |
| Come operiamo Online | infrastruttura/come-operiamo-online | Continuità e Novità - 2. Come operiamo online.html |
| Livelli di accesso | infrastruttura/livelli-di-accesso | Gli Utenti e i Livelli di Accesso.html |
| La Scienza Segreta dell'Arte Narrativa | la-ricerca/la-scienza-segreta-dell-arte-narrativa | La Materia trattata.html |
| I presupposti Teorici | la-ricerca/presupposti-teorici | La nostra Ricerca.html |
| Le Aree di interesse | la-ricerca/le-aree-di-interesse | Le Aree di Interesse.html |
| La nostra Elaborazione Teorica | la-ricerca/la-nostra-elaborazione-teorica | L'Elaborazione teorica.html |
| La Ricerca Metodologica | la-ricerca/ricerca-metodologica | Lo Studio Metodologico.html (identical to -6780 copy) |
| Metodologia e Tecnologia | la-ricerca/metodologia-e-tecnologia | Metodologia e Tecnologia.html |
| La Manualistica Ipermediale | la-ricerca/la-manualistica-ipermediale | I Sistemi di Studio Reticolare-6782.html (NOT the unsuffixed file — suffix = WP page id, verified against live page) |
| Il Sistema di Studio Reticolare | la-ricerca/il-sistema-di-studio-reticolare | I nostri Servizi e Prodotti.html |
| L'Esposizione Multimediale | la-ricerca/esposizione-multimediale | Le Mostre Multimediali.html |
| La Lezione-Spettacolo Ipermediale | la-ricerca/la-lezione-spettacolo-ipermediale | Spettacoli.html (not Gli Spettacoli.html) |
| La Didattica Multiprospettica e Multiplanare | la-ricerca/la-didattica-multiprospettica-e-multiplanare | Cicli di Lezioni.html |
| L'Editoria Reticolare Online | la-ricerca/editoria-reticolare-online | Pubblicazioni.html |
| Per il Software Ipermediale | progetti/software-ipermediale | Il Progetto di software ipermediale.html |

Old-page identification method (for future pages): `curl` the old URL, read
`<title>` and the `page-id-N` body class; files suffixed `-N` carry that WP
page id.

## Conversion rules learned (apply to every future page)

- **Strip ALL WordPress `size-*` classes from `<img>`** (`size-full`, `size-large`, …).
  They are WP resolution markers, but `size-full` is ALSO a Tailwind utility
  (`width:100%; height:100%`): once a partial contains it, Tailwind generates the
  utility into the build and every such image blows up to full container width
  (found live by the user on /il-nuovo-portale, 2026-08-19). Keep `alignleft`/
  `alignright`/`aligncenter`, `borderimg*`, `wp-image-N`, width/height attrs and
  inline styles.
- **After editing only Twig templates, the `ame-watch` watcher does NOT rebuild**
  (class scan changes need a build): run a one-off `npm run dev`.
- **Verification against the OLD LIVE site** (the real layout), not just the
  export: the old page's article = the LONGEST `et_pb_text_inner` block (the
  last one is footer branding; there is also a section-intro block). Compare
  per-paragraph normalized text, img (src basename, width, height, inline
  style), and content links. All 24 first-draft pages verified identical
  2026-08-19.
- Old pages carry TWO `et_pb_heading` h1s (section banner + numbered page
  title, e.g. "Chi siamo" / "1. Il nostro Team") and a Divi section submenu —
  deliberately NOT migrated; the new page shows the new menu name only.

## Still unlinked in the navbar (no page yet)

- Chi siamo → Amministrazione trasparente (no link in Coggle either)
- La Ricerca → La valorizzazione degli Archivi Autoriali (no link in Coggle)
- I Progetti → all entries except "per il Software Ipermediale". In Coggle,
  "per Cicli di Lezioni In diretta e Podcast" links
  https://istitutometacultura.org/cicli-di-lezioni/progetti/ ("Cicli di Lezioni
  - Progetti.html"); "per il Cartellone" and "per la Collana di Edizioni
  Digitali" have third-level children (15 spettacoli, 4 mostre, 11
  pubblicazioni) that the current navbar cannot nest — needs a decision.

## Full Coggle tree (extracted 2026-08-19)

- Le Botteghe formano gli editor digitali e creano le nuove edizioni digitali per la Bibliomediateca e formanol gli iperautori e creano gli strumenti epr la Scuola
- II Circolo fornisce alle Botteghe le risorse di Archivio da editare per la Bibliomediateca e da valorizzare ricavando nuvi strumenti per la Scuola
- L'Istituto MetaCultura Accademia dell'Arte Narrativa APS
  - Chi siamo
    - L'Accademia
    - [Il Team](https://istitutometacultura.org/chi-siamo/)
    - [La Missione](https://istitutometacultura.org/la-nostra-missione/)
    - [La Storia](https://istitutometacultura.org/la-nostra-storia/)
    - [La Forma Associativa](https://istitutometacultura.org/forma-associativa/)
    - [Perché siamo non profit](https://istitutometacultura.org/perche-siamo-non-profit/)
    - [Statuto e Regolamento](https://istitutometacultura.org/statuto-e-regolamento)
    - Aministrazione trasparente
  - L'infrastrutttura
    - [Da Offline a Online](https://istitutometacultura.org/continuita-e-novita/)
    - [Il Portale](https://istitutometacultura.org/infrastruttura/)
    - [Funzionalità](https://istitutometacultura.org/il-nuovo-portale/)
    - [Come operiamo Online](https://istitutometacultura.org/continuita-e-novita/come-operiamo-online/)
    - [Livelli di accesso](https://istitutometacultura.org/il-nuovo-portale/utenti-e-livelli-di-accesso/)
  - La Ricerca
    - [La Scienza Segreta dell'Arte Narrativa](https://istitutometacultura.org/il-nuovo-portale/materia-trattata/)
    - [I presupposti Teorici](https://istitutometacultura.org/la-nostra-ricerca/)
    - [Le Aree di interesse](https://istitutometacultura.org/le-aree-di-interesse/)
    - [La nostra Elaborazione Teorica](https://istitutometacultura.org/elaborazione-teorica/)
    - [La Ricerca Metodologica](https://istitutometacultura.org/studio-metodologico/)
    - [Metodologia e Tecnologia](https://istitutometacultura.org/metodologia-e-tecnologia/)
    - [La Manualistica Ipermediale](https://istitutometacultura.org/la-nostra-ricerca/sistemi-di-studio-reticolare/)
    - [Il Sistema di Studio Reticolare](https://istitutometacultura.org/i-nostri-servizi-e-prodotti/)
    - [L'Esposizione Multimediale](https://istitutometacultura.org/mostre-multimediali/)
    - [La Lezione-Spettacolo Ipermediale](https://istitutometacultura.org/spettacoli/)
    - [La Didattica Multiprospettica e Multiplanare](https://istitutometacultura.org/cicli-di-lezioni/)
    - [L'Editoria Reticolare Online](https://istitutometacultura.org/pubblicazioni/)
    - La valorizzazione degli Archivi Autoriali
  - 
    - 
  - I Progetti
    - per l'AccademiaUmanistica dell'Arte Compositiva e Narrativa
    - per La Scuola di Narrazione Artistica Poliespressiva
      - [per Cicli di Lezioni In diretta e Podcast](https://istitutometacultura.org/cicli-di-lezioni/progetti/)
    - per le Botteghe Umanistiche Online sul modello delle Botteghe Rinascimentali
    - per la Bibliomediateca delle Risorse per lo Studio dell'Arte Narrativa in ogni forma espressiva
    - per la Casa degli Umanisti
    - per il Magazine L'Umanista
    - per il Circolo dei Cercatori di Tesori delal Narrazione Artistica dimenticati
    - per l'Orchestra Giovanile Barocca
    - per il Cartellone
      - Spettacoli Multimedilali
        - [Storia di Babar l'Elefantino](https://istitutometacultura.org/spettacoli/storia-di-babar/)
        - [Favole e Proverbi in musica, immagini e recitazione: Esopo e l'Arte del Cantastorie](https://istitutometacultura.org/spettacoli/favole-e-proverbi-in-musica/)
        - [Le Fiabe delle Fate e dei Re alla corte dei Re](https://istitutometacultura.org/spettacoli/le-fiabe-dei-re-alla-corte-dei-re/)
        - [Peter Pan e le Fate](https://istitutometacultura.org/spettacoli/peter-pan-e-le-fate/)
        - [Le avventure straordinarie di un burattino senza fili](https://istitutometacultura.org/spettacoli/le-avventure-straordinarie-del-burattino-senza-fili/)
        - [Era notte a Roma città aperta](https://istitutometacultura.org/spettacoli/era-notte-a-roma-citta-aperta/)
        - [La passione di Alice per i labirinti](https://istitutometacultura.org/spettacoli/la-passione-di-alice-per-i-labirinti/)
        - [Pierviolino e il Lupo](https://istitutometacultura.org/spettacoli/pierviolino-e-il-lupo/)
        - [La saga del vagabondo di Charlie Chaplin](https://istitutometacultura.org/spettacoli/la-saga-del-vagabondo/)
        - [Miracoli e spiriti del Natale: Scrooge e La piccola Fiammiferaia](https://istitutometacultura.org/spettacoli/miracoli-e-spiriti-del-natale/)
        - [Truffaut Hitchcock: la conversazione ininterrotte](https://istitutometacultura.org/spettacoli/truffaut-hitchcock/)
        - [La commedia dell'amore: le avventurose imorese della progenie di Don Giovanni](https://istitutometacultura.org/spettacoli/la-commedia-dell-amore/)
        - [Un testo per tre autori: Cyrano De Bergerac, Edmond Rostand, Orson Welles](https://istitutometacultura.org/spettacoli/un-testo-per-tre-autori/)
        - [Voci Umane: Cocteau, Rossellini, Poulenc](https://istitutometacultura.org/spettacoli/voci-umane/)
        - Storie di Santo Francesco e dei suoi fraticelli
      - Mostre Multimediali
        - [Dopo l'orario di Chiusura. Alla ricerca di Peter Pan](https://istitutometacultura.org/mostre-multimediali/alla-ricerca-di-peter-pan/)
        - [Sogni di una Tempesta: Shalespepeare, Dulac, Rackham](https://istitutometacultura.org/mostre-multimediali/sogni-di-una-tempesta/)
        - [Wagner visivo. Il ciclo dell'anello del Nibelungo interpretato da Franz Stassen e Arthur Rackham](https://istitutometacultura.org/mostre-multimediali/wagner-visivo/)
        - [Roberto Rossellini. Arte e Scienza dell'Umanesimo](https://istitutometacultura.org/mostre-multimediali/roberto-rossellini-arte-e-scienza-dellumanesimo/)
    - per la Collana di Edizioni Elettroniche
      - [Truffaut - Hitchcock: La conversazione ininterrotta](https://istitutometacultura.org/pubblicazioni/truffaut-hitchcock-la-conversazione-ininterrotta/)
      - [Oscar Wilde: Il ventaglio di Lady Windermere o i consigli di Lady Julia](https://istitutometacultura.org/pubblicazioni/il-ventaglio-di-lady-windermere-o-i-consigli-di-lady-julia/)
      - [Roberto Rossellini. L’Enciclopédie al tempo di Méliès e dei Lumière](https://istitutometacultura.org/pubblicazioni/roberto-rossellini-lenciclopedie-al-tempo-di-melies-e-dei-lumiere/)
      - [Ernst Lubitsch: l'Arte della Variazione nel Cinema](https://istitutometacultura.org/pubblicazioni/ernst-lubitsch-larte-della-variazione-nel-cinema/)
      - [Roberto Rossellini Cantastorie](https://istitutometacultura.org/pubblicazioni/roberto-rossellini-cantastorie/)
      - [Jean De Brunhoff: la Saga di Babar l'elefantino](https://istitutometacultura.org/pubblicazioni/la-saga-di-babar-lelefantino/)
      - [James Barrie: la Saga di Peter Pan, il folletto tra il qua e il là](https://istitutometacultura.org/pubblicazioni/la-saga-di-peter-pan/)
      - [Like English Gentlemen. L'ultima impresa del Capitano Scott](https://istitutometacultura.org/pubblicazioni/like-english-gentlemen/)
      - [Antropo-logica. Il Laboratorio di Ricerca di Alberto Mario Cirese](https://istitutometacultura.org/pubblicazioni/antropo-logica/)
      - [Theodor Nelson e il Progetto Xanadu: l'Utopia di una vera Rete e di una vera Editoria Digitale](https://istitutometacultura.org/pubblicazioni/xanadu-lutopia-di-una-vera-rete-e-di-una-nuova-editoria/)
      - [Le transizioni dell'arte nell'era della Scienza, della Riproducibilità Tecnica, delle nuove Tecnologie elettroniche, e dellìIntelligenza Artificiale](https://istitutometacultura.org/pubblicazioni/le-transizioni-dell-arte-nell-era-digitale/)
    - [per un nuovo Software Ipermediale](https://istitutometacultura.org/progetto-software/)
- L'Accademia Umanistica dell'Arte Narrativa e Compositiva
  - La Scuola di Narrazione Artistica Poliespressiva Charles Dickens
    - Ambiente Introduttivo
    - Ambiente Educativo
    - Ambiente Interpretativo
    - Ambiente Autoriale
    - Ambiente Iperautoriale
  - La Bibliomediateca
    - Sherazade. Lo Scrigno dei Capolavori di ogni tempo, luogo, e forma espressiva»
    - L’Edumediateca delle risorse per la didattica dell’Arte Narrativa
    - The Treasures of Cinema Classics
  - Le Nuove Botteghe Umanistiche 
    - RaccontoInCanto
    - Perché rileggere i Classici
    - NeverNeverLand
    - Shakespeare & Co
    - AuteurStudio
    - Come si diventa Umanisti
    - L'Attimo Fuggente
  - Il Magazine L'Umanista
  - Il Circolo dei Cercatori di risorse artistiche 
  - La Collana Editoriale Elettronica
  - La casa degli Umanisti 
    - Il Sito di Roberto Rossellini
    - Il Sito di Alberto Cirese
    - Il Sito di Henri Laborit
    - Il Sito di Ernst Lubitsch
    - Il Sito di Jordi Savall
    - Il Sito di James Barrie
  - L'Orchestra MAiC Music Academy
  - Il Cartellone degli Spettacoli e delle Mostre
- I Contenuti
  - Le riedizioni digitali dei classici in versioni autoriali
  - Le mostre multimediali
  - Gli Studi
  - Le letture didattiche dei classici
  - GLi Studi e le Teorie scientifiche
- I Progetti
  - [Favole e Proverbi: Tutta la Saggezza del Mondo](https://istitutometacultura.org/sistemi-di-studio-reticolare/favole-e-proverbi/)
  - [Il Mondo Incantato delle Grandi Fiabe di Magia](https://istitutometacultura.org/sistemi-di-studio-reticolare/il-mondo-incantato-delle-grandi-fiabe-di-magia/)
  - [La Saga di Babar l'Elefantino](https://istitutometacultura.org/sistemi-di-studio-reticolare/la-saga-di-babar/)
  - [La Saga di Peter Pan e le fate](https://istitutometacultura.org/sistemi-di-studio-reticolare/la-saga-di-peter-pan-e-le-fate/)
  - [Le avventure di Alice nel Paese degli Ipertesti](https://istitutometacultura.org/sistemi-di-studio-reticolare/le-avventure-di-alice-nel-paese-degli-ipertesti/)
  - [Pinocchio e le storie di Giocattoli](https://istitutometacultura.org/sistemi-di-studio-reticolare/pinocchio-e-le-storie-di-giocattoli/)
  - [Storie di Natale: Dickens, Andersen, Britten, Hoffmann](https://istitutometacultura.org/sistemi-di-studio-reticolare/storie-di-natale/)
  - [Grandi Speranze o Il racconto di formazione](https://istitutometacultura.org/sistemi-di-studio-reticolare/grandi-speranze-o-il-racconto-di-formazione/)
  - [Cyrano . Rostand - Welles](https://istitutometacultura.org/sistemi-di-studio-reticolare/cyrano-rostand-welles/)
  - [Wilde - Lubitsch:  ⏎ Lady Windermere's Fan](https://istitutometacultura.org/sistemi-di-studio-reticolare/wilde-lubitsch-lady-widermeres-fan/)
  - [Ernst Lubitsch e l'Arte della variazione](https://istitutometacultura.org/sistemi-di-studio-reticolare/ernst-lubitsch-o-larte-della-variazione/)
  - [Il Segreto Ritrovato: a lezione dagli auteurs per imparare come fare arte con il cinema](https://istitutometacultura.org/sistemi-di-studio-reticolare/auteurstudio/)
  - [Truffaut-Hitchcock: Il dialogo ininterrotto di due autori-studiosi, sul cinema e attraverso il cinema](https://istitutometacultura.org/sistemi-di-studio-reticolare/la-conversazione-truffaut-hitchcock/)
  - [La Narrazione Multiespressiva o Il Teatro Musicale](https://istitutometacultura.org/sistemi-di-studio-reticolare/la-narrazione-multiespressiva-o-il-teatro-musicale/)
  - [Wagner, Stassen, Rackham e L’Anello del Nibelungo](https://istitutometacultura.org/sistemi-di-studio-reticolare/la-tetralogia-dell-anello/)
  - [Roberto Rossellini e la Polienciclopedia della Tradizione Umanistica](https://istitutometacultura.org/sistemi-di-studio-reticolare/roberto-rossellini-e-la-polienciclopedia-della-tradizione-umanistica/)
  - [Antropo-Logica](https://istitutometacultura.org/sistemi-di-studio-reticolare/antropo-logica/)
  - Shakespeare in mind
  - le fiabe in lettera di Beatrix Potter
  - Il regalo più grande o la vita è meravigliosa: Charled Dickens, Philip Van Doren Stern, Frank Capra
  - Viaggiare per raccontare, racontare per viaggiare: Antoine De Saint-Exupéry
  - Barrie-Scot: la collaborazione tra scrittori ed esploratori
  - La Buona ventura del Signor Bonaventura
