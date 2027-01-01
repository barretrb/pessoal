<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Origin, Accept');
header('Cache-Control: no-cache, no-store, must-revalidate');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Armazenamento 100% persistente for a da pasta de deploy estático
$persistentDir = dirname(__DIR__, 3) . '/devocional_storage';
if (!is_dir($persistentDir)) {
    @mkdir($persistentDir, 0755, true);
}

$dataFile = $persistentDir . '/vault.json';
$sqliteFile = $persistentDir . '/devocional.sqlite';

function normalizeCompletedYears($list, $isDefaultProfile = false) {
    $byYear = [];
    if ($isDefaultProfile) {
        $byYear[2026] = [
            'y' => 2026,
            'at' => '2026-12-31'
        ];
    }
    if (is_array($list)) {
        foreach ($list as $item) {
            if (is_numeric($item)) {
                $y = (int)$item;
                $at = $y . '-12-31';
            } elseif (is_array($item)) {
                $y = (int)($item['year'] ?? ($item['y'] ?? 0));
                $rawAt = $item['completedAt'] ?? ($item['at'] ?? ($y . '-12-31'));
                $at = substr((string)$rawAt, 0, 10);
            } else {
                continue;
            }
            if ($y >= 2000 && $y <= 2200) {
                $byYear[$y] = ['y' => $y, 'at' => $at];
            }
        }
    }
    ksort($byYear);
    return array_values($byYear);
}

function getBaselineData() {
    $currentYear = max((int)date('Y'), 2027);
    return [
        'version' => 5,
        'planYear' => $currentYear,
        'resetAt' => null,
        'familyCode' => 'DEVOCIONAL-SYNC-RAFAEL',
        'lastCompletedDay' => 0,
        'pendingDays' => [],
        'completedChapters' => [],
        'completedYearsByProfile' => [
            'default' => [
                ['y' => 2026, 'at' => '2026-12-31']
            ]
        ],
        'updatedAt' => date('c'),
        'profiles' => [
            [
                'id' => 'default',
                'name' => 'Rafael',
                'avatar' => '👨',
                'role' => 'admin',
                'pin' => '1234',
                'requiresPin' => true,
                'planOptIn' => true,
                'planStartDate' => $currentYear . '-01-01',
                'startDayId' => 1
            ]
        ],
        'activeProfileId' => 'default',
        'progressByProfile' => [
            'default' => new stdClass()
        ],
        'favoritesByProfile' => ['default' => []],
        'highlightsByProfile' => ['default' => new stdClass()]
    ];
}

// Inicializar SQLite para redundância transacional
function initSqlite($sqliteFile) {
    try {
        $pdo = new PDO('sqlite:' . $sqliteFile);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec("CREATE TABLE IF NOT EXISTS cloud_vault (id TEXT PRIMARY KEY, payload TEXT, updated_at TEXT)");
        return $pdo;
    } catch (Exception $e) {
        return null;
    }
}

function loadStoredData($dataFile, $sqliteFile) {
    if (file_exists($dataFile)) {
        $content = @file_get_contents($dataFile);
        if ($content) {
            $json = json_decode($content, true);
            if ($json && isset($json['data'])) return $json['data'];
            if ($json) return $json;
        }
    }

    $pdo = initSqlite($sqliteFile);
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT payload FROM cloud_vault WHERE id = 'sync_rafael'");
            $stmt->execute();
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($row && !empty($row['payload'])) {
                $decoded = json_decode($row['payload'], true);
                if ($decoded) return $decoded;
            }
        } catch (Exception $e) {}
    }

    return getBaselineData();
}

function saveStoredData($data, $dataFile, $sqliteFile) {
    $wrapped = ['status' => 'success', 'data' => $data];
    $json = json_encode($wrapped, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    
    // Escrita atômica em arquivo para evitar corrupção em concorrência
    $tmp = $dataFile . '.tmp.' . uniqid();
    @file_put_contents($tmp, $json);
    @rename($tmp, $dataFile);

    // Salvar redundância no SQLite
    $pdo = initSqlite($sqliteFile);
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT OR REPLACE INTO cloud_vault (id, payload, updated_at) VALUES ('sync_rafael', :payload, :updated_at)");
            $stmt->execute([
                ':payload' => json_encode($data, JSON_UNESCAPED_UNICODE),
                ':updated_at' => $data['updatedAt'] ?? date('c')
            ]);
        } catch (Exception $e) {}
    }
}

