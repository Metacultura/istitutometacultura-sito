#!/usr/bin/env bash
# =============================================================================
# ricognizione-server.sh – HyperEdit Web, fase 1
#
# Raccoglie le informazioni sul server necessarie a progettare l'editor.
# Lo script è IN SOLA LETTURA: non installa, non modifica e non cancella nulla,
# non richiede privilegi di amministratore e non stampa password o file .env.
#
# Uso (sul server, con l'utente proprietario del sito):
#   bash ricognizione-server.sh [CARTELLA_DEL_SITO]
#
# CARTELLA_DEL_SITO predefinita: /home/ame/htdocs/nc.istitutometacultura.org
# Il risultato viene salvato in ~/ricognizione-AAAAMMGG-HHMM.txt
#
# Documentazione: docs/infrastruttura/ricognizione-server.md
# =============================================================================

set -u

SITO="${1:-/home/ame/htdocs/nc.istitutometacultura.org}"
OUT="$HOME/ricognizione-$(date +%Y%m%d-%H%M).txt"

sezione() { printf '\n==================== %s ====================\n' "$1"; }
cmd() {
    # Esegue un comando mostrando prima la riga di comando; gli errori non
    # interrompono lo script (un comando assente è già un'informazione).
    printf '\n$ %s\n' "$*"
    "$@" 2>&1 || printf '(comando non riuscito o non disponibile, codice %s)\n' "$?"
}
esiste() { command -v "$1" >/dev/null 2>&1; }

{
sezione "DATA E UTENTE"
cmd date -Is
cmd whoami

sezione "SISTEMA OPERATIVO E RISORSE"
cmd cat /etc/os-release
cmd uname -srm
cmd nproc
cmd free -h
cmd df -h /home

sezione "PANNELLO DI CONTROLLO"
# Il percorso /home/<utente>/htdocs/<dominio> è tipico di CloudPanel.
if esiste clpctl; then cmd clpctl --version; else echo "clpctl non presente"; fi
[ -d /home/clp ] && echo "Cartella /home/clp presente (indizio di CloudPanel)" || echo "Cartella /home/clp assente"

sezione "WEB SERVER"
esiste nginx   && cmd nginx -v
esiste apache2 && cmd apache2 -v
esiste httpd   && cmd httpd -v
cmd systemctl list-units --type=service --state=running --no-pager --plain

sezione "PHP"
cmd php -v
cmd php -m
cmd ls /etc/php/
cmd php -r 'echo "memory_limit=", ini_get("memory_limit"), "\nupload_max_filesize=", ini_get("upload_max_filesize"), "\npost_max_size=", ini_get("post_max_size"), "\nmax_execution_time=", ini_get("max_execution_time"), "\n";'
esiste composer && cmd composer --version

sezione "SUPPORTO AVIF"
cmd php -r 'echo "GD imageavif: ", (function_exists("imageavif") ? "si" : "no"), "\n";'
cmd php -r 'if (class_exists("Imagick")) { echo "Imagick AVIF: ", (count(Imagick::queryFormats("AVIF")) ? "si" : "no"), "\n"; } else { echo "Imagick non installato\n"; }'
cmd php -r 'echo "estensione vips: ", (extension_loaded("vips") ? "si" : "no"), "\n";'
if esiste magick; then cmd sh -c 'magick -list format | grep -i avif'; fi
if esiste convert; then cmd sh -c 'convert -list format | grep -i avif'; fi
esiste vips     && cmd vips --version
esiste heif-enc && cmd heif-enc --version
if esiste ffmpeg; then cmd sh -c 'ffmpeg -hide_banner -encoders | grep -Ei "av1|aom|svt"'; else echo "ffmpeg non presente"; fi

sezione "DATABASE"
esiste mysql   && cmd mysql --version
esiste mariadb && cmd mariadb --version
esiste psql    && cmd psql --version
esiste sqlite3 && cmd sqlite3 --version
cmd php -r 'echo "pdo_sqlite: ", (extension_loaded("pdo_sqlite") ? "si" : "no"), "\npdo_mysql: ", (extension_loaded("pdo_mysql") ? "si" : "no"), "\npdo_pgsql: ", (extension_loaded("pdo_pgsql") ? "si" : "no"), "\n";'

sezione "GIT"
esiste git && cmd git --version

sezione "ALTRI SITI SUL SERVER"
cmd sh -c 'ls -d /home/*/htdocs/* 2>/dev/null'

sezione "CHIAVI SSH AUTORIZZATE (solo impronte, nessuna chiave)"
if [ -f "$HOME/.ssh/authorized_keys" ]; then
    cmd ssh-keygen -lf "$HOME/.ssh/authorized_keys"
else
    echo "Nessun file ~/.ssh/authorized_keys per l'utente $(whoami)"
fi

sezione "SITO: $SITO"
if [ -d "$SITO" ]; then
    cd "$SITO" || exit 1
    cmd ls -la
    echo; echo "--- Git ---"
    if [ -d .git ]; then
        cmd git -C "$SITO" log -1 --format='%h %ci %an %s'
        cmd git -C "$SITO" remote -v
        cmd git -C "$SITO" branch --show-current
    else
        echo "Il sito NON è un repository Git"
    fi
    echo; echo "--- composer.json ---"
    cmd cat composer.json
    echo; echo "--- Versione di Symfony installata (da composer.lock) ---"
    cmd sh -c 'grep -A1 "\"name\": \"symfony/framework-bundle\"" composer.lock'
    echo; echo "--- Pagine ---"
    cmd sh -c 'ls -la templates/pages | head -n 60'
    cmd sh -c 'ls templates/pages | wc -l'
    echo; echo "--- PageController.php ---"
    cmd cat src/Controller/PageController.php
    echo; echo "--- navbar.html.twig ---"
    cmd cat templates/Base/navbar.html.twig
    echo; echo "--- Esempi di pagine (primi 3000 caratteri di due file) ---"
    for f in $(ls templates/pages/*.twig 2>/dev/null | head -n 2); do
        printf '\n### %s\n' "$f"
        head -c 3000 "$f"; echo
    done
    echo; echo "--- Struttura templates e immagini ---"
    cmd sh -c 'find templates -maxdepth 2 -type d'
    cmd sh -c 'ls public/img | wc -l'
    cmd du -sh public/img
else
    echo "Cartella del sito non trovata: indicare il percorso corretto come primo argomento."
fi

sezione "FINE"
echo "Nessun file .env, password o chiave privata è stato letto da questo script."
} > "$OUT" 2>&1

echo "Ricognizione completata. Risultato salvato in: $OUT"
echo "Prima di condividerlo, scorrerlo e oscurare eventuali dati riservati."
