// wave.js — Генератор волн с прогрессией сложности
// ==================================================

import { rand, randInt, pick, chance } from './utils.js';
import { createEnemy } from './enemy.js';
import { CONFIG } from './utils.js';

/**
 * WaveManager планирует состав волны и выдаёт врагов по таймеру спавна.
 * На каждой 5-й волне появляется босс.
 */
export class WaveManager {
    constructor() {
        this.waveNumber = 0;
        this.queue = [];          // [{type, delay, x, spawned}]
        this.spawnTimer = 0;
        this.active = false;      // идёт ли волна сейчас
        this.bossActive = false;
        this.betweenWaves = true;
        this.transitionTimer = 0; // обратный отсчёт до следующей волны
    }

    /** Начать игру заново */
    reset() {
        this.waveNumber = 0;
        this.queue = [];
        this.active = false;
        this.bossActive = false;
        this.betweenWaves = true;
        this.transitionTimer = 1.5;
    }

    /** Запустить следующую волну */
    startNextWave(width) {
        this.waveNumber++;
        this.queue = this._buildWave(this.waveNumber, width);
        this.spawnTimer = 0;
        this.active = true;
        this.betweenWaves = false;
        this.bossActive = (this.waveNumber % CONFIG.BOSS_EVERY_WAVES === 0);
        return this.waveNumber;
    }

    /** Построить список врагов для волны */
    _buildWave(n, width) {
        const queue = [];

        // Босс-волна
        if (n % CONFIG.BOSS_EVERY_WAVES === 0) {
            // Несколько мелких врагов + босс
            const escorts = Math.min(8, 4 + Math.floor(n / 5));
            for (let i = 0; i < escorts; i++) {
                queue.push({
                    type: pick(['scout', 'fighter']),
                    delay: i * 0.6,
                    x: rand(width * 0.15, width * 0.85),
                });
            }
            queue.push({ type: 'boss', delay: escorts * 0.6 + 2, x: width / 2 });
            return queue;
        }

        // Обычная волна — растущая сложность
        const baseCount = 6 + n * 2;
        const count = Math.min(baseCount, 28);

        for (let i = 0; i < count; i++) {
            // Вероятности типов зависят от номера волны
            let type = 'scout';
            const roll = Math.random();
            if (n >= 7 && roll < 0.18) type = 'tank';
            else if (n >= 3 && roll < 0.5) type = 'fighter';
            else type = 'scout';

            queue.push({
                type,
                delay: i * rand(0.4, 0.9),
                x: rand(width * 0.1, width * 0.9),
            });
        }

        return queue;
    }

    /**
     * Обновление. Возвращает массив новых врагов для добавления в игру.
     * Также возвращает события (например, начало/конец волны) через возврат флагов.
     */
    update(dt, width, enemiesAlive) {
        const result = { newEnemies: [], waveCleared: false, shouldStartNext: false };

        // Между волнами
        if (this.betweenWaves) {
            this.transitionTimer -= dt;
            if (this.transitionTimer <= 0) {
                result.shouldStartNext = true;
                this.betweenWaves = false;
            }
            return result;
        }

        if (!this.active) return result;

        // Спавн из очереди
        this.spawnTimer += dt;
        const remaining = [];
        for (const entry of this.queue) {
            if (this.spawnTimer >= entry.delay && !entry.spawned) {
                entry.spawned = true;
                result.newEnemies.push(createEnemy(entry.type, entry.x, -40, this.waveNumber));
            }
        }
        this.queue = this.queue.filter(e => !e.spawned);

        // Волна очищена: вся очередь пуста и нет живых врагов
        if (this.queue.length === 0 && enemiesAlive === 0) {
            this.active = false;
            this.bossActive = false;
            this.betweenWaves = true;
            this.transitionTimer = CONFIG.WAVE_TRANSITION_TIME;
            result.waveCleared = true;
        }

        return result;
    }

    /** Установить таймер между волнами в ручном режиме */
    scheduleNext(delay = CONFIG.WAVE_TRANSITION_TIME) {
        this.betweenWaves = true;
        this.transitionTimer = delay;
        this.active = false;
    }
}
