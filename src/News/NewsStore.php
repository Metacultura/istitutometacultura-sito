<?php

namespace App\News;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\String\Slugger\AsciiSlugger;

/**
 * Archivio delle news: un file JSON per notizia sotto data/news/, nessun database.
 *
 * PERCHÉ NON UN DATABASE. Le notizie sono poche, le scrive una persona sola, non
 * si interrogano né si incrociano con altro: una riga di SQL non servirebbe mai.
 * Un file JSON per notizia invece si copia con `cp -r`, si legge a occhio, entra
 * in un backup senza dump, si porta su un altro server insieme al resto del sito
 * e non chiede né credenziali né migrazioni. Su questa macchina MariaDB gira ma
 * non ha alcun database creato e Doctrine è configurato ma inutilizzato: aprire
 * quella strada per una decina di record avrebbe aggiunto un'entità, una
 * migrazione, un utente di database e un backup in più da ricordare.
 *
 * Se un giorno le notizie diventassero centinaia con ricerca e categorie, il
 * passaggio a un database sarebbe meccanico: la forma del record qui sotto è già
 * quella di una tabella, e questa classe è l'unico punto da riscrivere.
 *
 * Un file per notizia, e non un unico elenco, per una ragione precisa: due
 * salvataggi ravvicinati non possono sovrascriversi a vicenda, e cancellare una
 * notizia è cancellare un file.
 *
 * FORMA DEL RECORD (data/news/<id>.json):
 *   id        "20260905-143012-titolo-della-notizia"  — irripetibile, ordina da solo
 *   slug      "titolo-della-notizia"                  — l'URL, /news/<slug>
 *   title     il titolo
 *   date      "2026-09-05"    data di pubblicazione, quella che si vede
 *   imageCard percorso della copertina, o null. O la conversione scritta dal
 *             pannello ("/uploads/news/<id>-card.avif") o un'immagine già sul
 *             server usata dov'è ("/img/nome.avif") — vedi CoverImage.
 *   image     SOLO nelle notizie di prima del 22 set 2026: la copia grande, che
 *             non viene più né prodotta né mostrata. Non si riscrive.
 *   imageAlt  testo alternativo dell'immagine
 *   excerpt   l'estratto per la home
 *   html      il corpo della notizia, HTML
 *   updatedAt data e ora dell'ultima modifica, ISO 8601
 */
final class NewsStore
{
    private readonly string $dir;

