class AchievementManager {
    constructor() {
        this.achievements = [
            // Original achievements
            { id: 'first_win', title: 'First Victory', description: 'Complete all 5 levels', unlocked: false },
            { id: 'score_1000', title: 'High Roller', description: 'Score 1000 points', unlocked: false },

            // NEW: Combo achievements
            { id: 'combo_master', title: 'Combo Master', description: 'Achieve a 5x combo', unlocked: false },
            { id: 'combo_god', title: 'Combo God', description: 'Achieve a 10x combo', unlocked: false },

            // NEW: Level achievements
            { id: 'level_5_easy', title: 'Easy Champion', description: 'Complete all Easy levels', unlocked: false },
            { id: 'level_5_medium', title: 'Medium Master', description: 'Complete all Medium levels', unlocked: false },
            { id: 'level_5_hard', title: 'Hard Hero', description: 'Complete all Hard levels', unlocked: false },

            // NEW: Survival achievements
            { id: 'no_death', title: 'Untouchable', description: 'Complete a level without losing a life', unlocked: false },
            { id: 'survivor', title: 'Survivor', description: 'Win with only 1 life remaining', unlocked: false },

            // NEW: Score achievements
            { id: 'score_2500', title: 'Score Crusher', description: 'Score 2500 points', unlocked: false },
            { id: 'score_5000', title: 'Score Legend', description: 'Score 5000 points', unlocked: false },

            // NEW: Special brick achievements
            { id: 'explosive_fan', title: 'Explosive Fan', description: 'Destroy 10 explosive bricks', unlocked: false },
            { id: 'powerup_collector', title: 'Power Collector', description: 'Collect 10 power-ups in one game', unlocked: false }
        ];

        // Track stats for achievements
        this.stats = {
            explosiveBricksDestroyed: 0,
            powerUpsCollected: 0,
            livesAtStart: 0,
            livesLostThisLevel: 0
        };

        this.load();
    }

    load() {
        const saved = localStorage.getItem('brickBreakerAchievements');
        if (saved) {
            const savedData = JSON.parse(saved);
            this.achievements.forEach(ach => {
                if (savedData.includes(ach.id)) ach.unlocked = true;
            });
        }
    }

    save() {
        const unlockedIds = this.achievements.filter(a => a.unlocked).map(a => a.id);
        localStorage.setItem('brickBreakerAchievements', JSON.stringify(unlockedIds));
    }

    unlock(id) {
        const ach = this.achievements.find(a => a.id === id);
        if (ach && !ach.unlocked) {
            ach.unlocked = true;
            this.save();
            this.showNotification(ach);
        }
    }

    // NEW: Check achievements based on game state
    checkAchievements(gameStats) {
        // Score achievements
        if (gameStats.score >= 1000) this.unlock('score_1000');
        if (gameStats.score >= 2500) this.unlock('score_2500');
        if (gameStats.score >= 5000) this.unlock('score_5000');

        // Combo achievements
        if (gameStats.maxCombo >= 5) this.unlock('combo_master');
        if (gameStats.maxCombo >= 10) this.unlock('combo_god');

        // Level completion achievements
        if (gameStats.difficulty === 'easy' && gameStats.level === 5) {
            this.unlock('level_5_easy');
        }
        if (gameStats.difficulty === 'medium' && gameStats.level === 5) {
            this.unlock('level_5_medium');
        }
        if (gameStats.difficulty === 'hard' && gameStats.level === 5) {
            this.unlock('level_5_hard');
        }

        // Survival achievements
        if (gameStats.lives === gameStats.maxLives) {
            this.unlock('no_death');
        }
        if (gameStats.lives === 1) {
            this.unlock('survivor');
        }

        // Stats-based achievements
        if (this.stats.explosiveBricksDestroyed >= 10) {
            this.unlock('explosive_fan');
        }
        if (this.stats.powerUpsCollected >= 10) {
            this.unlock('powerup_collector');
        }
    }

    // NEW: Track explosive brick destruction
    trackExplosiveBrick() {
        this.stats.explosiveBricksDestroyed++;
    }

    // NEW: Track power-up collection
    trackPowerUp() {
        this.stats.powerUpsCollected++;
    }

    // NEW: Reset per-game stats
    resetGameStats() {
        this.stats.powerUpsCollected = 0;
        this.stats.explosiveBricksDestroyed = 0;
    }

    // NEW: Track level start
    trackLevelStart(lives) {
        this.stats.livesAtStart = lives;
        this.stats.livesLostThisLevel = 0;
    }

    // NEW: Track life lost
    trackLifeLost() {
        this.stats.livesLostThisLevel++;
    }

    showNotification(ach) {
        const div = document.createElement('div');
        div.className = 'achievement-notification';
        div.innerHTML = `
            <div class="icon">🏆</div>
            <div class="content">
                <div class="title">${ach.title}</div>
                <div class="desc">${ach.description}</div>
            </div>
        `;
        document.body.appendChild(div);

        // Audio
        if (typeof audioManager !== 'undefined') audioManager.playWin();

        // Animation in CSS
        setTimeout(() => {
            div.classList.add('hide');
            setTimeout(() => div.remove(), 500);
        }, 3000);
    }

    // NEW: Get all achievements for display
    getAllAchievements() {
        return this.achievements;
    }

    // NEW: Get unlock percentage
    getUnlockPercentage() {
        const unlocked = this.achievements.filter(a => a.unlocked).length;
        return Math.round((unlocked / this.achievements.length) * 100);
    }
}

const achievementManager = new AchievementManager();
