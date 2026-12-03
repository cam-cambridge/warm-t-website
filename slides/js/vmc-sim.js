/* ==========================================================================
   WARM-T Interactive Physics & Animation Engines (HTML5 Canvas)
   1. HeroCanvas: Ambient interactive whole-arm VMC sculpture (Slide 1)
   2. VmcPlayground: Draggable human-to-robot VMC torque simulator (Slide 4)
   3. ComplianceCanvas: Live Figure-of-8 & hand-jitter filter (Slide 6)
   ========================================================================== */

// Helper: draw a glowing spring coil between two points
function drawSpring(ctx, x1, y1, x2, y2, coils, amp, color, lineWidth) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);

  const lead = Math.min(8, len * 0.15);
  const body = Math.max(0, len - 2 * lead);
  const steps = coils * 2;
  ctx.lineTo(x1 + ux * lead, y1 + uy * lead);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const dist = lead + t * body;
    const side = i % 2 === 0 ? 1 : -1;
    const a = Math.min(amp, len * 0.22);
    ctx.lineTo(x1 + ux * dist + nx * side * a, y1 + uy * dist + ny * side * a);
  }
  ctx.lineTo(x2 - ux * lead, y2 - uy * lead);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

// Helper: sample N equally spaced points along a polyline
function samplePolyline(pts, n) {
  const segLens = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(d);
    total += d;
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    const target = (k / (n - 1)) * total;
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      if (acc + segLens[i] >= target || i === segLens.length - 1) {
        const localT = segLens[i] > 1e-6 ? Math.min(1, Math.max(0, (target - acc) / segLens[i])) : 0;
        out.push({
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT
        });
        break;
      }
      acc += segLens[i];
    }
  }
  return out;
}

/* ==========================================================================
   1. HERO AMBIENT CANVAS (Slide 1)
   ========================================================================== */
