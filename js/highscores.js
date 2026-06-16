// highscores.js — Таблица рекордов (localStorage)
// =================================================

const STORAGE_KEY = 'neonvoid_highscores';
const MAX_ENTRIES = 10;

export class HighScores {
    constructor() {
        this.scores = this._load();
    }

    _load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return [];
            const data = JSON.parse(raw);
            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    _save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.scores));
        } catch (e) {
            // localStorage может быть недоступен — игнорируем
        }
    }

    /**
     * Добавить результат. Возвращает индекс в таблице или -1, если не попал.
     */
    submit(score, wave) {
        const entry = { score, wave, date: Date.now() };
        this.scores.push(entry);
        this.scores.sort((a, b) => b.score - a.score);
        this.scores = this.scores.slice(0, MAX_ENTRIES);
        this._save();
        const idx = this.scores.indexOf(entry);
        return idx >= 0 ? idx : -1;
    }

    isNewRecord(score) {
        if (this.scores.length === 0) return score > 0;
        return score > this.scores[0].score;
    }

    get top() {
        return this.scores.slice(0, 3);
    }

    get all() {
        return this.scores.slice();
    }

    get best() {
        return this.scores.length > 0 ? this.scores[0].score : 0;
    }

    clear() {
        this.scores = [];
        this._save();
    }

    /** HTML-строка с топ-3 для меню */
    renderTopHtml() {
        const top = this.top;
        if (top.length === 0) {
            return '<h3>РЕКОРДЫ</h3><div class="hs-entry">— пока нет рекордов —</div>';
        }
        let html = '<h3>РЕКОРДЫ</h3>';
        top.forEach((e, i) => {
            html += `<div class="hs-entry"><span class="hs-rank">${i + 1}.</span>${e.score.toLocaleString('ru-RU')} <span style="opacity:0.6">· волна ${e.wave}</span></div>`;
        });
        return html;
    }
}