    public function __construct(#[Autowire('%kernel.project_dir%')] string $projectDir)
    {
        $this->dir = $projectDir . '/data/news';
    }

    /** Tutte le notizie, dalla più recente alla più vecchia. */
    public function all(): array
    {
        $items = [];
        foreach (glob($this->dir . '/*.json') ?: [] as $file) {
            $data = json_decode((string) file_get_contents($file), true);
            if (is_array($data) && isset($data['id'], $data['slug'])) {
                $items[] = $this->decorate($data);
            }
        }

        // Prima la data di pubblicazione (è quella che il lettore vede); a parità
        // di data decide l'id, che comincia con l'istante di creazione.
        usort($items, static function (array $a, array $b): int {
            return [$b['date'] ?? '', $b['id']] <=> [$a['date'] ?? '', $a['id']];
        });

        return $items;
    }

    /** Le ultime $limit notizie — quelle che compaiono in home. */
    public function latest(int $limit): array
    {
        return array_slice($this->all(), 0, $limit);
    }

    public function find(string $id): ?array
    {
        $file = $this->fileFor($id);

        if ($file === null || !is_file($file)) {
            return null;
        }

        $data = json_decode((string) file_get_contents($file), true);

        return is_array($data) ? $this->decorate($data) : null;
    }

    public function findBySlug(string $slug): ?array
    {
        foreach ($this->all() as $item) {
            if ($item['slug'] === $slug) {
                return $item;
            }
        }

        return null;
    }

    /**
     * Scrittura atomica: prima un file temporaneo, poi rename. Se PHP muore a
     * metà si perde il temporaneo, non la notizia che c'era prima.
     */
    public function save(array $item): void
    {
        if (!is_dir($this->dir) && !mkdir($this->dir, 0775, true) && !is_dir($this->dir)) {
            throw new \RuntimeException(sprintf('Non riesco a creare %s', $this->dir));
        }

        $file = $this->fileFor($item['id']);
        if ($file === null) {
            throw new \InvalidArgumentException('id della notizia non valido');
        }

        $item['updatedAt'] = (new \DateTimeImmutable())->format(\DateTimeInterface::ATOM);

        $tmp = $file . '.tmp';
        file_put_contents($tmp, json_encode($item, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        // PHP-FPM gira con umask 0, quindi senza questo il file nasce 666.
        chmod($tmp, 0644);
        rename($tmp, $file);
    }

    public function delete(string $id): bool
    {
        $file = $this->fileFor($id);

        return $file !== null && is_file($file) && unlink($file);
    }

    /**
     * L'id porta con sé l'istante di creazione, così ordina da solo e due
     * notizie con lo stesso titolo non si sovrascrivono.
     */
    public function newId(string $slug): string
    {
        return (new \DateTimeImmutable())->format('Ymd-His') . '-' . $slug;
    }

    public function slugify(string $text): string
    {
        $slug = (new AsciiSlugger('it'))->slug($text)->lower()->toString();
        $slug = trim(preg_replace('/-+/', '-', $slug) ?? '', '-');

        // Un titolo di soli caratteri non latini lascerebbe lo slug vuoto.
        return $slug !== '' ? substr($slug, 0, 80) : 'notizia';
    }

    /** Aggiunge -2, -3… se lo slug è già di un'altra notizia: l'URL deve essere unico. */
    public function uniqueSlug(string $slug, ?string $exceptId = null): string
    {
        $taken = [];
        foreach ($this->all() as $item) {
            if ($item['id'] !== $exceptId) {
                $taken[$item['slug']] = true;
            }
        }

        if (!isset($taken[$slug])) {
            return $slug;
        }

        for ($n = 2; isset($taken[$slug . '-' . $n]); ++$n) {
        }

        return $slug . '-' . $n;
    }

    /**
     * Estratto ricavato dal corpo della notizia, così chi scrive non deve
     * compilare un campo in più. Taglia sull'ultimo spazio per non troncare
     * una parola a metà.
     */
    public function makeExcerpt(string $html, int $length = 220): string
    {
        // Uno spazio prima di ogni tag, altrimenti `</p><p>` salda l'ultima
        // parola di un paragrafo con la prima del successivo ("allievi.Le
        // domande") e l'estratto esce con una parola inventata.
        $text = html_entity_decode(strip_tags(str_replace('<', ' <', $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = trim(preg_replace('/\s+/u', ' ', $text) ?? '');

        if ($text === '' || mb_strlen($text) <= $length) {
            return $text;
        }

        $cut = mb_substr($text, 0, $length);
        $lastSpace = mb_strrpos($cut, ' ');

        return rtrim($lastSpace !== false ? mb_substr($cut, 0, $lastSpace) : $cut, " ,;:.–-") . '…';
    }

    /**
     * "2026-09-05" -> "5 settembre 2026". Fatto a mano e non con IntlDateFormatter
     * perché twig/intl-extra non è installato e non vale una dipendenza in più
     * per dodici parole; `strftime` è rimosso da PHP 8.1 e i nomi di mese di
     * `date()` sono solo in inglese.
     */
    private function decorate(array $item): array
    {
        static $mesi = [
            1 => 'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
            'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
        ];

        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', (string) ($item['date'] ?? ''));
        $item['dateLabel'] = $date === false
            ? (string) ($item['date'] ?? '')
            : sprintf('%d %s %d', (int) $date->format('j'), $mesi[(int) $date->format('n')], (int) $date->format('Y'));

        return $item;
    }

    /**
     * Il nome del file non deve mai poter uscire da data/news/: l'id arriva
     * dall'URL della pagina di gestione, quindi lo si tratta come ostile.
     */
    private function fileFor(string $id): ?string
    {
        if (!preg_match('/^[a-z0-9-]{1,120}$/', $id)) {
            return null;
        }

        return $this->dir . '/' . $id . '.json';
    }
}
