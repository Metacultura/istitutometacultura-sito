<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Text pages migrated from the old WordPress site (wp-migration/HTML_sitiDivi).
 *
 * URLs follow the NEW menu structure from the Coggle map: <section>/<page>,
 * both slugified from the menu names (articles like il/la kept; the bare "I"
 * and elided "L’" dropped, per the user's examples). No legacy redirects —
 * this is a new site from scratch; old WordPress paths simply 404.
 * Content lives in templates/pages/<slug>.html.twig; the shared chrome is
 * templates/page.html.twig. Mapping table: wp-migration/coggle-map.md.
 */
final class PageController extends AbstractController
{
    private const PAGES = [
        // L’Accademia — voce di menu aggiunta 2026-09-05. Le quattro pagine
        // nascono VUOTE, da riempire come le altre 24 (vedi
        // docs/text-editor-app.md); sono registrate qui subito perché la voce
        // di menu esiste già e senza slug risponderebbe 404.
        'accademia/il-sistema-dei-servizi-educativi-e-formativi' => ['title' => 'Il Sistema dei Servizi Educativi e Formativi'],
        'accademia/il-piano-di-realizzazione' => ['title' => 'Il Piano di realizzazione'],
        'accademia/articolazione-dei-servizi' => ['title' => 'L’Articolazione dei Servizi'],
        // Chi siamo
        'chi-siamo/il-team' => ['title' => 'Il Team'],
        'chi-siamo/la-missione' => ['title' => 'La Missione'],
        'chi-siamo/la-storia' => ['title' => 'La Storia'],
        'chi-siamo/la-forma-associativa' => ['title' => 'La Forma Associativa'],
        'chi-siamo/perche-siamo-non-profit' => ['title' => 'Perché siamo non profit'],
        'chi-siamo/statuto-e-regolamento' => ['title' => 'Statuto e Regolamento'],
        // L’Infrastruttura
        'infrastruttura/da-offline-a-online' => ['title' => 'Da Offline a Online'],
        'infrastruttura/il-portale' => ['title' => 'Il Portale'],
        'infrastruttura/funzionalita' => ['title' => 'Funzionalità'],
        'infrastruttura/come-operiamo-online' => ['title' => 'Come operiamo Online'],
        'infrastruttura/livelli-di-accesso' => ['title' => 'Livelli di accesso'],
        // La Ricerca
        'la-ricerca/la-scienza-segreta-dell-arte-narrativa' => ['title' => 'La Scienza Segreta dell’Arte Narrativa'],
        'la-ricerca/presupposti-teorici' => ['title' => 'I presupposti Teorici'],
        'la-ricerca/le-aree-di-interesse' => ['title' => 'Le Aree di interesse'],
        'la-ricerca/la-nostra-elaborazione-teorica' => ['title' => 'La nostra Elaborazione Teorica'],
        'la-ricerca/ricerca-metodologica' => ['title' => 'La Ricerca Metodologica'],
        'la-ricerca/metodologia-e-tecnologia' => ['title' => 'Metodologia e Tecnologia'],
        'la-ricerca/la-manualistica-ipermediale' => ['title' => 'La Manualistica Ipermediale'],
        'la-ricerca/il-sistema-di-studio-reticolare' => ['title' => 'Il Sistema di Studio Reticolare'],
        'la-ricerca/esposizione-multimediale' => ['title' => 'L’Esposizione Multimediale'],
        'la-ricerca/la-lezione-spettacolo-ipermediale' => ['title' => 'La Lezione-Spettacolo Ipermediale'],
        'la-ricerca/la-didattica-multiprospettica-e-multiplanare' => ['title' => 'La Didattica Multiprospettica e Multiplanare'],
        'la-ricerca/editoria-reticolare-online' => ['title' => 'L’Editoria Reticolare Online'],
        // I Progetti
        'progetti/software-ipermediale' => ['title' => 'Il Software Ipermediale'],
        'progetti/per-l-accademia' => ['title' => 'L’Accademia Umanistica dell\'Arte Narrativa e Compositiva'],
        'chi-siamo/l-accademia' => ['title' => 'L\'Accademia Umanistica'],
        'progetti/orchestra-giovanile-barocca' => ['title' => 'l’Orchestra Giovanile Barocca “MAiC Music Academy”'],
        'progetti/scuola-di-narrazione' => ['title' => 'Scuola di Narrazione Artistica Poliespressiva “Charles Dickens”'],
        'progetti/botteghe-umanistiche' => ['title' => 'Le Nuove Botteghe Umanistiche'],
        'progetti/bibliomediateca-umanistica' => ['title' => 'La Bibliomediateca Umanistica dell\'Arte Narrativa'],
    ];

    /**
     * priority -1: every explicitly declared route wins over this catch-all;
     * requirements '.+' lets slugs contain slashes.
     */
    #[Route('/{slug}', name: 'app_page', requirements: ['slug' => '.+'], priority: -1)]
    public function page(string $slug): Response
    {
        $slug = rtrim($slug, '/');

        if (!isset(self::PAGES[$slug])) {
            throw $this->createNotFoundException(sprintf('No migrated page for slug "%s".', $slug));
        }

        return $this->render('page.html.twig', [
            'page' => self::PAGES[$slug] + [
                'slug' => $slug,
                'template' => 'pages/' . $slug . '.html.twig',
            ],
        ]);
    }
}