export class HeroCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.t = 0;
    this.mouse = { x: 0.72, y: 0.45, active: false };
    this.robotAngles = [-1.1, 0.75, 0.55, 0.3];
    this.robotVel = [0, 0, 0, 0];

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 60));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) / r.width;
      this.mouse.y = (e.clientY - r.top) / r.height;
      this.mouse.active = true;
    });
    canvas.addEventListener('pointerleave', () => {
      this.mouse.active = false;
    });
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    const loop = () => {
      if (!this.running) return;
      this.step();
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  step() {
    this.t += 0.016;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.w || 1200;
    const h = this.h || 700;
    ctx.clearRect(0, 0, w, h);

    // Anchor on the right side of Slide 1
    const baseX = w * 0.64;
    const baseY = h * 0.78;
    const scale = Math.min(w, h) * 0.46;

    // Gentle human arm wave + mouse influence
    const mx = this.mouse.active ? (this.mouse.x - 0.72) * 1.1 : 0;
    const my = this.mouse.active ? (this.mouse.y - 0.45) * 1.1 : 0;

    const hShoulder = { x: baseX, y: baseY - scale * 0.68 };
    const hElbowAng = -0.55 + Math.sin(this.t * 1.1) * 0.38 + my * 0.5;
    const hWristAng = hElbowAng + 0.55 + Math.cos(this.t * 0.85) * 0.3 + mx * 0.4;
    const L1 = scale * 0.42;
    const L2 = scale * 0.40;
    const hElbow = {
      x: hShoulder.x + Math.cos(hElbowAng) * L1,
      y: hShoulder.y + Math.sin(hElbowAng) * L1
    };
    const hWrist = {
      x: hElbow.x + Math.cos(hWristAng) * L2,
      y: hElbow.y + Math.sin(hWristAng) * L2
    };
    const humanPoly = [{ x: baseX, y: baseY }, hShoulder, hElbow, hWrist];
    const hTethers = samplePolyline(humanPoly, 8);

    // Lagged smooth robot arm (visual VMC tracking)
    const rLens = [scale * 0.36, scale * 0.36, scale * 0.36, scale * 0.34];
    const targetPts = hTethers;

    // Run 4 scale-invariant Jacobian-transpose substeps (stable at any screen size / fullscreen)
    const dt = 0.012;
    const invScale2 = 1 / Math.max(1, scale * scale);
    for (let sub = 0; sub < 4; sub++) {
      const rJoints = [{ x: baseX, y: baseY }];
      let ang = 0;
      for (let i = 0; i < 4; i++) {
        ang += this.robotAngles[i];
        const prev = rJoints[i];
        rJoints.push({
          x: prev.x + Math.cos(ang) * rLens[i],
          y: prev.y + Math.sin(ang) * rLens[i]
        });
      }
      const rTethers = samplePolyline(rJoints, 8);
      const tau = [0, 0, 0, 0];
      const kSpring = 18;
      const fMax = scale * 0.45;
      for (let ti = 1; ti < 8; ti++) {
        const zx = targetPts[ti].x - rTethers[ti].x;
        const zy = targetPts[ti].y - rTethers[ti].y;
        const dist = Math.hypot(zx, zy);
        if (dist > 1e-4) {
          // Saturating virtual spring (scale-invariant)
          const mag = fMax * Math.tanh((kSpring * dist) / Math.max(1, fMax));
          const fx = (zx / dist) * mag;
          const fy = (zy / dist) * mag;
          const linkIdx = Math.min(3, Math.floor((ti / 8) * 4));
          for (let j = 0; j <= linkIdx; j++) {
            const rx = rTethers[ti].x - rJoints[j].x;
            const ry = rTethers[ti].y - rJoints[j].y;
            tau[j] += (rx * fy - ry * fx) * invScale2 * 1.4;
          }
        }
      }
      for (let j = 0; j < 4; j++) {
        this.robotVel[j] = (this.robotVel[j] + tau[j] * dt) * 0.86;
        this.robotVel[j] = Math.max(-0.14, Math.min(0.14, this.robotVel[j]));
        this.robotAngles[j] += this.robotVel[j];
      }
    }

    // Recompute robot joints for render
    const rJoints = [{ x: baseX, y: baseY }];
    let ang = 0;
    for (let i = 0; i < 4; i++) {
      ang += this.robotAngles[i];
      rJoints.push({
        x: rJoints[i].x + Math.cos(ang) * rLens[i],
        y: rJoints[i].y + Math.sin(ang) * rLens[i]
      });
    }
    const rTethers = samplePolyline(rJoints, 8);

    // Draw subtle base pedestal
    ctx.save();
    ctx.fillStyle = 'rgba(0, 212, 255, 0.14)';
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(baseX - 36, baseY - 6, 72, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw springs between tether pairs
    for (let i = 1; i < 8; i++) {
      drawSpring(
        ctx,
        hTethers[i].x, hTethers[i].y,
        rTethers[i].x, rTethers[i].y,
        4, 5, 'rgba(255, 107, 53, 0.55)', 1.5
      );
    }

    // Draw robot arm (cyan glowing links)
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.32)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    rJoints.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    rJoints.forEach((p) => {
      ctx.fillStyle = '#070911';
      ctx.strokeStyle = '#00d4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();

    // Draw human skeleton (warm orange dashed)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 107, 53, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    humanPoly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);

    hTethers.forEach((p) => {
      ctx.fillStyle = '#ff6b35';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}

/* ==========================================================================
   2. INTERACTIVE VMC PLAYGROUND (Slide 4)
   ========================================================================== */
export class VmcPlayground {
  constructor(canvas, hudEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hudEl = hudEl;
    this.running = false;

    this.stiffness = 120; // N/m (10..400)
    this.damping = 0.88;
    this.tetherCount = 8;

    // Normalized human target state (relative to base)
    this.human = {
      elbow: { x: 0.48, y: 0.34 },
      wrist: { x: 0.74, y: 0.42 }
    };
    this.dragging = null; // 'elbow' | 'wrist' | null

    // 4-link redundant planar robot arm (angles in radians)
    this.q = [-1.45, 0.65, 0.55, 0.35];
    this.dq = [0, 0, 0, 0];
    this.tauDisplay = [0, 0, 0, 0];
    this.pokeImpulse = { fx: 0, fy: 0, timer: 0 };

    this._bindEvents();
    this.resize();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 60));

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width,
        y: (e.clientY - r.top) / r.height
      };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      const p = getPos(e);
      const dE = Math.hypot(p.x - this.human.elbow.x, p.y - this.human.elbow.y);
      const dW = Math.hypot(p.x - this.human.wrist.x, p.y - this.human.wrist.y);
      if (dW < 0.08 && dW <= dE) {
        this.dragging = 'wrist';
      } else if (dE < 0.08) {
        this.dragging = 'elbow';
      } else {
        // Click anywhere near arm to move wrist smoothly
        this.human.wrist.x = Math.min(0.9, Math.max(0.28, p.x));
        this.human.wrist.y = Math.min(0.84, Math.max(0.14, p.y));
        this.dragging = 'wrist';
      }
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const p = getPos(e);
      const clampedX = Math.min(0.92, Math.max(0.22, p.x));
      const clampedY = Math.min(0.86, Math.max(0.12, p.y));
      if (this.dragging === 'elbow') {
        this.human.elbow.x = clampedX;
        this.human.elbow.y = clampedY;
      } else if (this.dragging === 'wrist') {
        this.human.wrist.x = clampedX;
        this.human.wrist.y = clampedY;
      }
    });

    this.canvas.addEventListener('pointerup', () => {
      this.dragging = null;
    });
  }

  setStiffness(val) {
    this.stiffness = Number(val);
  }

  setPreset(name) {
    if (name === 'elbow-up') {
      // Same wrist, elbow high!
      this.human.elbow = { x: 0.48, y: 0.22 };
      this.human.wrist = { x: 0.74, y: 0.48 };
    } else if (name === 'elbow-down') {
      // Exact same wrist, elbow low (demonstrates null-space control!)
      this.human.elbow = { x: 0.48, y: 0.68 };
      this.human.wrist = { x: 0.74, y: 0.48 };
    } else if (name === 'shelf') {
      this.human.elbow = { x: 0.44, y: 0.56 };
      this.human.wrist = { x: 0.82, y: 0.30 };
    } else if (name === 'poke') {
      this.pokeImpulse = { fx: 0, fy: 180, timer: 24 };
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    const loop = () => {
      if (!this.running) return;
      this.step();
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  _getGeometry() {
    const w = this.w || 640;
    const h = this.h || 380;
    const base = { x: w * 0.22, y: h * 0.80 };
    const shoulder = { x: w * 0.22, y: h * 0.38 };
    const elbow = { x: this.human.elbow.x * w, y: this.human.elbow.y * h };
    const wrist = { x: this.human.wrist.x * w, y: this.human.wrist.y * h };

    const unit = Math.min(w * 0.65, h * 0.88);
    const lens = [unit * 0.30, unit * 0.30, unit * 0.28, unit * 0.24];
    return { w, h, base, shoulder, elbow, wrist, lens };
  }

  _forwardKinematics(base, lens) {
    const pts = [{ x: base.x, y: base.y }];
    let ang = 0;
    for (let i = 0; i < 4; i++) {
      ang += this.q[i];
      pts.push({
        x: pts[i].x + Math.cos(ang) * lens[i],
        y: pts[i].y + Math.sin(ang) * lens[i]
      });
    }
    return pts;
  }

  step() {
    const { base, shoulder, elbow, wrist, lens } = this._getGeometry();
    const humanPoly = [base, shoulder, elbow, wrist];
    const hTethers = samplePolyline(humanPoly, this.tetherCount);

    const unitScale = Math.max(1, lens[0] / 0.30);
    const invScale2 = 1 / (unitScale * unitScale);
    const kNorm = this.stiffness; // 10..400
    const Fmax = unitScale * 0.32; // scale-invariant saturating tanh limit
    const dt = 0.012;
    const substeps = 5;

    let lastTau = [0, 0, 0, 0];
    let totalForce = 0;

    for (let s = 0; s < substeps; s++) {
      const rJoints = this._forwardKinematics(base, lens);
      const rTethers = samplePolyline(rJoints, this.tetherCount);
      const tau = [0, 0, 0, 0];
      totalForce = 0;

      for (let ti = 1; ti < this.tetherCount; ti++) {
        const zx = hTethers[ti].x - rTethers[ti].x;
        const zy = hTethers[ti].y - rTethers[ti].y;
        const dist = Math.hypot(zx, zy);
        if (dist > 1e-4) {
          // Saturating virtual spring: F_s = Fmax * tanh(k * |z| / Fmax)
          const mag = Fmax * Math.tanh((kNorm * 0.012 * dist) / Fmax);
          const fx = (zx / dist) * mag;
          const fy = (zy / dist) * mag;
          totalForce += mag;

          const linkIdx = Math.min(3, Math.floor((ti / this.tetherCount) * 4));
          for (let j = 0; j <= linkIdx; j++) {
            const rx = rTethers[ti].x - rJoints[j].x;
            const ry = rTethers[ti].y - rJoints[j].y;
            tau[j] += (rx * fy - ry * fx) * invScale2 * 2.2;
          }
        }
      }

      // External poke disturbance on elbow/wrist to demonstrate compliance!
      if (this.pokeImpulse.timer > 0) {
        const pJoint = rJoints[3];
        const pokeFy = unitScale * 0.55;
        for (let j = 0; j <= 2; j++) {
          const rx = pJoint.x - rJoints[j].x;
          const ry = pJoint.y - rJoints[j].y;
          tau[j] += (rx * pokeFy) * invScale2 * 3.0;
        }
      }

      // Integrate with virtual damping + angular velocity safety clamp
      const damp = 0.84 + (1 - Math.min(1, kNorm / 400)) * 0.05;
      for (let j = 0; j < 4; j++) {
        this.dq[j] = (this.dq[j] + tau[j] * dt) * damp;
        this.dq[j] = Math.max(-0.18, Math.min(0.18, this.dq[j]));
        this.q[j] += this.dq[j];
      }
      lastTau = tau;
    }

    if (this.pokeImpulse.timer > 0) this.pokeImpulse.timer--;
    this.tauDisplay = lastTau;
    this.totalForce = totalForce;
  }

  draw() {
    const ctx = this.ctx;
    const { w, h, base, shoulder, elbow, wrist, lens } = this._getGeometry();
    ctx.clearRect(0, 0, w, h);

    const humanPoly = [base, shoulder, elbow, wrist];
    const hTethers = samplePolyline(humanPoly, this.tetherCount);
    const rJoints = this._forwardKinematics(base, lens);
    const rTethers = samplePolyline(rJoints, this.tetherCount);

    // Subtle workspace arc grid
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let r = 80; r <= 340; r += 70) {
      ctx.beginPath();
      ctx.arc(base.x, base.y, r, -Math.PI, 0.2);
      ctx.stroke();
    }
    ctx.restore();

    // Base pedestal
    ctx.save();
    ctx.fillStyle = '#142038';
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(base.x - 32, base.y - 4, 64, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw virtual springs between human & robot tether pairs
    const springWidth = 1.1 + (this.stiffness / 400) * 2.2;
    for (let i = 1; i < this.tetherCount; i++) {
      const d = Math.hypot(hTethers[i].x - rTethers[i].x, hTethers[i].y - rTethers[i].y);
      const alpha = Math.min(0.95, 0.35 + d / 110);
      const col = this.stiffness > 240
        ? `rgba(255, 107, 53, ${alpha})`
        : `rgba(16, 185, 129, ${alpha})`;
      drawSpring(ctx, hTethers[i].x, hTethers[i].y, rTethers[i].x, rTethers[i].y, 5, 5.5, col, springWidth);
    }

    // Draw poke force arrow if active
    if (this.pokeImpulse.timer > 0) {
      const p = rJoints[3];
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.fillStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 54);
      ctx.lineTo(p.x, p.y - 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y - 20);
      ctx.lineTo(p.x + 7, p.y - 20);
      ctx.lineTo(p.x, p.y - 8);
      ctx.fill();
      ctx.font = '600 11px JetBrains Mono, monospace';
      ctx.fillText('EXTERNAL PUSH', p.x - 44, p.y - 60);
      ctx.restore();
    }

    // Draw robot arm links
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.24)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    rJoints.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Robot joints & gripper
    rJoints.forEach((p, idx) => {
      ctx.fillStyle = '#070b15';
      ctx.strokeStyle = idx === 4 ? '#10b981' : '#00d4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, idx === 4 ? 7 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Robot tether dots
    rTethers.forEach((p) => {
      ctx.fillStyle = '#00d4ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Draw human target arm (dashed orange)
    ctx.save();
    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    humanPoly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);

    // Human tether points
    hTethers.forEach((p) => {
      ctx.fillStyle = '#ff6b35';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draggable handles: ELBOW & WRIST
    const drawHandle = (pt, label, active) => {
      ctx.save();
      ctx.fillStyle = active ? 'rgba(255, 107, 53, 0.35)' : 'rgba(255, 107, 53, 0.18)';
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, active ? 17 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 10px JetBrains Mono, monospace';
      ctx.fillStyle = '#ffb08f';
      ctx.fillText(label, pt.x + 17, pt.y - 10);
      ctx.restore();
    };

    drawHandle(elbow, 'DRAG ELBOW', this.dragging === 'elbow');
    drawHandle(wrist, 'DRAG WRIST', this.dragging === 'wrist');
    ctx.restore();

    // Update live HUD readout
    if (this.hudEl) {
      const tipErr = Math.hypot(wrist.x - rJoints[4].x, wrist.y - rJoints[4].y);
      const errMm = (tipErr * 0.45).toFixed(1);
      this.hudEl.innerHTML = `k = <strong>${this.stiffness} N/m</strong> · Tip Δ = ${errMm} mm<br/>Loop: 1,000 Hz · Latency: 14 ms`;
    }
  }
}

/* ==========================================================================
   3. FIGURE-OF-8 COMPLIANCE TRACKING CANVAS (Slide 7)
   Identical human leader Figure-of-8; lower stiffness k -> more lag & smaller 8
   Matches paper Fig. 8: k = 10, k = 25, k = 400 N/m
   ========================================================================== */
export class ComplianceCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.selectedK = 'all'; // 'all' | 10 | 25 | 400
    this.t = 0;

    // 3 overdamped spring-damper followers tracking the EXACT SAME human leader trajectory
    // Lower stiffness k -> dramatically larger phase lag & much smaller traced Figure-of-8
    this.followers = {
      400: { x: 0, y: 0, trail: [], zHist: [], color: '#10b981', alpha: 0.36 },
      25:  { x: 0, y: 0, trail: [], zHist: [], color: '#ff6b35', alpha: 0.048 },
      10:  { x: 0, y: 0, trail: [], zHist: [], color: '#3b82f6', alpha: 0.016 }
    };
    this.humanTrail = [];
    this.humanZHist = [];

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 60));
    this.resize();
  }

  setStiffness(k) {
    this.selectedK = k === 'all' ? 'all' : Number(k);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    const loop = () => {
      if (!this.running) return;
      this.step();
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  step() {
    this.t += 0.034;
    // Exact same clean human Figure-of-8 leader trajectory for every stiffness
    const hx = Math.sin(this.t);
    const hy = Math.sin(this.t * 2) * 0.60;

    this.humanTrail.push({ x: hx, y: hy });
    this.humanZHist.push(hy);
    if (this.humanTrail.length > 220) {
      this.humanTrail.shift();
      this.humanZHist.shift();
    }

    // Overdamped virtual spring-damper: c*x_dot = k*(x_human - x)
    // Produces dramatic, unmistakable phase lag & amplitude attenuation at low k
    Object.values(this.followers).forEach((f) => {
      f.x += (hx - f.x) * f.alpha;
      f.y += (hy - f.y) * f.alpha;
      f.trail.push({ x: f.x, y: f.y });
      f.zHist.push(f.y);
      if (f.trail.length > 220) {
        f.trail.shift();
        f.zHist.shift();
      }
    });
  }

  draw() {
    const ctx = this.ctx;
    const w = this.w || 520;
    const h = this.h || 240;
    ctx.clearRect(0, 0, w, h);

    // Left 58%: X-Z Figure-of-8 plane | Right 42%: Z(t) vs Time phase-lag plot
    const splitX = w * 0.58;
    const cx = splitX * 0.5;
    const cy = h * 0.48;
    const sx = splitX * 0.40;
    const sy = h * 0.42;

    // Subtle divider
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(splitX, 10);
    ctx.lineTo(splitX, h - 10);
    ctx.stroke();

    // Panel labels
    ctx.font = '600 10px JetBrains Mono, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('X–Z FIGURE-OF-8 (SAME LEADER)', 12, 18);
    ctx.fillText('Z(t) PHASE LAG & AMPLITUDE', splitX + 12, 18);

    // 1. Human leader reference trail (dashed white/grey)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    this.humanTrail.forEach((p, i) => {
      const px = cx + p.x * sx;
      const py = cy - p.y * sy;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    const curH = this.humanTrail[this.humanTrail.length - 1];
    const hxPx = curH ? cx + curH.x * sx : cx;
    const hyPx = curH ? cy - curH.y * sy : cy;

    // 2. Follower trails & springs
    const keys = [400, 25, 10];
    keys.forEach((k) => {
      const f = this.followers[k];
      const isFocused = this.selectedK === 'all' || this.selectedK === k;
      ctx.save();
      ctx.globalAlpha = isFocused ? 1.0 : 0.16;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = isFocused ? 2.6 : 1.5;
      ctx.beginPath();
      f.trail.forEach((p, i) => {
        const px = cx + p.x * sx;
        const py = cy - p.y * sy;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      });
      ctx.stroke();

      const fxPx = cx + f.x * sx;
      const fyPx = cy - f.y * sy;
      if (isFocused && curH) {
        drawSpring(ctx, hxPx, hyPx, fxPx, fyPx, 4, 3.8, f.color, 1.3);
      }

      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(fxPx, fyPx, isFocused ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Draw human leader dot on top
    if (curH) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hxPx, hyPx, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Right panel: Z(t) vs Time waveform showing lag & smaller amplitude
    const plotX = splitX + 14;
    const plotW = w - splitX - 24;
    const plotCy = h * 0.52;
    const plotSy = h * 0.34;

    // Human Z(t) dashed
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    this.humanZHist.forEach((v, i) => {
      const x = plotX + (i / 220) * plotW;
      const y = plotCy - v * plotSy;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    keys.forEach((k) => {
      const f = this.followers[k];
      const isFocused = this.selectedK === 'all' || this.selectedK === k;
      ctx.save();
      ctx.globalAlpha = isFocused ? 1.0 : 0.16;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = isFocused ? 2.4 : 1.4;
      ctx.beginPath();
      f.zHist.forEach((v, i) => {
        const x = plotX + (i / 220) * plotW;
        const y = plotCy - v * plotSy;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    });

    // Bottom legend
    ctx.font = '600 10px JetBrains Mono, monospace';
    const ly = h - 10;
    ctx.fillStyle = '#e2e8f0'; ctx.fillText('--- Human', 12, ly);
    ctx.fillStyle = '#10b981'; ctx.fillText('● k=400', 82, ly);
    ctx.fillStyle = '#ff6b35'; ctx.fillText('● k=25', 142, ly);
    ctx.fillStyle = '#3b82f6'; ctx.fillText('● k=10', 196, ly);
    ctx.restore();
  }
}
