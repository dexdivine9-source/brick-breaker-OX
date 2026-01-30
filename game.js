const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const scoreContainer = document.getElementById('scoreContainer');
const welcomeScreen = document.getElementById('welcomeScreen');
const difficultyScreen = document.getElementById('difficultyScreen');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const gameWonScreen = document.getElementById('gameWonScreen');
const leaderboardScreen = document.getElementById('leaderboardScreen');
const finalScoreLost = document.getElementById('finalScoreLost');
const finalScoreWon = document.getElementById('finalScoreWon');
const difficultyLabel = document.getElementById('difficultyLabel');
const soundToggle = document.getElementById('soundToggle');

let gameState = 'welcome';
let score = 0;
let animationId = null;
let currentDifficulty = 'medium';
let isPaused = false;
let previousGameState = '';

// Sound Toggle
soundToggle.addEventListener('click', () => {
    audioManager.init(); // Ensure context is ready
    const isMuted = audioManager.toggleMute();
    soundToggle.textContent = isMuted ? '🔇' : '🔊';
    soundToggle.style.opacity = isMuted ? '0.5' : '1';
});

// Interactive Elements Audio Init
document.addEventListener('click', () => {
    audioManager.init();
}, { once: true });

// Responsive canvas sizing
function resizeCanvas() {
    const container = document.querySelector('.game-area');
    const containerWidth = container.offsetWidth;
    const scale = Math.min(containerWidth / 600, 1);
    canvas.style.width = (600 * scale) + 'px';
    canvas.style.height = (600 * scale) + 'px';
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const difficulties = {
    easy: { ballSpeed: 3, rows: 3, cols: 6, label: 'Easy' },
    medium: { ballSpeed: 4, rows: 5, cols: 8, label: 'Medium' },
    hard: { ballSpeed: 5.5, rows: 6, cols: 10, label: 'Hard' }
};

const game = {
    paddle: { x: 250, y: 550, width: 100, height: 10, speed: 8, originalWidth: 100 },
    ball: { x: 300, y: 300, radius: 8, dx: 4, dy: -4, originalSpeed: 4 },
    bricks: [],
    powerUps: [],
    keys: {},
    touchLeft: false,
    touchRight: false,
    touchActive: false,
    touchStartX: 0,
    touchCurrentX: 0,
    activeEffects: {
        widePaddle: false,
        slowBall: false
    }
};

class PowerUp {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.speed = 3;

        const types = ['wide', 'slow', 'bonus'];
        this.type = types[Math.floor(Math.random() * types.length)];

        switch (this.type) {
            case 'wide': this.text = '↔️'; this.color = '#10b981'; break;
            case 'slow': this.text = '🐌'; this.color = '#3b82f6'; break;
            case 'bonus': this.text = '💎'; this.color = '#fbbf24'; break;
        }
    }

    update() {
        this.y += this.speed;
    }

    draw(ctx) {
        ctx.font = '24px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.text, this.x + 15, this.y + 15);
    }
}

const visualFX = typeof VisualFX !== 'undefined' ? new VisualFX(canvas, ctx) : null;

// Initialize bricks based on difficulty
function initBricks() {
    const bricks = [];
    const diff = difficulties[currentDifficulty];
    const rows = diff.rows;
    const cols = diff.cols;
    const brickWidth = (600 - (cols + 1) * 10) / cols;
    const brickHeight = 20;
    const padding = 10;
    const offsetX = padding;
    const offsetY = 50;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            let type = 'normal';
            let hp = 1;
            let color = `hsl(${row * 40}, 70%, 60%)`;
            let text = '';

            // Randomly assign special types
            const rand = Math.random();
            if (rand < 0.05) {
                type = 'explosive';
                hp = 1;
                color = '#ef4444'; // Red
                text = '🧨';
            } else if (rand < 0.25) {
                type = 'hard';
                hp = 2; // Requires 2 hits
                color = '#9ca3af'; // Grey
                text = '🛡️';
            }

            bricks.push({
                x: offsetX + col * (brickWidth + padding),
                y: offsetY + row * (brickHeight + padding),
                width: brickWidth,
                height: brickHeight,
                visible: true,
                color: color,
                type: type,
                hp: hp,
                maxHp: hp,
                text: text
            });
        }
    }
    game.bricks = bricks;
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
    game.keys[e.key] = true;
});

