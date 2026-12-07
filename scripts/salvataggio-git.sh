#!/usr/bin/env bash
# =============================================================================
# salvataggio-git.sh — salva ogni notte su GitHub le modifiche al sito
#
# Sito:       istitutometacultura.org (server imc, utente ame)
# Repository: github.com/Metacultura/istitutometacultura-sito (privato)
# Scritto il 7 dicembre 2026.
#
# PERCHÉ ESISTE
#   HyperEdit (Mac) e i pannelli del sito (/gestione-news, /mappa/) scrivono i
#   file direttamente sul server. Nessuno fa "git commit" a mano dopo ogni
#   modifica: questo script lo fa ogni notte, così GitHub ha sempre una copia
#   aggiornata e una storia delle modifiche.
#
# COSA FA, IN ORDINE
#   1. Se non è cambiato niente e non c'è niente da inviare, esce.
#   2. Controlla che nessun file da salvare superi 50 MB.
#   3. Controlla che i file NUOVI non superino in tutto 300 MB (protegge da
#      cartelle enormi finite per sbaglio dentro public/, tipo progetto_babar).
#   4. Controlla che tra i file nuovi non ci siano nomi sospetti
#      (.env, chiavi, dump di database, archivi).
#   5. Controlla che nessun file contenga i valori segreti di .env.local
#      (APP_SECRET, NEWS_ADMIN_PASSWORD, ...). I valori non vengono mai scritti
#      nel log né a schermo: si scrive solo il NOME dell'impostazione.
#   6. Se tutto è a posto: git add -A, commit, push.
#   Se un controllo fallisce NON salva niente, scrive il motivo nel log e crea
#   il file ~/SALVATAGGIO-GIT-FALLITO.txt, che sparisce da solo al primo
#   salvataggio riuscito. Va risolto a mano: lo script non "aggiusta" nulla.
#
# USO
#   scripts/salvataggio-git.sh --prova   # solo controlli, non salva niente
#   scripts/salvataggio-git.sh           # controlli + commit + push
#
# LOG
#   ~/logs/salvataggio-git.log  (tenute le ultime ~1000 righe)
#
# CRON (utente ame, NON root):
#   47 2 * * * /home/ame/htdocs/istitutometacultura.org/scripts/salvataggio-git.sh >/dev/null 2>&1
#   Alle 2:47, lontano dai lavori notturni di CloudPanel (3:10-6:25).
# =============================================================================

set -uo pipefail

# --- Impostazioni (sovrascrivibili da variabili d'ambiente, utile per i test)
REPO="${REPO:-/home/ame/htdocs/istitutometacultura.org}"
LOG="${LOG:-/home/ame/logs/salvataggio-git.log}"
AVVISO="${AVVISO:-/home/ame/SALVATAGGIO-GIT-FALLITO.txt}"
LOCK="${LOCK:-/tmp/salvataggio-git-$(id -u).lock}"
MAX_FILE_MB=50        # GitHub rifiuta i file oltre 100 MB; teniamo margine
MAX_NUOVI_MB=300      # totale dei file nuovi in un solo salvataggio
AUTORE_NOME="Istituto MetaCultura"
AUTORE_EMAIL="info@istitutometacultura.org"

# Impostazioni di .env.local che NON sono segrete e compaiono legittimamente
# nei file (DEFAULT_URI è l'indirizzo del sito: sta in centinaia di pagine).
PUBBLICHE="APP_ENV APP_DEBUG DEFAULT_URI"

# File con i segreti da cercare (quelli che non esistono vengono saltati)
FILE_SEGRETI=".env.local .env.prod.local .env.dev.local"

export PATH=/usr/local/bin:/usr/bin:/bin
export LC_ALL=C.UTF-8

PROVA=0
[ "${1:-}" = "--prova" ] && PROVA=1

# --- Funzioni ---------------------------------------------------------------
mkdir -p "$(dirname "$LOG")"

log() {
    printf '%s %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG"
}

fallisci() {
    log "ERRORE: $*"
    if [ "$PROVA" -eq 0 ]; then
        {
            echo "Il salvataggio automatico su GitHub NON è riuscito."
            echo
            echo "Quando:   $(date '+%d/%m/%Y %H:%M')"
            echo "Motivo:   $*"
            echo "Dettagli: $LOG"
            echo
            echo "Nessun file è stato salvato né inviato. Risolto il problema,"
            echo "si può rilanciare a mano: $REPO/scripts/salvataggio-git.sh"
            echo "Questo file sparisce da solo al primo salvataggio riuscito."
        } > "$AVVISO"
    fi
    exit 1
}

# --- Un solo salvataggio alla volta -----------------------------------------
exec 9>"$LOCK"
if ! flock -n 9; then
    log "un altro salvataggio è già in corso: esco"
    exit 0
fi

# --- Log non infinito: oltre 2000 righe tiene le ultime 1000 -----------------
if [ -f "$LOG" ] && [ "$(wc -l < "$LOG")" -gt 2000 ]; then
    tail -n 1000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi

[ "$PROVA" -eq 1 ] && log "--- PROVA: solo controlli, non salvo niente ---"

cd "$REPO" 2>/dev/null || fallisci "cartella $REPO non trovata"

