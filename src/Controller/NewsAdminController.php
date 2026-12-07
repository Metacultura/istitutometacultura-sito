<?php

namespace App\Controller;

use App\News\CoverImage;
use App\News\NewsStore;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Csrf\CsrfToken;
use Symfony\Component\Security\Csrf\CsrfTokenManagerInterface;

/**
 * Pannello di redazione delle News: /gestione-news
 *
 * Una sola password, tenuta in `.env.local` (fuori da git) sotto
 * NEWS_ADMIN_PASSWORD, e una sessione che scade dopo 8 ore. NON usa il security
 * bundle di proposito: non ci sono utenti, ruoli né login da modellare, e
 * config/packages/security.yaml resta com'è. Quando il sito avrà una vera area
 * riservata, questo controller è l'unico file da togliere.
 *
 * La password si può scrivere in chiaro oppure già cifrata con password_hash():
 * il confronto riconosce le due forme da sé. In chiaro il confronto è a tempo
 * costante (hash_equals), così la risposta non lascia indovinare il prefisso.
 *
 * IL CORPO DELLA NOTIZIA È HTML E VIENE STAMPATO COSÌ COM'È (|raw nei template).
 * È voluto — serve a incollare il codice di un testo già impaginato — ma
 * significa che chi entra qui può iniettare qualunque script nelle pagine
 * pubbliche. È perciò uno strumento per il solo proprietario del sito: la
 * password non va condivisa, e questa pagina non va aperta a più mani senza
 * prima passare a un editor che ripulisca l'HTML.
 */
final class NewsAdminController extends AbstractController
{
    private const SESSION_KEY = 'news_admin_since';
    private const SESSION_TTL = 8 * 3600;
    private const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

    public function __construct(
        private readonly NewsStore $store,
        private readonly CoverImage $cover,
        private readonly CsrfTokenManagerInterface $csrf,
        #[Autowire(env: 'NEWS_ADMIN_PASSWORD')] private readonly string $password,
    ) {
    }

    #[Route('/gestione-news', name: 'app_news_admin', methods: ['GET', 'POST'])]
    public function dashboard(Request $request): Response
    {
        if ($this->password === '') {
            return $this->render('news/admin_unconfigured.html.twig', status: Response::HTTP_SERVICE_UNAVAILABLE);
        }

        if (!$this->isLoggedIn($request)) {
            return $this->login($request);
        }

        $errors = [];
        $saved = null;
        $form = $this->emptyForm();

        if ($request->isMethod('POST') && $request->request->get('_action') === 'save') {
            $this->assertCsrf($request);
            $form = $this->readForm($request);
            $errors = $this->validate($form);

            if ($errors === []) {
                $saved = $this->persist($form, null, $request->files->get('cover'), $errors, $request->getHost());
            }

            if ($saved !== null) {
                $this->addFlash('news_ok', sprintf('Pubblicata: «%s».', $saved['title']));

                return $this->redirectToRoute('app_news_admin');
            }
        }

        return $this->render('news/admin.html.twig', [
            'news' => $this->store->all(),
            'form' => $form,
            'errors' => $errors,
            'editing' => null,
        ]);
    }

    #[Route('/gestione-news/{id}/modifica', name: 'app_news_admin_edit', requirements: ['id' => '[a-z0-9-]+'], methods: ['GET', 'POST'])]
    public function edit(string $id, Request $request): Response
    {
        if ($this->password === '' || !$this->isLoggedIn($request)) {
            return $this->redirectToRoute('app_news_admin');
        }

        $item = $this->store->find($id);
        if ($item === null) {
            throw $this->createNotFoundException('Notizia inesistente.');
        }

        $errors = [];
        $form = [
            'title' => $item['title'],
            'date' => $item['date'],
            // Si ripropone solo se la copertina è un'immagine già sul server:
            // quelle convertite da un caricamento vivono sotto /uploads/news/ e
            // non sono un indirizzo che l'utente abbia scritto lui.
            'coverUrl' => str_starts_with((string) ($item['imageCard'] ?? ''), '/uploads/news/')
                ? ''
                : (string) ($item['imageCard'] ?? ''),
            'imageAlt' => $item['imageAlt'] ?? '',
            'excerpt' => $item['excerpt'] ?? '',
            'html' => $item['html'] ?? '',
        ];

        if ($request->isMethod('POST')) {
            $this->assertCsrf($request);
            $form = $this->readForm($request);
            $errors = $this->validate($form);

            if ($errors === []) {
                $saved = $this->persist($form, $item, $request->files->get('cover'), $errors, $request->getHost());

                if ($saved !== null) {
                    $this->addFlash('news_ok', sprintf('Aggiornata: «%s».', $saved['title']));

                    return $this->redirectToRoute('app_news_admin');
                }
            }
        }

        return $this->render('news/admin.html.twig', [
            'news' => $this->store->all(),
            'form' => $form,
            'errors' => $errors,
            'editing' => $item,
        ]);
    }

