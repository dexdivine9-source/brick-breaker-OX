// firebase-config.js - Firebase Setup & Global Leaderboard Manager

class GlobalLeaderboard {
    constructor() {
        this.db = null;
        this.initialized = false;
        this.isOnline = false;

        this.firebaseConfig = {
            apiKey: "AIzaSyCFqBxWY_9K2jZKEFLdAPFVmWK4TKBTesI",
            authDomain: "brick-breaker-ox.firebaseapp.com",
            projectId: "brick-breaker-ox",
            storageBucket: "brick-breaker-ox.firebasestorage.app",
            messagingSenderId: "1030386816316",
            appId: "1:1030386816316:web:511c01426264db6b3cba39"
        };
    }

    async init() {
        try {
            // Check if Firebase is loaded
            if (typeof firebase === 'undefined') {
                console.warn('Firebase not loaded. Running in offline mode.');
                this.isOnline = false;
                return false;
            }

            // Initialize Firebase
            if (!firebase.apps.length) {
                firebase.initializeApp(this.firebaseConfig);
            }

            this.db = firebase.firestore();
            this.initialized = true;
            this.isOnline = true;

            console.log('✅ Firebase connected - Global leaderboard active!');
            return true;
        } catch (error) {
            console.warn('Firebase initialization failed:', error);
            this.isOnline = false;
            return false;
        }
    }

    // Submit score to global leaderboard
    async submitScore(playerData) {
        if (!this.isOnline || !this.db) {
            console.log('Offline mode - saving locally only');
            return false;
        }

        try {
            const scoreData = {
                name: playerData.name || 'Anonymous',
                score: playerData.score,
                difficulty: playerData.difficulty,
                level: playerData.level,
                maxCombo: playerData.maxCombo || 0,
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                date: new Date().toLocaleDateString()
            };

            await this.db.collection('leaderboard').add(scoreData);
            console.log('✅ Score submitted to global leaderboard!');
            return true;
        } catch (error) {
            console.error('Error submitting score:', error);
            return false;
        }
    }

    // Get top global scores (all difficulties combined)
    async getTopScores(limit = 100) {
        if (!this.isOnline || !this.db) {
            return [];
        }

        try {
            const snapshot = await this.db.collection('leaderboard')
                .orderBy('score', 'desc')
                .limit(limit)
                .get();

            const scores = [];
            snapshot.forEach(doc => {
                scores.push({
                    id: doc.id,
                    ...doc.data()
                });
            });

            return scores;
        } catch (error) {
            console.error('Error fetching global scores:', error);
            return [];
        }
    }

    // Get top scores for specific difficulty
    async getTopScoresByDifficulty(difficulty, limit = 50) {
        if (!this.isOnline || !this.db) {
            return [];
        }

        try {
            const snapshot = await this.db.collection('leaderboard')
                .where('difficulty', '==', difficulty)
                .orderBy('score', 'desc')
                .limit(limit)
                .get();

            const scores = [];
            snapshot.forEach(doc => {
                scores.push({
                    id: doc.id,
                    ...doc.data()
                });
            });

            return scores;
        } catch (error) {
            console.error('Error fetching difficulty scores:', error);
            return [];
        }
    }

    // Get today's top scores
    async getTodayTopScores(limit = 20) {
        if (!this.isOnline || !this.db) {
            return [];
        }

        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const snapshot = await this.db.collection('leaderboard')
                .where('timestamp', '>=', today)
                .orderBy('timestamp', 'desc')
                .orderBy('score', 'desc')
                .limit(limit)
                .get();

            const scores = [];
            snapshot.forEach(doc => {
                scores.push({
                    id: doc.id,
                    ...doc.data()
                });
            });

            return scores;
        } catch (error) {
            console.error('Error fetching today scores:', error);
            return [];
        }
    }

    // Real-time listener for leaderboard updates
    subscribeToLeaderboard(callback, limit = 50) {
        if (!this.isOnline || !this.db) {
            return null;
        }

        try {
            return this.db.collection('leaderboard')
                .orderBy('score', 'desc')
                .limit(limit)
                .onSnapshot(snapshot => {
                    const scores = [];
                    snapshot.forEach(doc => {
                        scores.push({
                            id: doc.id,
                            ...doc.data()
                        });
                    });
                    callback(scores);
                });
        } catch (error) {
            console.error('Error subscribing to leaderboard:', error);
            return null;
        }
    }

    // Get player's rank
    async getPlayerRank(score) {
        if (!this.isOnline || !this.db) {
            return null;
        }

        try {
            const snapshot = await this.db.collection('leaderboard')
                .where('score', '>', score)
                .get();

            return snapshot.size + 1; // Rank is number of higher scores + 1
        } catch (error) {
            console.error('Error getting rank:', error);
            return null;
        }
    }

    // Get total number of players
    async getTotalPlayers() {
        if (!this.isOnline || !this.db) {
            return 0;
        }

        try {
            // Get unique player names (approximate count)
            const snapshot = await this.db.collection('leaderboard')
                .orderBy('score', 'desc')
                .limit(1000)
                .get();

            const uniquePlayers = new Set();
            snapshot.forEach(doc => {
                uniquePlayers.add(doc.data().name);
            });

            return uniquePlayers.size;
        } catch (error) {
            console.error('Error getting total players:', error);
            return 0;
        }
    }

    // Clean up old scores (call this periodically to manage DB size)
    async cleanupOldScores(daysToKeep = 30) {
        if (!this.isOnline || !this.db) {
            return;
        }

        try {
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

            const snapshot = await this.db.collection('leaderboard')
                .where('timestamp', '<', cutoffDate)
                .orderBy('timestamp', 'asc')
                .limit(100) // Process in batches
                .get();

            const batch = this.db.batch();
            snapshot.forEach(doc => {
                batch.delete(doc.ref);
            });

            await batch.commit();
            console.log(`Cleaned up ${snapshot.size} old scores`);
        } catch (error) {
            console.error('Error cleaning up scores:', error);
        }
    }
}

// Create global instance
const globalLeaderboard = new GlobalLeaderboard();

// Initialize Firebase when page loads
window.addEventListener('DOMContentLoaded', async () => {
    await globalLeaderboard.init();
});
