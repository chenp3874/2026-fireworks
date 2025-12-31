import { ParticleSystem } from './particles.js';

class App {
  constructor() {
    if (!this.checkWebGL()) {
      document.getElementById('no-webgl').classList.remove('hidden');
      document.getElementById('ui-layer').classList.add('hidden');
      return;
    }

    this.particles = new ParticleSystem(document.getElementById('canvas-container'));
    
    this.ui = {
      loading: document.getElementById('loading-screen'),
      start: document.getElementById('start-screen'),
      progress: document.getElementById('progress-fill'),
      loadingText: document.getElementById('loading-text')
    };

    this.init();
  }

  checkWebGL() {
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }

  async init() {
    // Fake loading progress
    let progress = 0;
    const interval = setInterval(() => {
      progress += 5;
      if (progress > 100) progress = 100;
      this.ui.progress.style.width = `${progress}%`;
      
      if (progress === 100) {
        clearInterval(interval);
        setTimeout(() => {
            this.ui.loading.classList.add('hidden');
            this.ui.start.classList.remove('hidden');
        }, 500);
      }
    }, 50);

    document.getElementById('start-btn').addEventListener('click', () => this.startExperience());

    // Trail Interactions
    window.addEventListener('mousemove', (e) => {
        this.particles.addTrailPoint(e.clientX, e.clientY);
    });
    
    window.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            this.particles.addTrailPoint(e.touches[0].clientX, e.touches[0].clientY);
        }
    });
  }

  startExperience() {
    this.ui.start.classList.add('hidden');
    this.runSequence();
    this.loop();
  }

  runSequence() {
    const sequence = [
        { text: '5', delay: 0 },
        { text: '4', delay: 1500 },
        { text: '3', delay: 3000 },
        { text: '2', delay: 4500 },
        { text: '1', delay: 6000 },
        { text: '2026 Happy New Year', delay: 7500 }
    ];

    sequence.forEach(item => {
        setTimeout(() => {
            if (item.text === '2026 Happy New Year') {
                // Finale
                this.particles.setShape("2026\nHappy New Year!");
                
                // Fireworks Barrage (Loop indefinitely but slower)
                setInterval(() => {
                    if(Math.random() > 0.3) {
                        // Target random positions around the text
                        // Text is roughly x: -150 to 150, y: -75 to 75
                        const targetX = (Math.random() - 0.5) * 350; 
                        const targetY = (Math.random() - 0.5) * 150;
                        this.particles.launchFirework(targetX, targetY);
                    }
                }, 1200); // Slower frequency

                // Do NOT reset to starfield. Keep text permanent.
            } else {
                this.particles.setShape(item.text);
            }
        }, item.delay);
    });
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    this.particles.update();
  }
}

new App();