window.addEventListener('keyup', (e) => {
    game.keys[e.key] = false;
});

// Touch drag/swipe controls for mobile on canvas
canvas.addEventListener('touchstart', (e) => {
    if (gameState !== 'playing') return;
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    game.touchStartX = (touch.clientX - rect.left) * scaleX;
    game.touchCurrentX = game.touchStartX;
    game.touchActive = true;
});

canvas.addEventListener('touchmove', (e) => {
    if (gameState !== 'playing' || !game.touchActive) return;
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    game.touchCurrentX = (touch.clientX - rect.left) * scaleX;
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    game.touchActive = false;
    game.touchStartX = 0;
    game.touchCurrentX = 0;
});

canvas.addEventListener('touchcancel', (e) => {
    e.preventDefault();
    game.touchActive = false;
    game.touchStartX = 0;
    game.touchCurrentX = 0;
});

// Screen Management with Transitions
// Screen Management with Transitions
function switchScreen(screenToShow) {
    const screens = [welcomeScreen, difficultyScreen, startScreen, gameOverScreen, gameWonScreen, leaderboardScreen, document.getElementById('pauseScreen')];

    screens.forEach(s => {
        if (s === screenToShow) {
            s.classList.remove('hidden');
        } else {
            s.classList.add('hidden');
        }
    });
}

// Pause Management
function togglePause() {
    if (gameState !== 'playing' && gameState !== 'paused') return;

    const pauseBtn = document.getElementById('pauseBtn');
    const pauseScreen = document.getElementById('pauseScreen');
    const mobileControls = document.getElementById('mobileControls');

    if (!isPaused) {
        // Pause
        isPaused = true;
        previousGameState = gameState;
        gameState = 'paused';
        cancelAnimationFrame(animationId);

        pauseScreen.classList.remove('hidden');
        scoreContainer.classList.add('hidden');
        pauseBtn.innerHTML = '▶️';

        if (typeof audioManager !== 'undefined') {
            audioManager.stopMusic();
            audioManager.playClick();
        }
    } else {
        // Resume
        isPaused = false;
        gameState = 'playing';

        pauseScreen.classList.add('hidden');
        scoreContainer.classList.remove('hidden');
        pauseBtn.innerHTML = '⏸️';

        if (typeof audioManager !== 'undefined') {
            audioManager.startBackgroundMusic();
            audioManager.playClick();
        }

        gameLoop();
    }
}

function restartGame() {
    togglePause(); // Unpause first to state reset works
    startGame();
}

function quitGame() {
    isPaused = false;
    document.getElementById('pauseBtn').classList.add('hidden');
    showWelcomeScreen();
}

function cycleMusic() {
    const musicBtn = document.getElementById('musicBtn');
    if (typeof audioManager !== 'undefined') {
        const musicName = audioManager.cycleMelody();
        musicBtn.textContent = musicName;
        audioManager.playClick();
    }
}

// Keyboard Controls Update - Added Spacebar for pause
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p' || e.key === ' ') {
        e.preventDefault(); // Prevent spacebar from scrolling page
        togglePause();
    }
    game.keys[e.key] = true;
});

function showWelcomeScreen() {
    switchScreen(welcomeScreen);
    scoreContainer.classList.add('hidden');
    gameState = 'welcome';
    if (typeof audioManager !== 'undefined') audioManager.playClick();
}

function showDifficultyScreen() {
    switchScreen(difficultyScreen);
    scoreContainer.classList.add('hidden');
    gameState = 'difficulty';
    if (typeof audioManager !== 'undefined') audioManager.playClick();
}

function selectDifficulty(difficulty) {
    currentDifficulty = difficulty;
    difficultyLabel.textContent = difficulties[difficulty].label;
    showStartScreen();
    if (typeof audioManager !== 'undefined') audioManager.playClick();
}

