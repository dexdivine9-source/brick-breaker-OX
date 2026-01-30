class AudioManager {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
        this.isMusicPlaying = false;

        // Settings
        this.masterVolume = 0.3;
        this.musicVolume = 0.2;
        this.sfxVolume = 0.5;

        // Music Sequencer State
        this.noteIndex = 0;
        this.nextNoteTime = 0;
        this.tempo = 120;
        this.lookahead = 25.0;
        this.scheduleAheadTime = 0.1;
        this.timerID = null;
        this.currentMelodyIndex = 0;

        // --- Melodies ---
        this.melodies = [
            // 1. Retro Adventure (Standard)
            {
                name: "Retro Adventure",
                tempo: 120,
                notes: [
                    { f: 392.00, d: 0.5 }, { f: 0, d: 0.5 }, { f: 392.00, d: 0.5 }, { f: 440.00, d: 0.5 },
                    { f: 392.00, d: 0.5 }, { f: 0, d: 0.5 }, { f: 523.25, d: 1 },
                    { f: 493.88, d: 2 },
                    { f: 392.00, d: 0.5 }, { f: 0, d: 0.5 }, { f: 392.00, d: 0.5 }, { f: 440.00, d: 0.5 },
                    { f: 392.00, d: 0.5 }, { f: 0, d: 0.5 }, { f: 587.33, d: 1 },
                    { f: 523.25, d: 2 }
                ]
            },
            // 2. High Energy (Fast & Arpeggiated)
            {
                name: "High Energy",
                tempo: 150,
                notes: [
                    { f: 261.63, d: 0.25 }, { f: 329.63, d: 0.25 }, { f: 392.00, d: 0.25 }, { f: 523.25, d: 0.25 },
                    { f: 392.00, d: 0.25 }, { f: 329.63, d: 0.25 }, { f: 261.63, d: 0.5 },
                    { f: 293.66, d: 0.25 }, { f: 369.99, d: 0.25 }, { f: 440.00, d: 0.25 }, { f: 587.33, d: 0.25 },
                    { f: 440.00, d: 0.25 }, { f: 369.99, d: 0.25 }, { f: 293.66, d: 0.5 }
                ]
            },
            // 3. Chill Vibe (Slower, Lower)
            {
                name: "Chill Vibe",
                tempo: 90,
                notes: [
                    { f: 196.00, d: 1 }, { f: 261.63, d: 1 }, { f: 329.63, d: 2 },
                    { f: 293.66, d: 1 }, { f: 246.94, d: 1 }, { f: 196.00, d: 2 },
                    { f: 261.63, d: 1.5 }, { f: 293.66, d: 0.5 }, { f: 329.63, d: 1 }, { f: 392.00, d: 1 }
                ]
            }
        ];
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.isMuted) {
            this.stopMusic();
        } else {
            if (this.isMusicPlaying) this.startBackgroundMusic();
        }
        return this.isMuted;
    }

    setMelody(index) {
        if (index >= 0 && index < this.melodies.length) {
            this.currentMelodyIndex = index;
            // Update tempo immediately if playing
            this.tempo = this.melodies[index].tempo;
            // Reset note index to start fresh? Or keep playing? 
            // Better to restart for rhythm consistency
            this.noteIndex = 0;
        }
    }

    cycleMelody() {
        let next = this.currentMelodyIndex + 1;
        if (next >= this.melodies.length) next = 0;
        this.setMelody(next);
        return this.melodies[next].name;
    }

    setMusicSpeed(bpm) {
        this.tempo = bpm;
    }

    playTone(freq, type, duration, volume = 1, startTime = 0) {
        if (this.isMuted || !this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);

        gain.gain.setValueAtTime(volume * this.masterVolume, this.ctx.currentTime + startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + startTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + startTime);
        osc.stop(this.ctx.currentTime + startTime + duration);
    }

    playBrickHit() {
        this.playTone(880 + Math.random() * 200, 'sine', 0.1, this.sfxVolume);
    }

    playPaddleHit() {
        this.playTone(150, 'square', 0.05, this.sfxVolume * 0.8);
    }

    playWallHit() {
        this.playTone(800, 'triangle', 0.02, this.sfxVolume * 0.4);
    }

    playWin() {
        if (this.isMuted || !this.ctx) return;
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((note, i) => {
            this.playTone(note, 'sine', 0.2, this.sfxVolume, i * 0.1);
        });
    }

    playLose() {
        if (this.isMuted || !this.ctx) return;
        this.playTone(200, 'sawtooth', 0.8, this.sfxVolume);
    }

    playClick() {
        this.playTone(1200, 'sine', 0.05, this.sfxVolume * 0.3);
    }

    // --- Sequencer ---
    startBackgroundMusic() {
        if (this.isMuted || !this.ctx) return;

        // Ensure correct tempo is set on start
        this.tempo = this.melodies[this.currentMelodyIndex].tempo;

        if (this.timerID) cancelAnimationFrame(this.timerID);

        this.isMusicPlaying = true;
        this.nextNoteTime = this.ctx.currentTime + 0.1;
        this.scheduler();
    }

    stopMusic() {
        this.isMusicPlaying = false;
        if (this.timerID) cancelAnimationFrame(this.timerID);
    }

    scheduler() {
        if (!this.isMusicPlaying) return;

        while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.noteIndex, this.nextNoteTime);
            this.nextNote();
        }

        this.timerID = requestAnimationFrame(this.scheduler.bind(this));
    }

    nextNote() {
        const secondsPerBeat = 60.0 / this.tempo;
        this.nextNoteTime += this.currentNoteDuration * secondsPerBeat;
        this.noteIndex++;
    }

    scheduleNote(beatNumber, time) {
        if (!this.ctx) return;

        const melody = this.melodies[this.currentMelodyIndex].notes;
        const note = melody[beatNumber % melody.length];

        // Store duration for nextNote calculation
        this.currentNoteDuration = note.d;

        if (note.f > 0) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(note.f, time);

            const duration = (60.0 / this.tempo) * note.d;

            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(this.musicVolume * this.masterVolume, time + 0.05);
            gain.gain.setValueAtTime(this.musicVolume * this.masterVolume, time + duration - 0.05);
            gain.gain.linearRampToValueAtTime(0, time + duration);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(time);
            osc.stop(time + duration);
        }
    }
}

const audioManager = new AudioManager();
