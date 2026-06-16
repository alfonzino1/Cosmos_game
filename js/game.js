// game.js — Главный модуль: связывает все системы, FSM, игровой цикл
// ====================================================================

import { CONFIG, clamp } from './utils.js';
import { Background } from './background.js';
import { ParticleSystem } from './particle.js';
import { Player } from './player.js';
import { Bullet } from './bullet.js';
import { Enemy, Boss } from './enemy.js';
import { WaveManager } from './wave.js';
import { Powerup, maybeDropPowerup } from './powerup.js';
import { processCollisions, circleCircle } from './collision.js';
import { HUD } from './hud.js';
import { HighScores } from './highscores.js';
import { audio } from './audio.js';

// ===== Состояния игры =====
const STATE = { MENU: 'menu', PLAYING: 'playing', PAUSED: 'paused', GAME_OVER: 'gameover' };

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.width = 0;
        this.height = 0;

        // Системы
        this.background = new Background();
        this.particles = new ParticleSystem();
        this.hud = new HUD();
        this.highscores = new HighScores();
        this.wave = new WaveManager();

        // Игровые сущности
        this.player = null;
        this.enemies = [];
        this.playerBullets = [];
        this.enemyBullets = [];
        this.powerups = [];

        // Состояние
        this.state = STATE.MENU;
        this.score = 0;
        this.boss = null;

        // Эффекты
        this.shake = { x: 0, y: 0, intensity: 0 };
        this.waveBanner = { text: '', alpha: 0 };

        // Ввод
        this.input = { left: false, right: false, up: false, down: false, fire: false };
        this._justPressed = new Set();

        this.lastTime = 0;
        this._rafId = null;

        this._setupCanvas();
        this._setupInput();
        this._setupMenu();
        this._loop = this._loop.bind(this);
        this._rafId = requestAnimationFrame(this._loop);
    }

    // ===== Canvas / resize =====
    _setupCanvas() {
        const resize = () => {
            const dpr = window.devicePixelRatio || 1;
            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.canvas.width = this.width * dpr;
            this.canvas.height = this.height * dpr;
            this.canvas.style.width = this.width + 'px';
            this.canvas.style.height = this.height + 'px';
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.background.init(this.width, this.height);
        };
        resize();
        window.addEventListener('resize', resize);
    }

    // ===== Ввод =====
    _setupInput() {
        const keyMap = (e) => {
            const k = e.key.toLowerCase();
            switch (k) {
                case 'arrowleft': case 'a': return 'left';
                case 'arrowright': case 'd': return 'right';
                case 'arrowup': case 'w': return 'up';
                case 'arrowdown': case 's': return 'down';
                case ' ': return 'fire';
                case 'shift': return 'switch';
                case 'p': case 'escape': return 'pause';
                case 'enter': return 'enter';
                case 'm': return 'mute';
            }
            return null;
        };

        window.addEventListener('keydown', (e) => {
            const action = keyMap(e);
            if (!action) return;
            // Предотвращаем скролл стрелками/пробелом
            if (['left', 'right', 'up', 'down', 'fire'].includes(action)) {
                e.preventDefault();
            }
            if (action === 'fire' || action === 'left' || action === 'right'
                || action === 'up' || action === 'down') {
                this.input[action] = true;
            }
            // Одноразовые нажатия
            if (!e.repeat) {
                this._justPressed.add(action);
            }
        });

        window.addEventListener('keyup', (e) => {
            const action = keyMap(e);
            if (!action) return;
            if (action === 'fire' || action === 'left' || action === 'right'
                || action === 'up' || action === 'down') {
                this.input[action] = false;
            }
        });

        // Кнопка mute в HUD
        document.getElementById('hud-mute').addEventListener('click', () => {
            this._toggleMute();
        });

        // Контекстное меню не мешает
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    _toggleMute() {
        const muted = audio.toggleMute();
        this.hud.setMute(muted);
    }

    _consumeJustPressed(action) {
        if (this._justPressed.has(action)) {
            this._justPressed.delete(action);
            return true;
        }
        return false;
    }

    // ===== Меню =====
    _setupMenu() {
        const menu = document.getElementById('menu-screen');
        const hsBox = document.getElementById('menu-highscores');
        hsBox.innerHTML = this.highscores.renderTopHtml();
        menu.classList.remove('hidden');
        this.hud.hide();
    }

    _hideAllOverlays() {
        ['menu-screen', 'pause-screen', 'gameover-screen'].forEach((id) => {
            document.getElementById(id).classList.add('hidden');
        });
    }

    // ===== Управление состоянием =====
    startGame() {
        audio.init();
        audio.resume();

        this._hideAllOverlays();
        this.hud.show();

        this.player = new Player(this.width / 2, this.height - 100);
        this.enemies = [];
        this.playerBullets = [];
        this.enemyBullets = [];
        this.powerups = [];
        this.particles.clear();
        this.score = 0;
        this.boss = null;

        this.wave.reset();
        this.wave.scheduleNext(1.5);

        this.state = STATE.PLAYING;
    }

    _togglePause() {
        if (this.state === STATE.PLAYING) {
            this.state = STATE.PAUSED;
            document.getElementById('pause-screen').classList.remove('hidden');
        } else if (this.state === STATE.PAUSED) {
            this.state = STATE.PLAYING;
            document.getElementById('pause-screen').classList.add('hidden');
        }
    }

    gameOver() {
        this.state = STATE.GAME_OVER;
        audio.gameOver();

        const isRecord = this.highscores.isNewRecord(this.score);
        const rank = this.highscores.submit(this.score, this.wave.waveNumber);

        // Экран Game Over
        document.getElementById('gameover-score').textContent = this.score.toLocaleString('ru-RU');
        document.getElementById('gameover-wave').textContent = this.wave.waveNumber;
        const recEl = document.getElementById('gameover-newrecord');
        if (rank === 0 && this.score > 0) {
            recEl.classList.remove('hidden');
        } else {
            recEl.classList.add('hidden');
        }
        document.getElementById('gameover-screen').classList.remove('hidden');
        this.hud.hide();
    }

    // ===== Главный цикл =====
    _loop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        let dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        dt = Math.min(dt, 1 / 30); // защита от больших скачков

        this._update(dt);
        this._render();

        // Очищаем just-pressed после кадра
        this._justPressed.clear();

        this._rafId = requestAnimationFrame(this._loop);
    }

    // ===== Обновление =====
    _update(dt) {
        // Фон всегда обновляется
        this.background.update(dt, this.width, this.height);

        // Глобальные горячие клавиши
        if (this._consumeJustPressed('mute')) this._toggleMute();

        if (this.state === STATE.MENU) {
            if (this._consumeJustPressed('enter')) {
                this.startGame();
            }
            return;
        }

        if (this.state === STATE.GAME_OVER) {
            if (this._consumeJustPressed('enter')) {
                this._hideAllOverlays();
                this._setupMenu();
                this.state = STATE.MENU;
            }
            return;
        }

        if (this._consumeJustPressed('pause')) {
            this._togglePause();
        }

        if (this.state === STATE.PAUSED) return;

        // ===== PLAYING =====
        this._updatePlaying(dt);
    }

    _updatePlaying(dt) {
        // Переключение оружия
        if (this._consumeJustPressed('switch')) {
            this.player.cycleWeapon();
        }

        // Игрок
        this.player.update(dt, this.input, this.width, this.height);
        // Переносим пули игрока в общий список
        if (this.player.bullets.length) {
            this.playerBullets.push(...this.player.bullets);
            this.player.bullets.length = 0;
        }

        // Trail частицы двигателя
        if (this.player.alive && (this.input.up || this.input.down || this.input.left || this.input.right || true)) {
            if (Math.random() < 0.7) {
                this.particles.trail(
                    this.player.x + (Math.random() - 0.5) * 6,
                    this.player.y + this.player.radius * 0.8,
                    '#0af', 1
                );
            }
        }

        // Волны
        const waveResult = this.wave.update(dt, this.width, this.enemies.length);
        if (waveResult.newEnemies.length) {
            this.enemies.push(...waveResult.newEnemies);
            // Если среди новых — босс, запоминаем
            for (const e of waveResult.newEnemies) {
                if (e instanceof Boss) {
                    this.boss = e;
                    audio.bossWarning();
                }
            }
        }
        if (waveResult.shouldStartNext) {
            const n = this.wave.startNextWave(this.width);
            audio.waveStart();
            this.waveBanner = { text: `ВОЛНА ${n}`, alpha: 1.5 };
            if (n % CONFIG.BOSS_EVERY_WAVES === 0) {
                this.waveBanner.text = `ВОЛНА ${n} — БОСС!`;
            }
        }
        // Затухание баннера
        if (this.waveBanner.alpha > 0) {
            this.waveBanner.alpha -= dt * 0.8;
            if (this.waveBanner.alpha < 0) this.waveBanner.alpha = 0;
        }

        // Враги
        for (const enemy of this.enemies) {
            enemy.update(dt, this.player, this.width, this.height);
            if (enemy.bullets.length) {
                this.enemyBullets.push(...enemy.bullets);
                enemy.bullets.length = 0;
            }
        }

        // Пули
        for (const b of this.playerBullets) b.update(dt);
        for (const b of this.enemyBullets) b.update(dt);

        // Бонусы
        for (const p of this.powerups) p.update(dt, this.width, this.height);

        // Столкновения
        const events = processCollisions({
            player: this.player,
            enemies: this.enemies,
            bullets: this.playerBullets,
            enemyBullets: this.enemyBullets,
        });

        // Обработка попаданий пуль (искры)
        for (const hit of events.bulletHits) {
            this.particles.spark(hit.bullet.x, hit.bullet.y, hit.enemy.color);
        }

        // Обработка убийств врагов
        for (const enemy of events.enemyKills) {
            const isBoss = enemy instanceof Boss;
            const isBig = enemy.type === 'tank' || isBoss;
            this.particles.explosion(enemy.x, enemy.y, {
                count: isBoss ? 60 : (isBig ? 36 : 20),
                color: enemy.color,
                speed: isBoss ? 360 : (isBig ? 280 : 200),
                size: isBoss ? 7 : (isBig ? 5 : 4),
            });
            if (isBig) {
                this.particles.bigExplosion(enemy.x, enemy.y, { color: enemy.color });
                audio.explosion(true);
                this._addShake(isBoss ? 18 : 10);
            } else {
                audio.explosion(false);
                this._addShake(3);
            }
            this.score += enemy.scoreValue;
            if (isBoss) this.boss = null;

            // Выпадение бонуса
            const drop = maybeDropPowerup(enemy.x, enemy.y, CONFIG.POWERUP_DROP_CHANCE, enemy.type);
            if (drop) this.powerups.push(drop);
        }

        // Подбор бонусов игроком
        if (this.player.alive) {
            for (const p of this.powerups) {
                if (p.dead) continue;
                if (circleCircle(this.player.x, this.player.y, this.player.radius, p.x, p.y, p.radius)) {
                    p.dead = true;
                    audio.powerup();
                    this.particles.spark(p.x, p.y, p.meta.color);
                    if (p.type === 'bomb') {
                        // Уничтожает всех врагов на экране
                        audio.bomb();
                        this._addShake(16);
                        for (const e of this.enemies) {
                            if (!e.dead) {
                                this.particles.explosion(e.x, e.y, { color: e.color, count: 18 });
                                this.score += Math.floor(e.scoreValue / 2);
                                e.dead = true;
                            }
                        }
                        this.enemyBullets.length = 0;
                    } else {
                        this.player.applyPowerup(p.type);
                    }
                }
            }
        }

        // Удар игрока — тряска
        if (events.playerHit) {
            this._addShake(8);
            this.particles.explosion(this.player.x, this.player.y, {
                count: 16, color: '#f06', speed: 180, size: 3,
            });
        }

        // Сборка пуль игрока после смерти врага — оставшиеся пули продолжают лететь
        // Очистка мёртвых сущностей
        this.enemies = this.enemies.filter(e => !e.dead);
        this.playerBullets = this.playerBullets.filter(b => !b.dead && !b.isOffscreen(this.width, this.height));
        this.enemyBullets = this.enemyBullets.filter(b => !b.dead && !b.isOffscreen(this.width, this.height));
        this.powerups = this.powerups.filter(p => !p.dead);

        // Частицы
        this.particles.update(dt);

        // Тряска
        this._updateShake(dt);

        // Game over?
        if (this.player.dead) {
            this.particles.bigExplosion(this.player.x, this.player.y, { color: '#0ff' });
            this.gameOver();
            return;
        }

        // HUD
        this.hud.update(this.player, this.score, this.wave.waveNumber, this.boss);
    }

    // ===== Тряска экрана =====
    _addShake(intensity) {
        this.shake.intensity = Math.min(30, this.shake.intensity + intensity);
    }

    _updateShake(dt) {
        if (this.shake.intensity > 0) {
            this.shake.x = (Math.random() - 0.5) * this.shake.intensity;
            this.shake.y = (Math.random() - 0.5) * this.shake.intensity;
            this.shake.intensity = Math.max(0, this.shake.intensity - dt * 50);
        } else {
            this.shake.x = 0;
            this.shake.y = 0;
        }
    }

    // ===== Рендер =====
    _render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        ctx.save();
        ctx.translate(this.shake.x, this.shake.y);

        // Фон
        this.background.render(ctx);

        if (this.state === STATE.PLAYING || this.state === STATE.PAUSED || this.state === STATE.GAME_OVER) {
            // Бонусы (под всем)
            for (const p of this.powerups) p.render(ctx);

            // Пули
            for (const b of this.playerBullets) b.render(ctx);
            for (const b of this.enemyBullets) b.render(ctx);

            // Враги
            for (const e of this.enemies) e.render(ctx);

            // Игрок
            if (this.player) this.player.render(ctx);

            // Частицы — поверх
            this.particles.render(ctx);

            // Баннер волны
            if (this.waveBanner.alpha > 0) {
                this.hud.renderWaveBanner(ctx, this.waveBanner.text, Math.min(1, this.waveBanner.alpha), this.width, this.height);
            }

            // HP бар босса
            if (this.boss && !this.boss.dead) {
                this.hud.renderBossBar(ctx, this.boss, this.width);
            }
        }

        ctx.restore();
    }
}

// ===== Запуск =====
window.addEventListener('DOMContentLoaded', () => {
    new Game();
});
