<?php
// Run from the private hosting home directory, never from the web root.
if (PHP_SAPI !== 'cli') exit;
$root = __DIR__.'/public_html/website_1675fedd';
$state = __DIR__.'/portfolio-revision';
$lock = fopen(__DIR__.'/portfolio.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) exit;
echo gmdate('c')." ";
if (!class_exists('ZipArchive') || !function_exists('curl_init') ||
    realpath($root) !== $root || !is_writable($root)) {
    throw new Exception('Check ZipArchive, curl and site directory');
}

function fetchPortfolio($url, $stream = null) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_USERAGENT => 'Personal-portfolio-deploy',
        CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 120,
        CURLOPT_RETURNTRANSFER => true, CURLOPT_MAXFILESIZE => 90000000
    ]);
    if ($stream) curl_setopt($ch, CURLOPT_FILE, $stream);
    $result = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($status === 422 && !$stream) exit("Waiting for first bluehost-build commit\n");
    if ($result === false || $status !== 200) {
        throw new Exception("GitHub HTTP $status ".curl_error($ch));
    }
    return $result;
}

$info = fetchPortfolio('https://api.github.com/repositories/1091870980/commits/bluehost-build');
$rev = json_decode($info, true)['sha'] ?? '';
if (!preg_match('/^[a-f0-9]{40}$/D', $rev)) throw new Exception('Invalid revision');
if (is_file($state) && file_get_contents($state) === $rev) exit("Current $rev\n");
$base = "https://raw.githubusercontent.com/pravanop/personal-website/$rev/portfolio";
$hash = trim(fetchPortfolio("$base.sha256"));
$tmp = tmpfile();
fetchPortfolio("$base.zip", $tmp);
fflush($tmp);
$path = stream_get_meta_data($tmp)['uri'];
$zip = new ZipArchive();
if (!hash_equals($hash, hash_file('sha256', $path)) || $zip->open($path) !== true) {
    throw new Exception('Bad download');
}

$pending = [];
$total = 0;
try {
    for ($i = 0; $i < $zip->numFiles; ++$i) {
        $entry = $zip->statIndex($i);
        $key = $entry['name'];
        $total += $entry['size'];
        if ($total > 200000000 || !preg_match('~^(?:robots\.txt|sitemap\.xml|(?!preview/)(?:[A-Za-z0-9_&-]+/)*index\.html|assets/(?:[A-Za-z0-9_&-]+/)*[A-Za-z0-9_&-]+\.(?:css|js|jpg|jpeg|webp|png|svg|gif|ico|woff2))$~D', $key)) {
            throw new Exception('Unexpected archive entry');
        }
        $dir = $root;
        foreach (array_slice(explode('/', $key), 0, -1) as $part) {
            $dir .= '/'.$part;
            if (is_link($dir) || (!is_dir($dir) && !mkdir($dir, 0755))) {
                throw new Exception('Invalid folder');
            }
        }
        $dest = "$root/$key";
        $bytes = $zip->getFromIndex($i);
        if (is_link($dest) || $bytes === false || strlen($bytes) !== $entry['size']) {
            throw new Exception('Invalid file');
        }
        if (is_file($dest) && hash_file('sha256', $dest) === hash('sha256', $bytes)) continue;
        $stage = tempnam(__DIR__, 'portfolio-');
        $pending[$key] = $stage;
        if (file_put_contents($stage, $bytes) !== strlen($bytes) || !chmod($stage, 0644)) {
            throw new Exception('Could not stage file');
        }
    }
    foreach (['index.html','sketchbook/index.html','robots.txt','sitemap.xml'] as $key) {
        if ($zip->locateName($key) === false) throw new Exception('Incomplete site');
    }
    // Make assets available before publishing the HTML that references them.
    uksort($pending, function ($a, $b) {
        return (int)(substr($a,-5)==='.html') <=> (int)(substr($b,-5)==='.html');
    });
    foreach ($pending as $key => $stage) {
        if (!rename($stage, "$root/$key")) throw new Exception('Publish failed');
    }
    if (!file_put_contents($state, $rev)) throw new Exception('Cannot record revision');
    echo "Published $rev\n";
} finally {
    foreach ($pending as $stage) if (is_file($stage)) unlink($stage);
}
