<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Saving the site map from the editor.
 *
 * The editor is a static app under public/mappa/. This is the one thing it
 * cannot do on its own: write the map back to public/sitemap/sitemap.json,
 * which is the file every page loads.
 *
 * Access: the route deliberately sits under /mappa/, because nginx protects
 * that prefix with its own basic auth (location ^~ /mappa/, htpasswd
 * mappa-editor). Keep the route under that prefix or the endpoint becomes
 * public when the site-wide preview password is lifted.
 */
final class SitemapController extends AbstractController
{
    /** Room for a very large map, but not for an accidental upload. */
    private const MAX_BYTES = 4194304;

    /** A map with more nodes than this is a runaway, not an edit. */
    private const MAX_NODES = 5000;

    private const KEEP_BACKUPS = 20;

    #[Route('/mappa/save', name: 'app_sitemap_save', methods: ['POST'])]
    public function save(Request $request): Response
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

        $dir = $this->getParameter('kernel.project_dir').'/public/sitemap';
        $target = $dir.'/sitemap.json';
        if (!is_dir($dir) && !@mkdir($dir, 0755, true)) {
            return $this->error('Cartella public/sitemap non creabile.', 500);
        }

        // Pretty-printed, so the file stays readable and diffable in git.
        $text = json_encode($doc, \JSON_PRETTY_PRINT | \JSON_UNESCAPED_SLASHES | \JSON_UNESCAPED_UNICODE)."\n";

        $previous = is_file($target) ? file_get_contents($target) : null;
        if (null !== $previous && $previous === $text) {
            return new JsonResponse(['ok' => true, 'nodes' => $nodes, 'unchanged' => true]);
        }
        if (null !== $previous) {
            $backups = $dir.'/backups';
            if (is_dir($backups) || @mkdir($backups, 0755, true)) {
                @file_put_contents($backups.'/sitemap-'.date('Ymd-His').'.json', $previous);
                $this->pruneBackups($backups);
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
            'nodes' => $nodes,
            'bytes' => \strlen($text),
            'links' => \is_array($doc['links'] ?? null) ? \count($doc['links']) : 0,
            'savedAt' => date(\DATE_ATOM),
        ]);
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

    /** Keep the recent history and no more; this runs on a live site. */
    private function pruneBackups(string $dir): void
    {
        $files = glob($dir.'/sitemap-*.json') ?: [];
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
