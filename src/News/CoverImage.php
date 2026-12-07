<?php

namespace App\News;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/**
 * L'immagine di copertina di una notizia. UNA sola, non due.
 *
 * <id>-card.avif, larga al massimo 640px: si vede a ~260px nell'elenco della
 * home e dell'archivio, quindi 640 la copre anche sugli schermi a doppia
 * densità. Fino al 22 set 2026 se ne scriveva anche una <id>-full.avif da
 * 1400px per la pagina della notizia — poi la copertina è stata tolta da quella
 * pagina (`templates/news/show.html.twig`), quindi la copia grande non la
 * guardava più nessuno. Su un originale più stretto di 640px i due file erano
 * per giunta **identici byte per byte**: la notizia di settembre 2026 ne aveva
 * due da 36.815 byte l'uno.
 *
 * Due strade per avere una copertina, e la seconda non produce alcun file:
 * `store()` converte un'immagine caricata, `resolveExisting()` accetta
 * l'indirizzo di un'immagine GIÀ sul server e si limita a verificarla.
 *
 * AVIF perché è il formato di tutte le altre immagini del sito (vedi CLAUDE.md,
 * "Immagini AVIF"), ma per questa via NON valgono le quattro trappole annotate
 * là: quelle riguardano ffmpeg e avifenc da riga di comando. Qui la conversione
 * la fa GD, che su questo PHP 8.5 ha il supporto AVIF compilato (verificato
 * 2026-09-05, 0,34 s per un 1400x900) e gestisce la trasparenza per conto suo.
 * Nessun processo esterno, nessun file temporaneo da ripulire.
 */
final class CoverImage
{
    private const CARD_WIDTH = 640;
    private const QUALITY = 58;   // scala 0-100 di GD; il default -1 vale 30, troppo basso per una foto
    private const SPEED = 6;      // compromesso di libaom fra tempo di codifica e peso del file

    /** Oltre questa larghezza un'immagine già sul server è sprecata per l'elenco: lo si segnala, non lo si impedisce. */
    private const LARGHEZZA_CONSIGLIATA = 900;

    /** Quello che il browser dichiara non conta: il tipo si rilegge dai byte. */
    private const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

    private readonly string $publicDir;

    public function __construct(#[Autowire('%kernel.project_dir%')] string $projectDir)
    {
        $this->publicDir = $projectDir . '/public';
    }

    /**
     * @return array{imageCard: string, imageWidth: int, imageHeight: int} percorso pubblico
     *         (da usare così com'è in un src) e misure del file scritto: servono a
     *         scrivere width/height nell'<img>, cioè a non far saltare il testo
     *         mentre l'immagine arriva
     *
     * @throws \RuntimeException con un messaggio già in italiano, mostrabile all'utente
     */
    public function store(UploadedFile $file, string $id): array
    {
        $path = $file->getPathname();
        $info = @getimagesize($path);

        if ($info === false || !in_array($info['mime'], self::ALLOWED, true)) {
            throw new \RuntimeException('Il file non è un\'immagine in un formato riconosciuto (JPEG, PNG, WebP, AVIF o GIF).');
        }

        $source = @imagecreatefromstring((string) file_get_contents($path));
        if ($source === false) {
            throw new \RuntimeException('L\'immagine è illeggibile: potrebbe essersi corrotta durante il caricamento.');
        }

        $source = $this->applyExifRotation($source, $path, $info['mime']);

        $dir = $this->publicDir . '/uploads/news';
        if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
            imagedestroy($source);
            throw new \RuntimeException('Non riesco a scrivere in public/uploads/news.');
        }

        try {
            $size = $this->write($source, $dir . '/' . $id . '-card.avif', self::CARD_WIDTH);
        } finally {
            imagedestroy($source);
        }

        // Una copertina sostituita su una notizia nata prima del 22 set 2026 si
        // lascerebbe dietro la vecchia copia grande, che nessuno cancellerebbe più.
        $vecchia = $dir . '/' . $id . '-full.avif';
        if (is_file($vecchia)) {
            unlink($vecchia);
        }

        return [
            'imageCard' => '/uploads/news/' . $id . '-card.avif',
            'imageWidth' => $size[0],
            'imageHeight' => $size[1],
        ];
    }

    /**
     * Cancella i file di copertina di una notizia eliminata: se non ci sono, non
     * è un errore. Il suffisso `-full` resta nell'elenco per le notizie nate
     * prima del 22 set 2026, che quella copia ce l'hanno ancora.
     */
    public function remove(string $id): void
    {
        foreach (['-full.avif', '-card.avif'] as $suffix) {
            $file = $this->publicDir . '/uploads/news/' . $id . $suffix;
            if (is_file($file)) {
                unlink($file);
            }
        }
    }

