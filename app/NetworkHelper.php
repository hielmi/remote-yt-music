<?php

declare(strict_types=1);

namespace App;

final class NetworkHelper
{
    public static function getLanUrls(string $basePath = '/remote-yt-music/'): array
    {
        $candidates = [];
        $output = [];
        @exec('ipconfig', $output);

        $currentAdapter = '';
        foreach ($output as $line) {
            $trimmed = trim($line);
            if ($trimmed === '') {
                continue;
            }
            if (!str_starts_with($line, ' ') && str_ends_with($trimmed, ':')) {
                $currentAdapter = rtrim($trimmed, ':');
                continue;
            }
            if (preg_match('/IPv4 Address[^:]*:\s*([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/i', $line, $m)) {
                $ip = $m[1];
                if ($ip === '127.0.0.1' || str_starts_with($ip, '169.254.')) {
                    continue;
                }

                $lower = strtolower($currentAdapter);
                $isVirtual = (
                    str_contains($lower, 'vethernet') ||
                    str_contains($lower, 'wsl') ||
                    str_contains($lower, 'hyper-v') ||
                    str_contains($lower, 'vmware') ||
                    str_contains($lower, 'virtualbox') ||
                    $ip === '192.168.56.1'
                );

                $priority = 2;
                if ($isVirtual) {
                    $priority = 9;
                } elseif (str_contains($lower, 'wi-fi') || str_contains($lower, 'wireless') || str_contains($lower, 'local area connection*')) {
                    $priority = 0;
                } elseif (str_contains($lower, 'ethernet')) {
                    $priority = 1;
                }

                $candidates[] = [
                    'adapter' => $currentAdapter !== '' ? $currentAdapter : 'LAN',
                    'ip' => $ip,
                    'url' => 'http://' . $ip . $basePath,
                    'virtual' => $isVirtual,
                    'priority' => $priority,
                ];
            }
        }

        usort($candidates, static fn(array $a, array $b): int => $a['priority'] <=> $b['priority']);

        return $candidates;
    }

    public static function isLocalhostIp(string $ip): bool
    {
        return $ip === '127.0.0.1' || $ip === '::1';
    }
}
