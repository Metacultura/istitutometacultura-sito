<?php

namespace App\Controller;

use App\News\NewsStore;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Le News, lato pubblico: l'archivio e la singola notizia.
 *
 * Le rotte sono dichiarate esplicitamente, quindi vincono sul catch-all
 * `app_page` di PageController (priority -1) senza bisogno di altro.
 * Le notizie in home le passa HomeController, che legge lo stesso NewsStore.
 */
final class NewsController extends AbstractController
{
    #[Route('/news', name: 'app_news_index')]
    public function index(NewsStore $store): Response
    {
        return $this->render('news/index.html.twig', [
            'news' => $store->all(),
        ]);
    }

    #[Route('/news/{slug}', name: 'app_news_show', requirements: ['slug' => '[a-z0-9-]+'])]
    public function show(string $slug, NewsStore $store): Response
    {
        $item = $store->findBySlug($slug);

        if ($item === null) {
            throw $this->createNotFoundException(sprintf('Nessuna notizia con slug "%s".', $slug));
        }

        return $this->render('news/show.html.twig', [
            'item' => $item,
        ]);
    }
}
