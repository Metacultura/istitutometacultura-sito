<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * The maps behind the editor.
 *
 * The editor is a static app under public/mappa/. These are the two things it
 * cannot do on its own: list the maps the site holds, and write one back to
 * public/sitemap/<name>.json, which is what the pages load.
 *
 * Access: the routes deliberately sit under /mappa/, because nginx protects that
 * prefix with its own basic auth (location ^~ /mappa/, htpasswd mappa-editor).
 * Keep them under that prefix or they become public when the site-wide preview
 * password is lifted.
 */
final class SitemapController extends AbstractController
{
    /** Room for a very large map, but not for an accidental upload. */
    private const MAX_BYTES = 4194304;

    /** A map with more nodes than this is a runaway, not an edit. */
    private const MAX_NODES = 5000;

    private const KEEP_BACKUPS = 20;

    private const NAME = '[a-z0-9][a-z0-9-]{0,63}';

    #[Route('/mappa/maps', name: 'app_sitemap_list', methods: ['GET'])]
    public function list(): Response
    {
        $maps = [];
        foreach (glob($this->dir().'/*.json') ?: [] as $file) {
            $name = basename($file, '.json');
            if (!preg_match('/^'.self::NAME.'$/', $name)) {
                continue;
            }
            $text = (string) file_get_contents($file);
            $doc = json_decode($text, true);
            $maps[] = [
                'name' => $name,
                // The hash is what the editor sends back when saving, so a write
                // can be refused if the file changed in the meantime.
                'hash' => hash('sha256', $text),
                'bytes' => \strlen($text),
                'nodes' => \is_array($doc['roots'] ?? null) ? $this->countNodes($doc['roots']) : 0,
                'title' => \is_string($doc['title'] ?? null) ? $doc['title'] : null,
                'modified' => date(\DATE_ATOM, (int) filemtime($file)),
            ];
        }
        usort($maps, static fn (array $a, array $b) => strcmp($a['name'], $b['name']));

        return new JsonResponse(['maps' => $maps]);
    }

    /**
     * Read a map for the editor.
     *
     * The editor cannot simply fetch /sitemap/<name>.json: that path is behind
     * the site's own basic auth realm, and a background request to a second
     * realm has no way to ask for credentials - it just fails. Served from under
     * /mappa/, it is the same realm the editor itself was opened with. The hash
     * comes with it, so a later save knows exactly what it started from.
     */
    #[Route('/mappa/map/{name}', name: 'app_sitemap_read', methods: ['GET'], requirements: ['name' => self::NAME])]
    public function read(string $name): Response
    {
        $file = $this->dir().'/'.$name.'.json';
        if (!is_file($file)) {
            return $this->error(\sprintf('"%s" non esiste.', $name), 404);
        }
        $text = (string) file_get_contents($file);
        $doc = json_decode($text, true);
        if (!\is_array($doc)) {
            return $this->error(\sprintf('"%s" non è un JSON valido.', $name), 422);
        }

        return new JsonResponse([
            'name' => $name,
            'hash' => hash('sha256', $text),
            'doc' => $doc,
        ]);
    }