// Processar POST (Salvar / Sincronizar)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = file_get_contents('php://input');
    if ($input) {
        $incoming = json_decode($input, true);
        if ($incoming) {
            $payload = isset($incoming['data']) ? $incoming['data'] : $incoming;
            $current = loadStoredData($dataFile, $sqliteFile);

            $currentYear = (int)($current['planYear'] ?? 2026);
            $incomingYear = (int)($payload['planYear'] ?? 2026);

            // Mesclagem de selos anuais (sempre cumulativa e preservada entre anos)
            $mergedBadges = $current['completedYearsByProfile'] ?? [];
            $mergedBadges['default'] = normalizeCompletedYears($mergedBadges['default'] ?? [], true);
            if (isset($payload['completedYearsByProfile']) && is_array($payload['completedYearsByProfile'])) {
                foreach ($payload['completedYearsByProfile'] as $pId => $list) {
                    $existing = $mergedBadges[$pId] ?? [];
                    $mergedBadges[$pId] = normalizeCompletedYears(array_merge($existing, is_array($list) ? $list : []), $pId === 'default');
                }
            }

            // Mesclagem de perfis (sempre preservada)
            $profilesMap = [];
            foreach (($current['profiles'] ?? []) as $p) { $profilesMap[$p['id']] = $p; }
            foreach (($payload['profiles'] ?? []) as $p) {
                if (isset($profilesMap[$p['id']])) {
                    $profilesMap[$p['id']] = array_merge($profilesMap[$p['id']], $p);
                } else {
                    $profilesMap[$p['id']] = $p;
                }
            }

            // Mesclagem de favoritos (união por chave, independente do ano)
            $mergedFavorites = $current['favoritesByProfile'] ?? ['default' => []];
            if (isset($payload['favoritesByProfile']) && is_array($payload['favoritesByProfile'])) {
                foreach ($payload['favoritesByProfile'] as $pId => $favs) {
                    $existingKeys = [];
                    $curFavs = $mergedFavorites[$pId] ?? [];
                    foreach ($curFavs as $f) { if (isset($f['key'])) $existingKeys[$f['key']] = true; }
                    foreach ($favs as $f) {
                        if (isset($f['key']) && !isset($existingKeys[$f['key']])) {
                            $curFavs[] = $f;
                            $existingKeys[$f['key']] = true;
                        }
                    }
                    $mergedFavorites[$pId] = $curFavs;
                }
            }

            // Mesclagem de destaques (highlights, independente do ano)
            $mergedHighlights = $current['highlightsByProfile'] ?? ['default' => []];
            if (isset($payload['highlightsByProfile']) && is_array($payload['highlightsByProfile'])) {
                foreach ($payload['highlightsByProfile'] as $pId => $highs) {
                    $curHighs = (array)($mergedHighlights[$pId] ?? []);
                    $mergedHighlights[$pId] = array_merge($curHighs, (array)$highs);
                }
            }

            // Resolução de progresso anual: virada de ano ou reset manual
            $currentResetTs = !empty($current['resetAt']) ? strtotime($current['resetAt']) : 0;
            $incomingResetTs = !empty($payload['resetAt']) ? strtotime($payload['resetAt']) : 0;

            if ($incomingYear > $currentYear) {
                // Virada para novo ano: reinicia progresso diário e capítulos com os dados do novo ciclo
                $finalYear = $incomingYear;
                $finalResetAt = $payload['resetAt'] ?? null;
                $newLastDay = max(0, (int)($payload['lastCompletedDay'] ?? 0));
                $mergedChapters = array_values(array_unique($payload['completedChapters'] ?? []));
                $mergedProgress = is_array($payload['progressByProfile'] ?? null) ? $payload['progressByProfile'] : ['default' => []];
                $finalPending = is_array($payload['pendingDays'] ?? null) ? $payload['pendingDays'] : [];
            } elseif ($incomingYear < $currentYear) {
                // Dispositivo desatualizado em ano anterior: preserva progresso do ano mais novo no servidor
                $finalYear = $currentYear;
                $finalResetAt = $current['resetAt'] ?? null;
                $newLastDay = max(0, (int)($current['lastCompletedDay'] ?? 0));
                $mergedChapters = $current['completedChapters'] ?? [];
                $mergedProgress = $current['progressByProfile'] ?? ['default' => []];
                $finalPending = $current['pendingDays'] ?? [];
            } elseif ($incomingResetTs > $currentResetTs) {
                // Mesmo ano com reset manual mais recente: substitui progresso pelo estado reiniciado
                $finalYear = $incomingYear;
                $finalResetAt = $payload['resetAt'];
                $newLastDay = max(0, (int)($payload['lastCompletedDay'] ?? 0));
                $mergedChapters = array_values(array_unique($payload['completedChapters'] ?? []));
                $mergedProgress = is_array($payload['progressByProfile'] ?? null) ? $payload['progressByProfile'] : ['default' => []];
                $finalPending = is_array($payload['pendingDays'] ?? null) ? $payload['pendingDays'] : [];
            } elseif ($currentResetTs > $incomingResetTs) {
                // Reset no servidor é mais recente: ignora progresso antigo do cliente
                $finalYear = $currentYear;
                $finalResetAt = $current['resetAt'];
                $newLastDay = max(0, (int)($current['lastCompletedDay'] ?? 0));
                $mergedChapters = $current['completedChapters'] ?? [];
                $mergedProgress = $current['progressByProfile'] ?? ['default' => []];
                $finalPending = $current['pendingDays'] ?? [];
            } else {
                // Mesmo ano e mesma geração: mesclagem não-destrutiva (sem piso 308 para 2027+)
                $finalYear = $incomingYear;
                $finalResetAt = $current['resetAt'] ?? null;
                $minFloor = ($finalYear === 2026 && $currentResetTs === 0) ? 308 : 0;
                $currentLastDay = (int)($current['lastCompletedDay'] ?? $minFloor);
                $incomingLastDay = (int)($payload['lastCompletedDay'] ?? 0);
                $newLastDay = max($currentLastDay, $incomingLastDay, $minFloor);

                $chaptersSet = [];
                foreach (($current['completedChapters'] ?? []) as $ch) { $chaptersSet[$ch] = true; }
                foreach (($payload['completedChapters'] ?? []) as $ch) { $chaptersSet[$ch] = true; }
                $mergedChapters = array_keys($chaptersSet);

                $mergedProgress = $current['progressByProfile'] ?? ['default' => []];
                if (isset($payload['progressByProfile']) && is_array($payload['progressByProfile'])) {
                    foreach ($payload['progressByProfile'] as $pId => $days) {
                        if (!isset($mergedProgress[$pId]) || !is_array($mergedProgress[$pId])) $mergedProgress[$pId] = [];
                        foreach ($days as $dId => $dData) {
                            $isCompleted = !empty($dData['completed']);
                            $mergedProgress[$pId][$dId] = [
                                'completed' => $isCompleted || (!empty($mergedProgress[$pId][$dId]['completed'])),
                                'completedAt' => $dData['completedAt'] ?? ($mergedProgress[$pId][$dId]['completedAt'] ?? date('c'))
                            ];
                        }
                    }
                }

                $finalPending = is_array($payload['pendingDays'] ?? null) ? $payload['pendingDays'] : [];
                $pendingLookup = array_flip(array_map('strval', $finalPending));

                for ($d = 1; $d <= $newLastDay; $d++) {
                    $dKey = (string)$d;
                    if (isset($pendingLookup[$dKey])) {
                        if (empty($mergedProgress['default'][$dKey]['completed'])) {
                            $mergedProgress['default'][$dKey] = [
                                'completed' => false,
                                'completedAt' => null
                            ];
                        }
                    } elseif (!isset($mergedProgress['default'][$dKey]) || empty($mergedProgress['default'][$dKey]['completed'])) {
                        $mergedProgress['default'][$dKey] = [
                            'completed' => true,
                            'completedAt' => date('c')
                        ];
                    }
                }
            }

            $mergedData = [
                'version' => 5,
                'planYear' => $finalYear,
                'resetAt' => $finalResetAt,
                'familyCode' => $payload['familyCode'] ?? ($current['familyCode'] ?? 'DEVOCIONAL-SYNC-RAFAEL'),
                'lastCompletedDay' => $newLastDay,
                'pendingDays' => $finalPending,
                'completedChapters' => $mergedChapters,
                'completedYearsByProfile' => $mergedBadges,
                'updatedAt' => date('c'),
                'profiles' => array_values($profilesMap),
                'activeProfileId' => $payload['activeProfileId'] ?? ($current['activeProfileId'] ?? 'default'),
                'progressByProfile' => $mergedProgress,
                'favoritesByProfile' => $mergedFavorites,
                'highlightsByProfile' => $mergedHighlights
            ];

            saveStoredData($mergedData, $dataFile, $sqliteFile);

            echo json_encode(['status' => 'success', 'updatedAt' => $mergedData['updatedAt'], 'data' => $mergedData], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid JSON']);
    exit;
}

// Processar GET (Carregar estado atualizado)
$current = loadStoredData($dataFile, $sqliteFile);
echo json_encode(['status' => 'success', 'data' => $current], JSON_UNESCAPED_UNICODE);
