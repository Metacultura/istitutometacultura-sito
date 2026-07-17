<?php

/*
 * Router for PHP's built-in dev server ONLY (never used in production):
 *
 *   /usr/bin/php8.4 -S 0.0.0.0:8123 -t public dev-router.php
 *
 * Existing files under public/ are served as-is (return false); every other
 * URL goes through the Symfony front controller. SCRIPT_FILENAME must point
 * at index.php, otherwise symfony/runtime tries to load the router (or a
 * static file) as the application.
 */
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

if ('/' !== $path && is_file(__DIR__.'/public'.$path)) {
    return false;
}

$_SERVER['SCRIPT_FILENAME'] = __DIR__.'/public/index.php';

require __DIR__.'/public/index.php';
