// collision.js — Функции обнаружения столкновений
// =================================================

import { distSq } from './utils.js';

/** Круг против круга (по квадрату расстояния — быстрее) */
export function circleCircle(ax, ay, ar, bx, by, br) {
    const r = ar + br;
    return distSq(ax, ay, bx, by) <= r * r;
}

/** Столкновение пули с объектом (у пули есть radius, x, y) */
export function bulletHitsCircle(bullet, x, y, r) {
    return circleCircle(bullet.x, bullet.y, bullet.radius, x, y, r);
}

/**
 * Обработка столкновений в кадре.
 * Возвращает объект с событиями: { playerHits, enemyDeaths, playerHit }
 */
export function processCollisions(state) {
    const { player, enemies, bullets, enemyBullets } = state;
    const events = {
        enemyKills: [],     // [{enemy, byPlayer}]
        playerHit: false,
        bulletHits: [],     // [{bullet, enemy}]
    };

    // 1. Пули игрока vs враги
    for (const bullet of bullets) {
        if (!bullet.fromPlayer || bullet.dead) continue;
        for (const enemy of enemies) {
            if (enemy.dead) continue;
            if (bulletHitsCircle(bullet, enemy.x, enemy.y, enemy.radius)) {
                events.bulletHits.push({ bullet, enemy });
                const killed = enemy.takeDamage(bullet.damage);
                bullet.dead = true;
                if (killed) events.enemyKills.push(enemy);
                break;
            }
        }
    }

    // 2. Пули врагов vs игрок
    if (player.alive && !player.isInvulnerable) {
        for (const bullet of enemyBullets) {
            if (bullet.dead) continue;
            if (bulletHitsCircle(bullet, player.x, player.y, player.radius)) {
                events.playerHit = true;
                bullet.dead = true;
                player.takeHit(15);
                break;
            }
        }
    }

    // 3. Столкновение игрока с врагами (таранный удар)
    if (player.alive && !player.isInvulnerable) {
        for (const enemy of enemies) {
            if (enemy.dead) continue;
            if (circleCircle(player.x, player.y, player.radius, enemy.x, enemy.y, enemy.radius)) {
                events.playerHit = true;
                player.takeHit(25);
                // При таране мелкий враг гибнет
                if (enemy.type === 'scout') {
                    enemy.takeDamage(99);
                    events.enemyKills.push(enemy);
                }
                break;
            }
        }
    }

    return events;
}