function showStartScreen() {
    switchScreen(startScreen);
    scoreContainer.classList.add('hidden');
    gameState = 'start';
}

function hideAllScreens() {
    // Helper function no longer needed directly as switchScreen handles it, 
    // but kept for compatibility if needed.
    const screens = [welcomeScreen, difficultyScreen, startScreen, gameOverScreen, gameWonScreen, leaderboardScreen];
    screens.forEach(s => s.classList.add('hidden'));
}

// Game loop
function gameLoop() {
    if (gameState !== 'playing') return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (visualFX) visualFX.update();

    // Move ball
    game.ball.x += game.ball.dx;
    game.ball.y += game.ball.dy;

    // Add trail
    if (visualFX) visualFX.addTrail(game.ball.x, game.ball.y);

    // Move paddle (keyboard or touch drag)
    if (game.keys['ArrowLeft'] && game.paddle.x > 0) {
        game.paddle.x -= game.paddle.speed;
    }

    if (game.keys['ArrowRight'] && game.paddle.x < canvas.width - game.paddle.width) {
        game.paddle.x += game.paddle.speed;
    }

    // Touch drag control - follow finger position
    if (game.touchActive) {
        const targetX = game.touchCurrentX - game.paddle.width / 2;
        // Smooth follow with constraints
        if (targetX >= 0 && targetX <= canvas.width - game.paddle.width) {
            game.paddle.x = targetX;
        } else if (targetX < 0) {
            game.paddle.x = 0;
        } else {
            game.paddle.x = canvas.width - game.paddle.width;
        }
    }

    // Move ball
    game.ball.x += game.ball.dx;
    game.ball.y += game.ball.dy;

    // Ball collision with walls
    if (game.ball.x + game.ball.radius > canvas.width || game.ball.x - game.ball.radius < 0) {
        game.ball.dx *= -1;
        if (typeof audioManager !== 'undefined') audioManager.playWallHit();
        if (visualFX) visualFX.triggerShake(5, 5);
    }

    if (game.ball.y - game.ball.radius < 0) {
        game.ball.dy *= -1;
        if (typeof audioManager !== 'undefined') audioManager.playWallHit();
    }

    // Ball collision with paddle
    if (
        game.ball.y + game.ball.radius > game.paddle.y &&
        game.ball.x > game.paddle.x &&
        game.ball.x < game.paddle.x + game.paddle.width &&
        game.ball.dy > 0
    ) {
        game.ball.dy *= -1;
        const hitPos = (game.ball.x - game.paddle.x) / game.paddle.width;
        game.ball.dx = (hitPos - 0.5) * 8;
        if (typeof audioManager !== 'undefined') audioManager.playPaddleHit();
        if (visualFX) visualFX.triggerShake(5, 5);
    }

    // Ball falls below paddle - game over
    if (game.ball.y - game.ball.radius > canvas.height) {
        gameState = 'lost';
        finalScoreLost.textContent = score;
        gameOverScreen.classList.remove('hidden');
        scoreContainer.classList.add('hidden');
        if (typeof audioManager !== 'undefined') {
            audioManager.playLose();
            audioManager.stopMusic();
        }
        return;
    }

    // Ball collision with bricks
    let newScore = 0;
    game.bricks.forEach(brick => {
        if (!brick.visible) return;

        if (
            game.ball.x > brick.x &&
            game.ball.x < brick.x + brick.width &&
            game.ball.y > brick.y &&
            game.ball.y < brick.y + brick.height
        ) {
            game.ball.dy *= -1;

            // Handle HP
            brick.hp--;

            if (brick.type === 'hard' && brick.hp === 1) {
                // Cracked appearance
                brick.color = '#d1d5db';
                if (typeof audioManager !== 'undefined') audioManager.playWallHit(); // Different sound for armor hit
            }

            if (brick.hp <= 0) {
                brick.visible = false;
                newScore += 10;

                // Audio & Visuals
                if (typeof audioManager !== 'undefined') audioManager.playBrickHit();
                if (visualFX) {
                    visualFX.explode(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color);
                    visualFX.triggerShake(3, 3);
                    showScorePopup(brick.x, brick.y, 10);
                }

                // Explosive Logic
                if (brick.type === 'explosive') {
                    explodeNeighbors(game.bricks.indexOf(brick));
                    if (visualFX) visualFX.triggerShake(10, 10); // Big shake
                }

                // Spawn PowerUp (15% chance)
                if (Math.random() < 0.15) {
                    game.powerUps.push(new PowerUp(brick.x, brick.y));
                }
            }
        }
    });

    if (newScore > 0) {
        score += newScore;
        scoreElement.textContent = score;
    }

    // Update & Draw PowerUps
    game.powerUps.forEach((p, index) => {
        p.update();
        p.draw(ctx);

        // Collision with Paddle
        if (
            p.y + p.height >= game.paddle.y &&
            p.y <= game.paddle.y + game.paddle.height &&
            p.x + p.width >= game.paddle.x &&
            p.x <= game.paddle.x + game.paddle.width
        ) {
            // Apply Effect
            activatePowerUp(p.type);
            game.powerUps.splice(index, 1);
            if (typeof audioManager !== 'undefined') audioManager.playWin(); // Use win sound as pickup sound
            if (visualFX) showScorePopup(game.paddle.x, game.paddle.y - 20, p.text);
        }

        // Remove if off screen
        if (p.y > canvas.height) {
            game.powerUps.splice(index, 1);
        }
    });

    // Check win condition
    if (game.bricks.every(brick => !brick.visible)) {
        gameState = 'won';
        finalScoreWon.textContent = score;
        gameWonScreen.classList.remove('hidden');
        scoreContainer.classList.add('hidden');
        if (typeof audioManager !== 'undefined') {
            audioManager.playWin();
            audioManager.stopMusic();
        }
        if (typeof achievementManager !== 'undefined') {
            achievementManager.unlock('first_win');
            if (score >= 1000) achievementManager.unlock('score_1000');
        }
        return;
    }

    // Draw bricks
    game.bricks.forEach(brick => {
        if (brick.visible) {
            ctx.fillStyle = brick.color;
            ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);

            // Draw Icon
            if (brick.text) {
                ctx.fillStyle = '#fff';
                ctx.font = '12px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(brick.text, brick.x + brick.width / 2, brick.y + brick.height / 2);
            }
        }
    });

    // Draw paddle
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(game.paddle.x, game.paddle.y, game.paddle.width, game.paddle.height);

    // Draw ball
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ef4444';
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(game.ball.x, game.ball.y, game.ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (visualFX) visualFX.draw();

    animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
    hideAllScreens();
    scoreContainer.classList.remove('hidden');
    document.getElementById('pauseBtn').classList.remove('hidden');
    document.getElementById('pauseBtn').innerHTML = '⏸️';

    // Init Audio Context and Start Music
    if (typeof audioManager !== 'undefined') {
        audioManager.init();
        audioManager.startBackgroundMusic();
        audioManager.playClick();
    }

    // Reset game state
    const diff = difficulties[currentDifficulty];
    game.paddle.x = 250;
    game.ball.x = 300;
    game.ball.y = 300;
    game.ball.dx = diff.ballSpeed;
    game.ball.dy = -diff.ballSpeed;

    // Reset bricks
    initBricks();
    game.powerUps = [];
    game.activeEffects = { widePaddle: false, slowBall: false };
    game.paddle.width = game.paddle.originalWidth;

    score = 0;
    scoreElement.textContent = score;
    gameState = 'playing';

    gameLoop();
}