# --- Lo stato del repository deve essere normale -----------------------------
git rev-parse --git-dir >/dev/null 2>&1 || fallisci "$REPO non è un repository git"
[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || fallisci "non sono sul ramo main"
git rev-parse --abbrev-ref '@{u}' >/dev/null 2>&1 \
    || fallisci "il ramo main non è collegato a GitHub (manca il remote)"
for f in MERGE_HEAD rebase-merge rebase-apply CHERRY_PICK_HEAD; do
    [ -e ".git/$f" ] && fallisci "c'è un'operazione git a metà (.git/$f): va chiusa a mano"
done
[ -e .git/index.lock ] && fallisci "esiste .git/index.lock: un altro git è in corso o si è interrotto"

MODIFICHE=$(git status --porcelain 2>/dev/null)

if [ -n "$MODIFICHE" ]; then
    N=$(printf '%s\n' "$MODIFICHE" | wc -l)
    log "file cambiati da salvare: $N"

    # --- 2. Nessun file troppo grande ----------------------------------------
    GROSSI=""
    while IFS= read -r -d '' f; do
        [ -f "$f" ] || continue                     # i file cancellati non pesano
        b=$(stat -c %s -- "$f")
        if [ "$b" -gt $((MAX_FILE_MB * 1024 * 1024)) ]; then
            GROSSI+="$f ($((b / 1024 / 1024)) MB); "
        fi
    done < <(git ls-files -z -mo --exclude-standard)
    [ -n "$GROSSI" ] && fallisci "file oltre $MAX_FILE_MB MB: $GROSSI- escluderli in .gitignore o salvarli altrove"

    # --- 3. File nuovi: non troppi MB in tutto --------------------------------
    NUOVI_B=0
    while IFS= read -r -d '' f; do
        [ -f "$f" ] || continue
        NUOVI_B=$((NUOVI_B + $(stat -c %s -- "$f")))
    done < <(git ls-files -z -o --exclude-standard)
    NUOVI_MB=$((NUOVI_B / 1024 / 1024))
    log "peso dei file nuovi: $NUOVI_MB MB"
    [ "$NUOVI_MB" -gt "$MAX_NUOVI_MB" ] \
        && fallisci "i file nuovi pesano $NUOVI_MB MB (limite $MAX_NUOVI_MB): forse una cartella finita per sbaglio nel sito"

    # --- 4. Nomi di file sospetti tra i nuovi ---------------------------------
    SOSPETTI=$(git -c core.quotePath=false ls-files -o --exclude-standard \
        | grep -E '(^|/)(\.env(\.[^/]*)?|id_(rsa|ed25519|ecdsa)[^/]*|[^/]*\.(pem|key|p12|pfx|sql|sq3|sqlite|db|bak|zip|tgz|tar|gz|7z))$' \
        || true)
    [ -n "$SOSPETTI" ] && fallisci "file nuovi dal nome sospetto: $(echo $SOSPETTI) - controllarli e, se vanno salvati, fare il commit a mano"

    # --- 5. Nessun valore segreto dentro i file -------------------------------
    for fs in $FILE_SEGRETI; do
        [ -f "$fs" ] || continue
        while IFS='=' read -r k v; do
            case " $PUBBLICHE " in *" $k "*) continue ;; esac
            v=$(printf '%s' "$v" | tr -d "\"'")
            [ "${#v}" -ge 8 ] || continue
            TROVATI=$(git -c core.quotePath=false grep --untracked -lF -e "$v" </dev/null 2>/dev/null | head -5)
            [ -n "$TROVATI" ] && fallisci "il valore segreto di $k (da $fs) compare in: $(echo $TROVATI)"
        done < <(grep -E '^[A-Z_]+=' "$fs")
    done
    log "controlli superati"

    if [ "$PROVA" -eq 1 ]; then
        log "verrebbero salvati questi file (primi 30):"
        printf '%s\n' "$MODIFICHE" | head -30 | tee -a "$LOG"
        log "--- fine prova: niente è stato salvato ---"
        exit 0
    fi

    # --- 6. Commit ------------------------------------------------------------
    ELENCO=$(git -c core.quotePath=false status --porcelain | head -40 | cut -c4-)
    [ "$N" -gt 40 ] && ELENCO+=$'\n'"... e altri $((N - 40))"
    git add -A || fallisci "git add non riuscito"
    git -c user.name="$AUTORE_NOME" -c user.email="$AUTORE_EMAIL" \
        commit -q -m "Salvataggio automatico del $(date '+%d/%m/%Y'): $N file" -m "$ELENCO" \
        || fallisci "git commit non riuscito"
    log "commit fatto: $(git rev-parse --short HEAD)"
else
    log "nessun file cambiato"
    if [ "$PROVA" -eq 1 ]; then
        log "--- fine prova: niente da salvare ---"
        exit 0
    fi
fi

# --- Invio a GitHub (anche commit rimasti indietro da notti precedenti) ------
DA_INVIARE=$(git rev-list --count '@{u}..HEAD')
if [ "$DA_INVIARE" -gt 0 ]; then
    if ! OUT=$(timeout 600 git push -q 2>&1); then
        fallisci "git push non riuscito (i commit restano qui e partiranno la prossima volta): $(echo $OUT)"
    fi
    log "inviati a GitHub: $DA_INVIARE commit"
else
    log "niente da inviare a GitHub"
fi

rm -f "$AVVISO"
exit 0