    #[Route('/mappa/save', name: 'app_sitemap_save', methods: ['POST'])]
    #[Route('/mappa/save/{name}', name: 'app_sitemap_save_named', methods: ['POST'], requirements: ['name' => self::NAME])]
    public function save(Request $request, string $name = 'sitemap'): Response
    {
        if ($refusal = $this->refuse($request)) {
            return $refusal;
        }

        $body = $request->getContent();
        if ('' === $body) {
            return $this->error('Nessun contenuto.', 400);
        }
        if (\strlen($body) > self::MAX_BYTES) {
            return $this->error('Mappa troppo grande.', 413);
        }

        try {
            $doc = json_decode($body, true, 64, \JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            return $this->error('JSON non valido: '.$e->getMessage(), 400);
        }
        if (!\is_array($doc) || !isset($doc['roots']) || !\is_array($doc['roots']) || [] === $doc['roots']) {
            return $this->error('La mappa non ha radici.', 422);
        }
        $nodes = $this->countNodes($doc['roots']);
        if (0 === $nodes) {
            return $this->error('La mappa è vuota.', 422);
        }
        if ($nodes > self::MAX_NODES) {
            return $this->error(\sprintf('Troppi nodi (%d).', $nodes), 422);
        }

        $dir = $this->dir();
        $target = $dir.'/'.$name.'.json';
        if (!is_dir($dir) && !@mkdir($dir, 0755, true)) {
            return $this->error('Cartella public/sitemap non creabile.', 500);
        }

        $previous = is_file($target) ? (string) file_get_contents($target) : null;
        $force = 'force' === $request->headers->get('X-Overwrite');
        if (!$force) {
            // The editor sends the hash of the version it started from. Anything
            // else means writing over a map it has not seen - most likely a map
            // opened from elsewhere about to land on top of a published one.
            $baseline = (string) $request->headers->get('X-Baseline', '');
            $current = null === $previous ? 'new' : hash('sha256', $previous);
            if ($baseline !== $current) {
                return new JsonResponse([
                    'ok' => false,
                    'conflict' => true,
                    'name' => $name,
                    'hash' => $current,
                    'error' => null === $previous
                        ? \sprintf('"%s" non esiste ancora.', $name)
                        : \sprintf('"%s" sul sito è diversa da quella che hai aperto.', $name),
                ], 409);
            }
        }

        // Pretty-printed, so the file stays readable and diffable in git.
        $text = json_encode($doc, \JSON_PRETTY_PRINT | \JSON_UNESCAPED_SLASHES | \JSON_UNESCAPED_UNICODE)."\n";
        if (null !== $previous && $previous === $text) {
            return new JsonResponse([
                'ok' => true,
                'name' => $name,
                'nodes' => $nodes,
                'unchanged' => true,
                'hash' => hash('sha256', $text),
            ]);
        }
        if (null !== $previous) {
            $backups = $dir.'/backups';
            if (is_dir($backups) || @mkdir($backups, 0755, true)) {
                @file_put_contents($backups.'/'.$name.'-'.date('Ymd-His').'.json', $previous);
                $this->pruneBackups($backups, $name);
            }
        }

        // Write beside the target and rename, so a reader never sees half a file.
        $temp = $target.'.'.bin2hex(random_bytes(4)).'.tmp';
        if (false === @file_put_contents($temp, $text) || !@rename($temp, $target)) {
            @unlink($temp);

            return $this->error('Scrittura non riuscita: controlla i permessi di public/sitemap.', 500);
        }
        @chmod($target, 0644);

        return new JsonResponse([
            'ok' => true,
            'name' => $name,
            'nodes' => $nodes,
            'bytes' => \strlen($text),
            'links' => \is_array($doc['links'] ?? null) ? \count($doc['links']) : 0,
            'hash' => hash('sha256', $text),
            'savedAt' => date(\DATE_ATOM),
        ]);
    }

    #[Route('/mappa/rename/{name}', name: 'app_sitemap_rename', methods: ['POST'], requirements: ['name' => self::NAME])]
    public function rename(Request $request, string $name): Response
    {
        if ($refusal = $this->refuse($request)) {
            return $refusal;
        }
        $payload = json_decode($request->getContent(), true);
        $to = \is_array($payload) && \is_string($payload['to'] ?? null) ? $payload['to'] : '';
        if (!preg_match('/^'.self::NAME.'$/', $to)) {
            return $this->error('Nome non valido: lettere minuscole, numeri e trattini.', 422);
        }
        if ($to === $name) {
            return new JsonResponse(['ok' => true, 'name' => $name, 'unchanged' => true]);
        }

        $from = $this->dir().'/'.$name.'.json';
        if (!is_file($from)) {
            return $this->error(\sprintf('"%s" non esiste.', $name), 404);
        }
        if ($conflict = $this->conflict($request, $from, $name)) {
            return $conflict;
        }
        $target = $this->dir().'/'.$to.'.json';
        if (is_file($target) && 'force' !== $request->headers->get('X-Overwrite')) {
            return new JsonResponse([
                'ok' => false,
                'conflict' => true,
                'name' => $to,
                'error' => \sprintf('"%s" esiste già.', $to),
            ], 409);
        }
        if (!@rename($from, $target)) {
            return $this->error('Rinomina non riuscita: controlla i permessi.', 500);
        }
        // The history belongs to the map, not to the name it used to have.
        foreach (glob($this->dir().'/backups/'.$name.'-*.json') ?: [] as $backup) {
            @rename($backup, \dirname($backup).'/'.$to.'-'.substr(basename($backup), \strlen($name) + 1));
        }

        return new JsonResponse([
            'ok' => true,
            'name' => $to,
            'from' => $name,
            'hash' => hash('sha256', (string) file_get_contents($target)),
        ]);
    }

    #[Route('/mappa/delete/{name}', name: 'app_sitemap_delete', methods: ['POST'], requirements: ['name' => self::NAME])]
    public function delete(Request $request, string $name): Response
    {
        if ($refusal = $this->refuse($request)) {
            return $refusal;
        }
        $file = $this->dir().'/'.$name.'.json';
        if (!is_file($file)) {
            return $this->error(\sprintf('"%s" non esiste.', $name), 404);
        }
        if ($conflict = $this->conflict($request, $file, $name)) {
            return $conflict;
        }

        // Never delete without a copy: this is the one action with nothing left
        // to undo it.
        $text = (string) file_get_contents($file);
        $backups = $this->dir().'/backups';
        if (is_dir($backups) || @mkdir($backups, 0755, true)) {
            @file_put_contents($backups.'/'.$name.'-'.date('Ymd-His').'-eliminata.json', $text);
        }
        if (!@unlink($file)) {
            return $this->error('Eliminazione non riuscita: controlla i permessi.', 500);
        }

        return new JsonResponse(['ok' => true, 'name' => $name, 'deleted' => true]);
    }

    /** The two checks every write shares. */
    private function refuse(Request $request): ?JsonResponse
    {
        // Basic auth cannot tell a real request from one a third-party page made
        // with the browser's cached credentials. A custom header can: the browser
        // refuses to send it cross-origin without a successful preflight, and
        // nothing here answers preflights.
        if ($request->headers->get('X-Requested-With') !== 'markmap-editor') {
            return $this->error('Richiesta non riconosciuta.', 403);
        }
        $site = $request->headers->get('Sec-Fetch-Site');
        if (null !== $site && 'same-origin' !== $site) {
            return $this->error('Richiesta da un\'altra origine.', 403);
        }

        return null;
    }

    /**
     * Refuse to touch a map that is not the version the caller loaded.
     *
     * Renaming and deleting deserve this as much as saving does: doing either to
     * a map someone else has since changed is the same mistake.
     */
    private function conflict(Request $request, string $file, string $name): ?JsonResponse
    {
        if ('force' === $request->headers->get('X-Overwrite')) {
            return null;
        }
        $current = hash('sha256', (string) file_get_contents($file));
        if ((string) $request->headers->get('X-Baseline', '') === $current) {
            return null;
        }

        return new JsonResponse([
            'ok' => false,
            'conflict' => true,
            'name' => $name,
            'hash' => $current,
            'error' => \sprintf('"%s" sul sito è diversa da quella che hai aperto.', $name),
        ], 409);
    }

    private function dir(): string
    {
        return $this->getParameter('kernel.project_dir').'/public/sitemap';
    }

    private function countNodes(array $nodes): int
    {
        $total = 0;
        foreach ($nodes as $node) {
            if (!\is_array($node)) {
                continue;
            }
            ++$total;
            if (\is_array($node['children'] ?? null)) {
                $total += $this->countNodes($node['children']);
            }
        }

        return $total;
    }

    /** Keep the recent history of each map and no more; this runs on a live site. */
    private function pruneBackups(string $dir, string $name): void
    {
        $files = glob($dir.'/'.$name.'-*.json') ?: [];
        if (\count($files) <= self::KEEP_BACKUPS) {
            return;
        }
        sort($files);
        foreach (\array_slice($files, 0, \count($files) - self::KEEP_BACKUPS) as $old) {
            @unlink($old);
        }
    }

    private function error(string $message, int $status): JsonResponse
    {
        return new JsonResponse(['ok' => false, 'error' => $message], $status);
    }
}