// Leaderboard functions
function getLeaderboard() {
    const data = localStorage.getItem('brickBreakerLeaderboard');
    return data ? JSON.parse(data) : [];
}

function saveLeaderboard(leaderboard) {
    localStorage.setItem('brickBreakerLeaderboard', JSON.stringify(leaderboard));
}

function saveScore(status) {
    const nameInput = status === 'won' ?
        document.getElementById('playerNameWon') :
        document.getElementById('playerNameLost');

    const playerName = nameInput.value.trim() || 'Anonymous';

    const leaderboard = getLeaderboard();
    leaderboard.push({
        name: playerName,
        score: score,
        difficulty: currentDifficulty,
        date: new Date().toLocaleDateString()
    });

    leaderboard.sort((a, b) => b.score - a.score);
    const topScores = leaderboard.slice(0, 10);
    saveLeaderboard(topScores);

    showLeaderboard();
}

function showLeaderboard() {
    hideAllScreens();
    leaderboardScreen.classList.remove('hidden');
    scoreContainer.classList.add('hidden');

    const leaderboard = getLeaderboard();
    const leaderboardList = document.getElementById('leaderboardList');

    if (leaderboard.length === 0) {
        leaderboardList.innerHTML = '<div class="leaderboard-entry">No scores yet!</div>';
    } else {
        leaderboardList.innerHTML = leaderboard.slice(0, 5).map((entry, index) => `
            <div class="leaderboard-entry ${index === 0 ? 'top' : ''}">
                <span>${index + 1}. ${entry.name} (${entry.difficulty})</span>
                <span>${entry.score}</span>
            </div>
        `).join('');
    }
}

