// hud.js — Обновление DOM-элементов интерфейса
// ===============================================

import { CONFIG } from './utils.js';

export class HUD {
    constructor() {
        this.elLives   = document.getElementById('hud-lives');
        this.elHpFill  = document.getElementById('hud-hp-fill');
        this.elScore   = document.getElementById('hud-score');
        this.elWave    = document.getElementById('hud-wave');
        this.elWeapon  = document.getElementById('hud-weapon');
        this.elMute    = document.getElementById('hud-mute');
        this.elRoot    = document.getElementById('hud');
    }

    show() { this.elRoot.classList.remove('hidden'); }
    hide() { this.elRoot.classList.add('hidden'); }

    setMute(muted) {
        this.elMute.textContent = muted ? '🔇' : '🔊';
    }

    update(player, score, waveNumber, boss = null) {
        // Жизни — кораблики
        const ships = '🛸'.repeat(Math.max(0, player.lives));
        this.elLives.textContent = ships || '—';

        // HP бар
        const pct = Math.max(0, (player.hp / player.maxHp) * 100);
        this.elHpFill.style.width = pct + '%';

        // Счёт
        this.elScore.textContent = score.toLocaleString('ru-RU');

        // Волна
        this.elWave.textContent = waveNumber;

        // Оружие
        this.elWeapon.textContent = player.weapon.name;
    }

    /** Рисует HP-бар босса по центру сверху canvas */
    renderBossBar(ctx, boss, width) {
        if (!boss || !boss.bossBar) return;
        const pct = Math.max(0, boss.hp / boss.maxHp);
        const w = Math.min(500, width * 0.6);
        const h = 14;
        const x = (width - w) / 2;
        const y = 70;

        ctx.save();
        ctx.shadowColor = '#a0f';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#a0f';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = 'rgba(160, 0, 255, 0.25)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#f0f';
        ctx.fillRect(x, y, w * pct, h);
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#fff';
        ctx.font = "bold 12px 'Courier New', monospace";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('БОСС', width / 2, y - 4);
        ctx.restore();
    }

    /** Большая надпись перехода волны */
    renderWaveBanner(ctx, text, alpha, width, height) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowColor = '#0ff';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#0ff';
        ctx.font = "bold 56px 'Courier New', monospace";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, width / 2, height / 2);
        ctx.restore();
    }
}
