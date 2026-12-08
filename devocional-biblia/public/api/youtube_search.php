<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Origin, Accept');
header('Cache-Control: public, max-age=86400');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$q = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
$book = isset($_GET['book']) ? trim((string)$_GET['book']) : '';
$channel = isset($_GET['channel']) ? trim((string)$_GET['channel']) : '';

if ($q === '') {
    echo json_encode(['found' => false, 'error' => 'missing_query']);
    exit;
}

function normalizeAscii($str) {
    $map = [
        'á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a',
        'Á'=>'a','À'=>'a','Â'=>'a','Ã'=>'a','Ä'=>'a',
        'é'=>'e','è'=>'e','ê'=>'e','ë'=>'e',
        'É'=>'e','È'=>'e','Ê'=>'e','Ë'=>'e',
        'í'=>'i','ì'=>'i','î'=>'i','ï'=>'i',
        'Í'=>'i','Ì'=>'i','Î'=>'i','Ï'=>'i',
        'ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o',
        'Ó'=>'o','Ò'=>'o','Ô'=>'o','Õ'=>'o','Ö'=>'o',
        'ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u',
        'Ú'=>'u','Ù'=>'u','Û'=>'u','Ü'=>'u',
        'ç'=>'c','Ç'=>'c','ñ'=>'n','Ñ'=>'n',
        'ª'=>'a','º'=>'o'
    ];
    $clean = strtr((string)$str, $map);
    $clean = strtolower($clean);
    $clean = preg_replace('/[^a-z0-9\s]/', ' ', $clean);
    $clean = preg_replace('/\s+/', ' ', $clean);
    return trim($clean);
}

function getChannelTokens($channelName) {
    $norm = normalizeAscii($channelName);
    if (strpos($norm, 'bibleproject') !== false || strpos($norm, 'bible project') !== false) {
        return ['bibleproject', 'bible project'];
    }
    if (strpos($norm, 'marcos botelho') !== false) {
        return ['marcos botelho', 'pr marcos botelho'];
    }
    if (strpos($norm, 'paulo won') !== false || strpos($norm, 'de a a z') !== false) {
        return ['paulo won', 'de a a z', 'a a z com deus'];
    }
    if (strpos($norm, 'luiz sayao') !== false || strpos($norm, 'sayao') !== false) {
        return ['luiz sayao', 'rota 66', 'rtm brasil', 'sayao'];
    }
    if (strpos($norm, 'hernandes') !== false) {
        return ['hernandes dias lopes', 'hernandes'];
    }
    if (strpos($norm, 'bibotalk') !== false) {
        return ['bibotalk', 'btcast'];
    }
    if (strpos($norm, 'efeito prisma') !== false || strpos($norm, 'prisma') !== false) {
        return ['efeito prisma'];
    }
    $parts = array_values(array_filter(explode(' ', $norm), function ($p) {
        return strlen($p) >= 3;
    }));
    return count($parts) > 0 ? [$norm, $parts[0]] : [$norm];
}

function matchesBookStrict($normTitle, $bookName) {
    $normBook = normalizeAscii($bookName);
    if ($normBook === '') return true;

    if (preg_match('/^([123])\s+(.+)$/', $normBook, $m)) {
        $num = $m[1];
        $base = trim($m[2]);
        if (strpos($normTitle, $base) === false) {
            return false;
        }
        $romans = ['1' => 'i', '2' => 'ii', '3' => 'iii'];
        $roman = $romans[$num];
        $pattern = '/\b(?:' . $num . 'a?|' . $roman . ')\s+' . preg_quote($base, '/') . '\b/';
        if (!preg_match($pattern, $normTitle)) {
            return false;
        }
        // Reject if another number precedes the base book name (e.g. "1 tessalonicenses" when looking for "2 tessalonicenses")
        foreach (['1', '2', '3'] as $other) {
            if ($other === $num) continue;
            $otherRoman = $romans[$other];
            $otherPattern = '/\b(?:' . $other . 'a?|' . $otherRoman . ')\s+' . preg_quote($base, '/') . '\b/';
            if (preg_match($otherPattern, $normTitle)) {
                return false;
            }
        }
        return true;
    }

    return strpos($normTitle, $normBook) !== false;
}