// Helper: Score Popup
function showScorePopup(x, y, points) {
    const popup = document.createElement('div');
    popup.className = 'score-popup';
    popup.textContent = `+${points}`;
    popup.style.left = `${x}px`;
    popup.style.top = `${y}px`;

    // Adjust position relative to game container
    const container = document.querySelector('.game-area');
    container.appendChild(popup);

    // Remove after animation
    setTimeout(() => {
        if (popup.parentElement) popup.parentElement.removeChild(popup);
    }, 800);
}

// Explosive Brick Logic
function explodeNeighbors(index) {
    const explosionRadius = 70; // px
    const centerBrick = game.bricks[index];
    const centerX = centerBrick.x + centerBrick.width / 2;
    const centerY = centerBrick.y + centerBrick.height / 2;

    game.bricks.forEach(brick => {
        if (!brick.visible) return;
        const bCenterX = brick.x + brick.width / 2;
        const bCenterY = brick.y + brick.height / 2;
        const dist = Math.sqrt((centerX - bCenterX) ** 2 + (centerY - bCenterY) ** 2);

        if (dist < explosionRadius) {
            brick.hp = 0; // Destroy immediately
            brick.visible = false;
            score += 10;
            scoreElement.textContent = score;
            if (visualFX) visualFX.explode(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color);
        }
    });
}

// PowerUp Logic
function activatePowerUp(type) {
    switch (type) {
        case 'wide':
            if (!game.activeEffects.widePaddle) {
                game.activeEffects.widePaddle = true;
                game.paddle.width = 200; // Double width
                setTimeout(() => {
                    game.paddle.width = game.paddle.originalWidth;
                    game.activeEffects.widePaddle = false;
                }, 10000); // 10 seconds
            }
            break;
        case 'slow':
            if (!game.activeEffects.slowBall) {
                game.activeEffects.slowBall = true;
                const oldDx = game.ball.dx;
                const oldDy = game.ball.dy;
                // Slow down by 50%
                game.ball.dx *= 0.5;
                game.ball.dy *= 0.5;
                setTimeout(() => {
                    // Restore speed (preserving direction if it changed)
                    const speed = Math.sqrt(oldDx * oldDx + oldDy * oldDy);
                    // Simple restoration logic: re-normalize vector to original speed
                    const currentSpeed = Math.sqrt(game.ball.dx * game.ball.dx + game.ball.dy * game.ball.dy);
                    if (currentSpeed > 0) {
                        game.ball.dx = (game.ball.dx / currentSpeed) * speed;
                        game.ball.dy = (game.ball.dy / currentSpeed) * speed;
                    }
                    game.activeEffects.slowBall = false;
                }, 5000); // 5 seconds
            }
            break;
        case 'bonus':
            score += 50;
            scoreElement.textContent = score;
            showScorePopup(250, 100, 50);
            break;
    }
}

// Initialize on load
initBricks();
