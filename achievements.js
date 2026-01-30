class AchievementManager {
    constructor() {
        this.achievements = [
            { id: 'first_win', title: 'First Victory', description: 'Win your first game', unlocked: false },
            { id: 'score_1000', title: 'High Roller', description: 'Score 1000 points', unlocked: false },
            { id: 'clean_sweep', title: 'Clean Sweep', description: 'Win without losing a life', unlocked: false } // Note: Lives logic to be implemented or simplified context
        ];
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
        if (typeof audioManager !== 'undefined') audioManager.playWin(); // Or specific sound

        // Animation in CSS
        setTimeout(() => {
            div.classList.add('hide');
            setTimeout(() => div.remove(), 500);
        }, 3000);
    }
}

const achievementManager = new AchievementManager();