function collectVideoRenderers($node, &$out, $limit = 25) {
    if (!is_array($node) || count($out) >= $limit) return;
    if (isset($node['videoRenderer']) && is_array($node['videoRenderer'])) {
        $vr = $node['videoRenderer'];
        $vid = $vr['videoId'] ?? '';
        $title = '';
        if (isset($vr['title']['runs']) && is_array($vr['title']['runs'])) {
            foreach ($vr['title']['runs'] as $r) {
                $title .= ($r['text'] ?? '');
            }
        } elseif (isset($vr['title']['simpleText'])) {
            $title = $vr['title']['simpleText'];
        }
        $owner = '';
        if (isset($vr['ownerText']['runs'][0]['text'])) {
            $owner = $vr['ownerText']['runs'][0]['text'];
        } elseif (isset($vr['longBylineText']['runs'][0]['text'])) {
            $owner = $vr['longBylineText']['runs'][0]['text'];
        }
        if ($vid !== '' && $title !== '') {
            $out[] = [
                'videoId' => $vid,
                'title' => $title,
                'channel' => $owner
            ];
        }
        return;
    }
    foreach ($node as $v) {
        if (is_array($v)) {
            collectVideoRenderers($v, $out, $limit);
            if (count($out) >= $limit) return;
        }
    }
}

$persistentDir = dirname(__DIR__, 3) . '/devocional_storage';
if (!is_dir($persistentDir)) {
    @mkdir($persistentDir, 0755, true);
}
$cacheFile = $persistentDir . '/yt_cache.json';
$cacheKey = md5(strtolower(trim($q . '|' . $book . '|' . $channel)));
$now = time();

$cache = [];
if (is_file($cacheFile)) {
    $rawCache = @file_get_contents($cacheFile);
    $decoded = $rawCache ? json_decode($rawCache, true) : null;
    if (is_array($decoded)) {
        $cache = $decoded;
    }
}

if (isset($cache[$cacheKey]) && is_array($cache[$cacheKey])) {
    $entry = $cache[$cacheKey];
    $ttl = !empty($entry['found']) ? (30 * 86400) : 86400;
    if (($now - (int)($entry['cachedAt'] ?? 0)) < $ttl) {
        $entry['cached'] = true;
        echo json_encode($entry, JSON_UNESCAPED_UNICODE);
        exit;
    }
}

$searchUrl = 'https://www.youtube.com/results?search_query=' . urlencode($q);
$ch = curl_init($searchUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_TIMEOUT => 8,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_HTTPHEADER => [
        'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language: pt-BR,pt;q=0.9,en;q=0.8',
        'Cookie: CONSENT=YES+cb'
    ]
]);
$html = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if (!$html || $httpCode >= 400) {
    echo json_encode(['found' => false, 'reason' => 'fetch_failed']);
    exit;
}

$candidates = [];
if (preg_match('/var\s+ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s', $html, $m)) {
    $ytData = json_decode($m[1], true);
    if (is_array($ytData)) {
        collectVideoRenderers($ytData, $candidates, 25);
    }
}

if (count($candidates) === 0) {
    if (preg_match_all('/"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"([^"]+)"\}\].*?"ownerText":\{"runs":\[\{"text":"([^"]+)"/', $html, $matches, PREG_SET_ORDER)) {
        foreach (array_slice($matches, 0, 20) as $row) {
            $candidates[] = [
                'videoId' => $row[1],
                'title' => $row[2],
                'channel' => $row[3]
            ];
        }
    }
}

$channelTokens = getChannelTokens($channel);
$best = null;
$bestScore = 0;

foreach ($candidates as $idx => $cand) {
    $normTitle = normalizeAscii($cand['title']);
    $normOwner = normalizeAscii($cand['channel']);

    if (!matchesBookStrict($normTitle, $book)) {
        continue;
    }

    $channelScore = 0;
    foreach ($channelTokens as $tok) {
        if ($tok === '') continue;
        if (strpos($normOwner, $tok) !== false) {
            $channelScore += 5;
        }
        if (strpos($normTitle, $tok) !== false) {
            $channelScore += 3;
        }
    }

    if ($channel !== '' && $channelScore === 0) {
        continue;
    }

    // Prefer top-ranked results when scores tie
    $totalScore = ($channelScore * 10) + max(0, 20 - $idx);
    if ($totalScore > $bestScore) {
        $bestScore = $totalScore;
        $best = $cand;
    }
}

$result = $best
    ? [
        'found' => true,
        'videoId' => $best['videoId'],
        'title' => $best['title'],
        'channel' => $best['channel'],
        'cached' => false,
        'cachedAt' => $now
    ]
    : [
        'found' => false,
        'cached' => false,
        'cachedAt' => $now
    ];

$cache[$cacheKey] = $result;
if (count($cache) > 800) {
    $cache = array_slice($cache, -500, null, true);
}
@file_put_contents($cacheFile, json_encode($cache, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);

echo json_encode($result, JSON_UNESCAPED_UNICODE);