    #[Route('/gestione-news/{id}/elimina', name: 'app_news_admin_delete', requirements: ['id' => '[a-z0-9-]+'], methods: ['POST'])]
    public function delete(string $id, Request $request): Response
    {
        if ($this->password === '' || !$this->isLoggedIn($request)) {
            return $this->redirectToRoute('app_news_admin');
        }

        $this->assertCsrf($request);

        $item = $this->store->find($id);
        if ($item !== null) {
            $this->store->delete($id);
            $this->cover->remove($id);
            $this->addFlash('news_ok', sprintf('Eliminata: «%s».', $item['title']));
        }

        return $this->redirectToRoute('app_news_admin');
    }

    #[Route('/gestione-news/esci', name: 'app_news_admin_logout', methods: ['POST'])]
    public function logout(Request $request): Response
    {
        $this->assertCsrf($request);
        $request->getSession()->remove(self::SESSION_KEY);

        return $this->redirectToRoute('app_news_admin');
    }

    // ------------------------------------------------------------------ //

    private function login(Request $request): Response
    {
        $error = null;

        if ($request->isMethod('POST') && $request->request->get('_action') === 'login') {
            $this->assertCsrf($request);

            if ($this->passwordMatches((string) $request->request->get('password', ''))) {
                $session = $request->getSession();
                // Nuovo id di sessione all'ingresso: un id raccolto prima del
                // login non vale più nulla (session fixation).
                $session->migrate(true);
                $session->set(self::SESSION_KEY, time());

                return $this->redirectToRoute('app_news_admin');
            }

            $error = 'Password errata.';
            // Frena il tentativo a raffica senza bloccare l'uso normale.
            usleep(400_000);
        }

        return $this->render('news/admin_login.html.twig', [
            'error' => $error,
        ], new Response(status: $error !== null ? Response::HTTP_UNAUTHORIZED : Response::HTTP_OK));
    }

    private function passwordMatches(string $given): bool
    {
        if ($given === '') {
            return false;
        }

        if (str_starts_with($this->password, '$2y$') || str_starts_with($this->password, '$argon2')) {
            return password_verify($given, $this->password);
        }

        return hash_equals($this->password, $given);
    }

    private function isLoggedIn(Request $request): bool
    {
        $since = $request->getSession()->get(self::SESSION_KEY);

        return is_int($since) && (time() - $since) < self::SESSION_TTL;
    }

    private function assertCsrf(Request $request): void
    {
        if (!$this->csrf->isTokenValid(new CsrfToken('news_admin', (string) $request->request->get('_token')))) {
            throw $this->createAccessDeniedException('Token CSRF non valido: ricarica la pagina e riprova.');
        }
    }

    private function emptyForm(): array
    {
        return [
            'title' => '',
            'date' => (new \DateTimeImmutable())->format('Y-m-d'),
            'coverUrl' => '',
            'imageAlt' => '',
            'excerpt' => '',
            'html' => '',
        ];
    }

    private function readForm(Request $request): array
    {
        return [
            'title' => trim((string) $request->request->get('title', '')),
            'date' => trim((string) $request->request->get('date', '')),
            'coverUrl' => trim((string) $request->request->get('coverUrl', '')),
            'imageAlt' => trim((string) $request->request->get('imageAlt', '')),
            'excerpt' => trim((string) $request->request->get('excerpt', '')),
            'html' => trim((string) $request->request->get('html', '')),
        ];
    }