    /**
     * L'altra strada: l'immagine è GIÀ sul server e si incolla il suo indirizzo.
     * Non scrive niente e non converte niente — verifica e basta, e restituisce
     * le misure che servono all'<img>.
     *
     * Accetta sia un percorso dalla radice (`/img/nome.avif`) sia un indirizzo
     * completo sul dominio di questo sito, che viene ridotto al percorso: un
     * indirizzo assoluto resterebbe legato al nome del dominio, e questo sito ha
     * già cambiato host una volta (se.istitutometacultura.org ->
     * istitutometacultura.org, set 2026).
     *
     * Domini altrui rifiutati di proposito: il campo serve a riusare ciò che è
     * già qui, non a puntare a immagini di terzi, che possono sparire o cambiare
     * sotto i piedi e fanno arrivare al visitatore una richiesta verso un altro
     * server.
     *
     * @param string $host l'host della richiesta in corso: così "il nostro
     *                     dominio" non è una costante da aggiornare a mano
     *
     * @return array{imageCard: string, imageWidth: int, imageHeight: int, avviso: ?string}
     *
     * @throws \RuntimeException con un messaggio già in italiano, mostrabile all'utente
     */
    public function resolveExisting(string $input, string $host): array
    {
        $url = trim($input);

        if (preg_match('#^https?://#i', $url)) {
            $parti = parse_url($url);
            $suo = strtolower(preg_replace('/^www\./i', '', (string) ($parti['host'] ?? '')));
            $nostro = strtolower(preg_replace('/^www\./i', '', $host));

            if ($suo === '' || $suo !== $nostro) {
                throw new \RuntimeException(sprintf(
                    'L\'indirizzo punta a un altro sito (%s). Qui vanno solo immagini già caricate su %s, oppure un percorso come /img/nome.avif.',
                    $parti['host'] ?? '?',
                    $host
                ));
            }

            $url = $parti['path'] ?? '';
        }

        // La query (?v=…) e l'ancora non fanno parte del file.
        $url = preg_replace('/[?#].*$/', '', $url);

        if ($url === '' || !str_starts_with($url, '/')) {
            throw new \RuntimeException('L\'indirizzo deve cominciare con "/" — per esempio /img/nome.avif — oppure essere un indirizzo completo di questo sito.');
        }

        // Il percorso arriva dal modulo: va trattato come ostile. Il confronto
        // vero è fatto più sotto su realpath(), questo scarta solo i casi ovvi.
        if (str_contains($url, '..') || str_contains($url, "\0")) {
            throw new \RuntimeException('L\'indirizzo contiene caratteri non ammessi.');
        }

        // Sul disco serve il percorso decodificato (%20, accenti); nell'attributo
        // src va invece conservato com'è stato incollato, o il browser non lo
        // ritroverebbe.
        $suDisco = realpath($this->publicDir . rawurldecode($url));
        $radice = realpath($this->publicDir);

        if ($suDisco === false || $radice === false || !str_starts_with($suDisco, $radice . DIRECTORY_SEPARATOR)) {
            throw new \RuntimeException(sprintf('Non trovo nessun file all\'indirizzo %s. Controlla il percorso.', $url));
        }

        $info = @getimagesize($suDisco);

        if ($info === false || !in_array($info['mime'], self::ALLOWED, true)) {
            throw new \RuntimeException('Quel file c\'è, ma non è un\'immagine in un formato riconosciuto (JPEG, PNG, WebP, AVIF o GIF).');
        }

        $avviso = null;
        if ($info[0] > self::LARGHEZZA_CONSIGLIATA) {
            $avviso = sprintf(
                'L\'immagine è larga %dpx e nell\'elenco si vede a ~260px: la sto usando così com\'è, senza ridimensionarla, quindi il visitatore la scarica tutta (%s). Se pesa, caricala col campo qui sopra e la riduco io.',
                $info[0],
                $this->pesoLeggibile(filesize($suDisco) ?: 0)
            );
        }

        return [
            'imageCard' => $url,
            'imageWidth' => $info[0],
            'imageHeight' => $info[1],
            'avviso' => $avviso,
        ];
    }

    private function pesoLeggibile(int $byte): string
    {
        return $byte >= 1048576
            ? sprintf('%.1f MB', $byte / 1048576)
            : sprintf('%d KB', (int) round($byte / 1024));
    }

    /**
     * Rimpicciolisce e scrive. Non ingrandisce mai: un'immagine più stretta del
     * limite resta com'è, così una copertina piccola non viene sgranata.
     *
     * @return array{0: int, 1: int} le misure effettive del file scritto
     */
    private function write(\GdImage $source, string $target, int $maxWidth): array
    {
        $w = imagesx($source);
        $h = imagesy($source);

        if ($w > $maxWidth) {
            $newW = $maxWidth;
            $newH = (int) max(1, round($h * $maxWidth / $w));
            $resized = imagecreatetruecolor($newW, $newH);
            // Nell'ordine: niente fusione col nero di fondo, e alpha da salvare.
            // Invertirli fa uscire i PNG trasparenti con il fondo nero.
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            imagecopyresampled($resized, $source, 0, 0, 0, 0, $newW, $newH, $w, $h);
        } else {
            $resized = $source;
        }

        $outW = imagesx($resized);
        $outH = imagesy($resized);

        imagesavealpha($resized, true);
        $ok = imageavif($resized, $target, self::QUALITY, self::SPEED);

        if ($resized !== $source) {
            imagedestroy($resized);
        }

        if (!$ok) {
            throw new \RuntimeException('La conversione in AVIF non è riuscita.');
        }

        // Come per il JSON: umask 0 lascerebbe 666 su un file servito da nginx.
        chmod($target, 0644);

        return [$outW, $outH];
    }

    /**
     * Le foto scattate col telefono sono quasi sempre orizzontali nei pixel e
     * raddrizzate da un campo EXIF. Senza questo passaggio i ritratti finiscono
     * coricati, perché l'AVIF che scriviamo quel campo non ce l'ha.
     */
    private function applyExifRotation(\GdImage $image, string $path, string $mime): \GdImage
    {
        if ($mime !== 'image/jpeg' || !function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($path);
        $orientation = (int) ($exif['Orientation'] ?? 0);

        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $image;
        }

        $rotated = imagerotate($image, $angle, 0);
        if ($rotated === false) {
            return $image;
        }

        imagedestroy($image);
        imagesavealpha($rotated, true);

        return $rotated;
    }
}
