import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export class ParticleSystem {
  constructor(container) {
    this.container = container;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    
    // Config
    this.isMobile = window.innerWidth < 800;
    this.particleCount = this.isMobile ? 1500 : 4000; 
    this.particleSize = this.isMobile ? 3 : 2.5;
    this.canvasSize = { w: 2048, h: 1024 }; 

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.composer = null;
    this.particles = null;
    
    // Trail System
    this.trailParticles = [];
    this.trailMaxCount = this.isMobile ? 150 : 300;
    this.trailMesh = null;
    
    // Firework System
    this.fireworks = [];
    this.fireworkMesh = null;
    this.fireworkMaxCount = this.isMobile ? 500 : 1200;
    this.fireworkParticles = []; 

    this.state = 'IDLE'; 
    this.clock = new THREE.Clock();
    
    this.mouseX = 0;
    this.mouseY = 0;
    this.targetCameraX = 0;
    this.targetCameraY = 0;

    // Interaction
    this.raycaster = new THREE.Raycaster();
    this.mouseVector = new THREE.Vector2();
    this.repelRadius = 30;
    this.isInteracting = false;
    this.interactionPos = new THREE.Vector3();

    this.init();
  }

  init() {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050510, 0.0015); 

    // Camera
    this.camera = new THREE.PerspectiveCamera(75, this.width / this.height, 0.1, 2000);
    this.camera.position.z = this.isMobile ? 80 : 60; // Further back on mobile

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    // Post Processing (Bloom)
    const renderScene = new RenderPass(this.scene, this.camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.8, 0.5, 0.7);
    bloomPass.threshold = 0.2;
    bloomPass.strength = this.isMobile ? 0.6 : 0.8; // Reduce load on mobile
    bloomPass.radius = 0.5;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(renderScene);
    this.composer.addPass(bloomPass);

    // Systems
    this.createParticles();
    this.createTrailSystem();
    this.createFireworkSystem();

    // Resize Listener
    window.addEventListener('resize', () => this.onResize());
    
    // Input Handling
    window.addEventListener('mousemove', (e) => this.handleInput(e.clientX, e.clientY));
    window.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            this.handleInput(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: false });
    
    // Click/Tap interaction for repel
    window.addEventListener('mousedown', (e) => this.startInteraction(e.clientX, e.clientY));
    window.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            this.startInteraction(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: false });
    
    window.addEventListener('mouseup', () => this.stopInteraction());
    window.addEventListener('touchend', () => this.stopInteraction());
  }

  handleInput(x, y) {
      this.mouseX = (x - this.width / 2) * 0.05;
      this.mouseY = (y - this.height / 2) * 0.05;
      
      this.mouseVector.x = (x / this.width) * 2 - 1;
      this.mouseVector.y = -(y / this.height) * 2 + 1;

      if (this.isInteracting) {
          this.updateInteractionPos();
      }
  }

  startInteraction(x, y) {
      this.isInteracting = true;
      this.handleInput(x, y);
      this.updateInteractionPos();
  }

  stopInteraction() {
      this.isInteracting = false;
  }

  updateInteractionPos() {
      this.raycaster.setFromCamera(this.mouseVector, this.camera);
      // Project ray to z=0 plane
      const targetZ = 0;
      const vec = new THREE.Vector3();
      vec.copy(this.raycaster.ray.direction);
      vec.multiplyScalar((targetZ - this.raycaster.ray.origin.z) / vec.z);
      vec.add(this.raycaster.ray.origin);
      this.interactionPos.copy(vec);
  }

  createParticles() {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.particleCount * 3);
    const targets = new Float32Array(this.particleCount * 3); // Base target
    const currentTargets = new Float32Array(this.particleCount * 3); // Modified target (e.g. repelled)
    const sizes = new Float32Array(this.particleCount);
    const colors = new Float32Array(this.particleCount * 3);
    const opacities = new Float32Array(this.particleCount);

    const color = new THREE.Color();
    const palette = [0xffffff, 0xffe9c4, 0xb1c9ff, 0x7aa0ff, 0xc084fc];

    for (let i = 0; i < this.particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 300;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 200;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 200;

      targets[i * 3] = positions[i * 3];
      targets[i * 3 + 1] = positions[i * 3 + 1];
      targets[i * 3 + 2] = positions[i * 3 + 2];
      
      currentTargets[i * 3] = positions[i * 3];
      currentTargets[i * 3 + 1] = positions[i * 3 + 1];
      currentTargets[i * 3 + 2] = positions[i * 3 + 2];

      sizes[i] = Math.random() * this.particleSize * (Math.random() > 0.9 ? 2.0 : 1.0);
      opacities[i] = 0.4 + Math.random() * 0.6;

      color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('target', new THREE.BufferAttribute(targets, 3));
    geometry.setAttribute('currentTarget', new THREE.BufferAttribute(currentTargets, 3)); // For repel logic
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));

    const material = new THREE.ShaderMaterial({
        uniforms: {
            pointTexture: { value: this.createTexture() },
            globalOpacity: { value: 1.0 }
        },
        vertexShader: `
            attribute float size;
            attribute vec3 color;
            attribute float opacity;
            varying vec3 vColor;
            varying float vOpacity;
            void main() {
                vColor = color;
                vOpacity = opacity;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * (300.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform sampler2D pointTexture;
            uniform float globalOpacity;
            varying vec3 vColor;
            varying float vOpacity;
            void main() {
                gl_FragColor = vec4(vColor, vOpacity * globalOpacity);
                gl_FragColor = gl_FragColor * texture2D(pointTexture, gl_PointCoord);
            }
        `,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        transparent: true
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  createTrailSystem() {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.trailMaxCount * 3);
    const sizes = new Float32Array(this.trailMaxCount);
    const colors = new Float32Array(this.trailMaxCount * 3);
    const opacities = new Float32Array(this.trailMaxCount);

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));

    for (let i = 0; i < this.trailMaxCount; i++) {
        this.trailParticles.push({
            active: false, life: 0,
            x: 0, y: 0, z: 0,
            vx: 0, vy: 0, vz: 0,
            r: 1, g: 0.8, b: 0.2 
        });
    }

    const material = new THREE.ShaderMaterial({
        uniforms: { pointTexture: { value: this.createTexture() } },
        vertexShader: `
            attribute float size;
            attribute vec3 color;
            attribute float opacity;
            varying vec3 vColor;
            varying float vOpacity;
            void main() {
                vColor = color;
                vOpacity = opacity;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * (300.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform sampler2D pointTexture;
            varying vec3 vColor;
            varying float vOpacity;
            void main() {
                gl_FragColor = vec4(vColor, vOpacity) * texture2D(pointTexture, gl_PointCoord);
            }
        `,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        transparent: true
    });

    this.trailMesh = new THREE.Points(geometry, material);
    this.scene.add(this.trailMesh);
  }

  createFireworkSystem() {
      const geometry = new THREE.BufferGeometry();
      const positions = new Float32Array(this.fireworkMaxCount * 3);
      const colors = new Float32Array(this.fireworkMaxCount * 3);
      const sizes = new Float32Array(this.fireworkMaxCount);
      const opacities = new Float32Array(this.fireworkMaxCount);

      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));

      for (let i = 0; i < this.fireworkMaxCount; i++) {
          this.fireworkParticles.push({
              active: false, life: 0,
              x: 0, y: 0, z: 0,
              vx: 0, vy: 0, vz: 0,
              r: 1, g: 1, b: 1
          });
      }

      const material = new THREE.ShaderMaterial({
          uniforms: { pointTexture: { value: this.createTexture() } },
          vertexShader: `
            attribute float size;
            attribute vec3 color;
            attribute float opacity;
            varying vec3 vColor;
            varying float vOpacity;
            void main() {
                vColor = color;
                vOpacity = opacity;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * (300.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
            }
          `,
          fragmentShader: `
            uniform sampler2D pointTexture;
            varying vec3 vColor;
            varying float vOpacity;
            void main() {
                gl_FragColor = vec4(vColor, vOpacity) * texture2D(pointTexture, gl_PointCoord);
            }
          `,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          transparent: true
      });

      this.fireworkMesh = new THREE.Points(geometry, material);
      this.scene.add(this.fireworkMesh);
  }

  createTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  sampleTextPoints(text, fontSize = 100) {
    const canvas = document.createElement('canvas');
    canvas.width = this.canvasSize.w;
    canvas.height = this.canvasSize.h;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.font = `bold ${fontSize}px "Segoe UI", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const points = [];

    const step = this.isMobile ? 4 : 2; 
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const i = (y * canvas.width + x) * 4;
        if (data[i] > 128) {
          const px = (x - canvas.width / 2) * 0.15;
          const py = -(y - canvas.height / 2) * 0.15; 
          // 3D Depth - Flatter for clarity
          const pz = (Math.random() - 0.5) * 2; 
          points.push(new THREE.Vector3(px, py, pz));
        }
      }
    }
    return points;
  }

  setShape(text) {
    this.state = 'FORMING';
    const points = this.sampleTextPoints(text, text.length > 5 ? 60 : 200);
    points.sort(() => Math.random() - 0.5);

    // Update base targets
    this.targetPositions = [];
    const colorAttr = this.particles.geometry.attributes.color;
    const targetAttr = this.particles.geometry.attributes.target;
    const currentTargetAttr = this.particles.geometry.attributes.currentTarget;
    
    for (let i = 0; i < this.particleCount; i++) {
        let vec;
        if (i < points.length) {
            vec = points[i];
            // Bright Gold/White for text
            colorAttr.setXYZ(i, 1.0, 0.9, 0.5); 
        } else {
            vec = new THREE.Vector3(
                (Math.random() - 0.5) * 300,
                (Math.random() - 0.5) * 200,
                (Math.random() - 0.5) * 200
            );
            // Reset to deep space colors
            const rnd = Math.random();
            if (rnd > 0.9) colorAttr.setXYZ(i, 1.0, 0.9, 0.8);
            else if (rnd > 0.6) colorAttr.setXYZ(i, 0.5, 0.6, 1.0);
            else colorAttr.setXYZ(i, 0.8, 0.5, 1.0);
        }
        
        targetAttr.setXYZ(i, vec.x, vec.y, vec.z);
        // Initially current target is same as base target
        currentTargetAttr.setXYZ(i, vec.x, vec.y, vec.z);
        
        this.targetPositions.push(vec); // Keep for reference if needed
    }
    colorAttr.needsUpdate = true;
    targetAttr.needsUpdate = true;
    currentTargetAttr.needsUpdate = true;
  }

  resetToStarfield() {
    this.state = 'IDLE';
    const colorAttr = this.particles.geometry.attributes.color;
    const targetAttr = this.particles.geometry.attributes.target;
    const currentTargetAttr = this.particles.geometry.attributes.currentTarget;

    for (let i = 0; i < this.particleCount; i++) {
        const vec = new THREE.Vector3(
            (Math.random() - 0.5) * 300,
            (Math.random() - 0.5) * 200,
            (Math.random() - 0.5) * 200
        );
        targetAttr.setXYZ(i, vec.x, vec.y, vec.z);
        currentTargetAttr.setXYZ(i, vec.x, vec.y, vec.z);
        
        // Reset colors
        const rnd = Math.random();
        if (rnd > 0.9) colorAttr.setXYZ(i, 1.0, 0.9, 0.8);
        else if (rnd > 0.6) colorAttr.setXYZ(i, 0.5, 0.6, 1.0);
        else colorAttr.setXYZ(i, 0.8, 0.5, 1.0);
    }
    colorAttr.needsUpdate = true;
    targetAttr.needsUpdate = true;
    currentTargetAttr.needsUpdate = true;
  }

  addTrailPoint(x, y) {
    const vHeight = 2 * (this.isMobile ? 80 : 60) * Math.tan((75 * Math.PI / 180) / 2); 
    const vWidth = vHeight * this.camera.aspect;

    const wx = (x / window.innerWidth - 0.5) * vWidth;
    const wy = -(y / window.innerHeight - 0.5) * vHeight;

    const count = this.isMobile ? 1 : 3;

    for (let k = 0; k < count; k++) {
        let idx = -1;
        for (let i = 0; i < this.trailMaxCount; i++) {
            if (!this.trailParticles[i].active) { idx = i; break; }
        }
        if (idx === -1) idx = Math.floor(Math.random() * this.trailMaxCount);

        const p = this.trailParticles[idx];
        p.active = true;
        p.life = 1.0;
        p.x = wx + (Math.random() - 0.5) * 2;
        p.y = wy + (Math.random() - 0.5) * 2;
        p.z = (Math.random() - 0.5) * 5; 
        p.vx = (Math.random() - 0.5) * 0.2;
        p.vy = (Math.random() - 0.5) * 0.2;
        p.vz = (Math.random() - 0.5) * 0.2;
        
        // Golden trail
        p.r = 1.0; p.g = 0.8; p.b = 0.2; 
    }
  }

  launchFirework(targetX = null, targetY = null) {
      const startX = (Math.random() - 0.5) * 100;
      const startY = -60;
      
      const tx = targetX !== null ? targetX : (Math.random() - 0.5) * 100;
      const ty = targetY !== null ? targetY : 10 + Math.random() * 30;
      
      this.explodeFirework(tx, ty, (Math.random() - 0.5) * 40);
  }

  explodeFirework(x, y, z) {
      const baseHue = Math.random();
      const count = (this.isMobile ? 50 : 100) + Math.random() * 50;
      
      for (let k = 0; k < count; k++) {
          let idx = -1;
          for (let i = 0; i < this.fireworkMaxCount; i++) {
              if (!this.fireworkParticles[i].active) { idx = i; break; }
          }
          if (idx === -1) break; 

          const p = this.fireworkParticles[idx];
          p.active = true;
          p.life = 1.0 + Math.random() * 0.8; // Varied life
          p.x = x; p.y = y; p.z = z;
          
          // Sphere burst
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = (0.2 + Math.random() * 0.8) * 0.8; // Delicate speed
          
          p.vx = speed * Math.sin(phi) * Math.cos(theta);
          p.vy = speed * Math.sin(phi) * Math.sin(theta);
          p.vz = speed * Math.cos(phi);

          // Physics properties for variety
          p.drag = 0.95 + Math.random() * 0.03; 
          p.gravity = 0.01 + Math.random() * 0.01;

          // Color variation
          const color = new THREE.Color();
          color.setHSL(baseHue + (Math.random() - 0.5) * 0.1, 0.8, 0.6);
          p.r = color.r; p.g = color.g; p.b = color.b;
      }
  }

  updateTrail() {
    const positions = this.trailMesh.geometry.attributes.position.array;
    const sizes = this.trailMesh.geometry.attributes.size.array;
    const colors = this.trailMesh.geometry.attributes.color.array;
    const opacities = this.trailMesh.geometry.attributes.opacity.array;

    for (let i = 0; i < this.trailMaxCount; i++) {
        const p = this.trailParticles[i];
        if (p.active) {
            p.x += p.vx; p.y += p.vy; p.z += p.vz;
            p.life -= 0.02;

            if (p.life <= 0) {
                p.active = false; opacities[i] = 0;
            } else {
                positions[i * 3] = p.x;
                positions[i * 3 + 1] = p.y;
                positions[i * 3 + 2] = p.z;
                sizes[i] = p.life * 5.0;
                colors[i * 3] = p.r; colors[i * 3 + 1] = p.g; colors[i * 3 + 2] = p.b;
                opacities[i] = p.life;
            }
        } else {
            opacities[i] = 0;
        }
    }
    this.trailMesh.geometry.attributes.position.needsUpdate = true;
    this.trailMesh.geometry.attributes.size.needsUpdate = true;
    this.trailMesh.geometry.attributes.color.needsUpdate = true;
    this.trailMesh.geometry.attributes.opacity.needsUpdate = true;
  }

  updateFireworks() {
      const positions = this.fireworkMesh.geometry.attributes.position.array;
      const sizes = this.fireworkMesh.geometry.attributes.size.array;
      const colors = this.fireworkMesh.geometry.attributes.color.array;
      const opacities = this.fireworkMesh.geometry.attributes.opacity.array;
      
      for (let i = 0; i < this.fireworkMaxCount; i++) {
          const p = this.fireworkParticles[i];
          if (p.active) {
              p.x += p.vx;
              p.y += p.vy;
              p.z += p.vz;
              p.vy -= p.gravity || 0.015; 
              p.vx *= p.drag || 0.96; 
              p.vz *= p.drag || 0.96;
              p.life -= 0.008; 

              if (p.life <= 0) {
                  p.active = false; opacities[i] = 0;
              } else {
                  positions[i * 3] = p.x;
                  positions[i * 3 + 1] = p.y;
                  positions[i * 3 + 2] = p.z;
                  sizes[i] = p.life * 4.0; // Smaller, delicate
                  colors[i * 3] = p.r; colors[i * 3 + 1] = p.g; colors[i * 3 + 2] = p.b;
                  opacities[i] = p.life;
              }
          } else {
              opacities[i] = 0;
          }
      }
      this.fireworkMesh.geometry.attributes.position.needsUpdate = true;
      this.fireworkMesh.geometry.attributes.size.needsUpdate = true;
      this.fireworkMesh.geometry.attributes.color.needsUpdate = true;
      this.fireworkMesh.geometry.attributes.opacity.needsUpdate = true;
  }

  update() {
    const time = this.clock.getElapsedTime();
    const positions = this.particles.geometry.attributes.position.array;
    const targets = this.particles.geometry.attributes.target.array;
    const currentTargets = this.particles.geometry.attributes.currentTarget.array;
    
    // Parallax
    this.targetCameraX = this.mouseX * 0.3;
    this.targetCameraY = this.mouseY * 0.3;
    this.camera.position.x += (this.targetCameraX - this.camera.position.x) * 0.05;
    this.camera.position.y += (this.targetCameraY - this.camera.position.y) * 0.05;
    this.camera.lookAt(0, 0, 0);

    const lerpFactor = 0.08;

    for (let i = 0; i < this.particleCount; i++) {
        const px = positions[i * 3];
        const py = positions[i * 3 + 1];
        const pz = positions[i * 3 + 2];

        // Base Target
        const tx = targets[i * 3];
        const ty = targets[i * 3 + 1];
        const tz = targets[i * 3 + 2];

        // Calculate Repel
        if (this.isInteracting && this.state === 'FORMING') {
            const dx = tx - this.interactionPos.x;
            const dy = ty - this.interactionPos.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < this.repelRadius) {
                const force = (this.repelRadius - dist) / this.repelRadius;
                const angle = Math.atan2(dy, dx);
                const repelStrength = 40 * force;
                
                currentTargets[i * 3] = tx + Math.cos(angle) * repelStrength;
                currentTargets[i * 3 + 1] = ty + Math.sin(angle) * repelStrength;
                currentTargets[i * 3 + 2] = tz + (Math.random()-0.5) * repelStrength; // scatter z
            } else {
                // Return to base
                currentTargets[i * 3] += (tx - currentTargets[i * 3]) * 0.1;
                currentTargets[i * 3 + 1] += (ty - currentTargets[i * 3 + 1]) * 0.1;
                currentTargets[i * 3 + 2] += (tz - currentTargets[i * 3 + 2]) * 0.1;
            }
        } else {
             // Return to base quickly if not interacting
             currentTargets[i * 3] += (tx - currentTargets[i * 3]) * 0.2;
             currentTargets[i * 3 + 1] += (ty - currentTargets[i * 3 + 1]) * 0.2;
             currentTargets[i * 3 + 2] += (tz - currentTargets[i * 3 + 2]) * 0.2;
        }

        const ctx = currentTargets[i * 3];
        const cty = currentTargets[i * 3 + 1];
        const ctz = currentTargets[i * 3 + 2];

        if (this.state === 'IDLE') {
            positions[i * 3] -= 0.03; 
            positions[i * 3 + 2] += Math.sin(time * 0.2 + i) * 0.05; 
            if (positions[i * 3] < -150) positions[i * 3] = 150; 
            positions[i * 3 + 1] += Math.sin(time * 0.5 + i) * 0.02;
        } else if (this.state === 'FORMING') {
            positions[i * 3] += (ctx - px) * lerpFactor;
            positions[i * 3 + 1] += (cty - py) * lerpFactor;
            positions[i * 3 + 2] += (ctz - pz) * lerpFactor;
            
            // Jitter
            positions[i * 3] += (Math.random() - 0.5) * 0.02;
            positions[i * 3 + 1] += (Math.random() - 0.5) * 0.02;
            positions[i * 3 + 2] += (Math.random() - 0.5) * 0.02;
        }
    }

    if (this.state === 'FORMING') {
        this.particles.material.uniforms.globalOpacity.value = 1.0; 
    }

    this.particles.geometry.attributes.position.needsUpdate = true;
    
    this.updateTrail();
    this.updateFireworks();

    this.composer.render();
  }

  onResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isMobile = window.innerWidth < 800;
    
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.composer.setSize(this.width, this.height);
  }
}