    private function validate(array $form): array
    {
        $errors = [];

        if ($form['title'] === '') {
            $errors[] = 'Il titolo è obbligatorio.';
        }

        if ($form['html'] === '') {
            $errors[] = 'Il testo della notizia è obbligatorio.';
        }

        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $form['date']);
        if ($date === false || $date->format('Y-m-d') !== $form['date']) {
            $errors[] = 'La data non è valida: serve nella forma 2026-09-05.';
        }

        return $errors;
    }

    /**
     * Scrive la notizia. Restituisce il record salvato, oppure null dopo aver
     * aggiunto a $errors il motivo per cui l'immagine non è stata accettata —
     * in quel caso non si salva nulla, così il modulo torna intatto all'utente.
     */
    private function persist(array $form, ?array $existing, ?UploadedFile $cover, array &$errors, ?string $host = null): ?array
    {
        $isNew = $existing === null;
        $id = $isNew ? $this->store->newId($this->store->slugify($form['title'])) : $existing['id'];

        $item = [
            'id' => $id,
            // Lo slug si fissa alla creazione e non cambia più, anche se il
            // titolo viene poi corretto: è l'indirizzo pubblico della notizia,
            // e cambiarlo romperebbe i link già in giro.
            'slug' => $isNew
                ? $this->store->uniqueSlug($this->store->slugify($form['title']))
                : $existing['slug'],
            'title' => $form['title'],
            'date' => $form['date'],
            // Nessun campo `image`: fino al 22 set 2026 conteneva la copia
            // grande, che non viene più né prodotta né mostrata. Le notizie
            // scritte prima ce l'hanno ancora nel JSON e non dà fastidio, ma da
            // qui in avanti non si riscrive.
            'imageCard' => $existing['imageCard'] ?? null,
            // Misure della copertina: servono all'<img> per non far saltare il
            // testo mentre l'immagine arriva. Le riscrive CoverImage::store()
            // quando se ne carica una nuova.
            'imageWidth' => $existing['imageWidth'] ?? null,
            'imageHeight' => $existing['imageHeight'] ?? null,
            'imageAlt' => $form['imageAlt'],
            'excerpt' => $form['excerpt'] !== '' ? $form['excerpt'] : $this->store->makeExcerpt($form['html']),
            'html' => $form['html'],
        ];

        $precedente = $existing['imageCard'] ?? null;

        // Due strade per la copertina, e il caricamento ha la precedenza: se
        // l'utente ha fatto entrambe le cose, quella deliberata è scegliere un
        // file. Non facendone nessuna resta la copertina di prima.
        if ($cover instanceof UploadedFile && $cover->getSize() > 0) {
            if (!$cover->isValid()) {
                $errors[] = 'Il caricamento dell\'immagine non è riuscito: ' . $cover->getErrorMessage();

                return null;
            }

            if ($cover->getSize() > self::MAX_UPLOAD_BYTES) {
                $errors[] = 'L\'immagine supera i 25 MB. Ridimensionala prima di caricarla.';

                return null;
            }

            try {
                $item = array_merge($item, $this->cover->store($cover, $id));
            } catch (\RuntimeException $e) {
                $errors[] = $e->getMessage();

                return null;
            }
        } elseif ($form['coverUrl'] !== '') {
            try {
                $risolta = $this->cover->resolveExisting($form['coverUrl'], $host ?? '');
            } catch (\RuntimeException $e) {
                $errors[] = $e->getMessage();

                return null;
            }

            if ($risolta['avviso'] !== null) {
                $this->addFlash('news_warn', $risolta['avviso']);
            }

            unset($risolta['avviso']);
            $item = array_merge($item, $risolta);
        }

        // Passando da un file caricato a un'immagine già sul server (o a un
        // altro file), la vecchia conversione non serve più a nessuno: sarebbe
        // un orfano che nessuno andrebbe mai a cercare. Si cancella solo se
        // stava sotto /uploads/news/, cioè se l'aveva scritta questo pannello.
        if ($precedente !== null
            && $precedente !== $item['imageCard']
            && str_starts_with($precedente, '/uploads/news/')) {
            $this->cover->remove($id);
        }

        $this->store->save($item);

        return $item;
    }
}
