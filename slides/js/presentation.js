/* ==========================================================================
   WARM-T Interactive Presentation Controller
   ========================================================================== */

import { HeroCanvas, VmcPlayground, ComplianceCanvas } from './vmc-sim.js';

const SPEAKER_NOTES = [
  {
    timing: '~1 min',
    title: 'Title & Overview',
    text: 'Introduce WARM-T (Whole-ARM Teleoperation): a 12–15 minute overview of the method and key properties, followed by a ~15 minute live hardware demo. Move your mouse over the background to subtly trigger the virtual springs.'
  },
  {
    timing: '~2 min',
    title: 'Motivation: Why Existing Robots Love Fridge Door Storage',
    text: 'Point out the hilarious pattern across robot demos (GELLO, Humanoid 03, Figure 02): existing robots LOVE the fridge door rack because reaching deep into shelves without whole-arm null-space control causes the elbow/forearm to collide (see Franka cupboard clip). Click Table I rows to show WARM-T is the only system achieving all four properties.'
  },
  {
    timing: '~1.5 min',
    title: 'Motivation: Humans Use Their Whole Arm & Elbow',
    text: 'Highlight the contrast: humans open doors with their elbows, tuck balls under their forearms, cradle boxes, and carry multiple bags with their whole arm every day—yet robotics teleoperation focuses almost exclusively on the end-effector/gripper.'
  },
  {
    timing: '~1–2 min',
    title: 'WARM-T in Action (Video Showcase)',
    text: 'Play the Teleoperation Demo or Paper Explainer (0:16) to hook the audience immediately with real-world whole-arm manipulation across Franka FR3, OpenArm 2.0, and Sciurus17.'
  },
  {
    timing: '~3–4 min',
    title: 'Method: Interactive Virtual Model Control',
    text: 'Drag the orange ELBOW and WRIST handles live on stage! Click "Elbow Up" then "Elbow Down" to show the robot mirrors human null-space posture while keeping the gripper fixed. Lower stiffness k and click "Poke Robot" to show passive compliance. Virtual forces map directly to joint torques via τ = Σ J_z^T(q) F_z — 1 kHz on CPU, 14 ms total latency.'
  },
  {
    timing: '~3 min',
    title: 'Posture-Based Load Optimization & Whole-Arm Dexterity',
    text: 'Walk through the FR3 weight-lifting experiment (Fig. 7): keeping the end-effector load identical, steering the elbow down via WARM-T null-space control reduces total average absolute joint effort by 2.72% (90.01 → 87.56 N·m) and shifts heavy stress off Joints 2 & 4 onto Joint 3. Toggle Elbow Up / Elbow Down live, and highlight the 4 whole-arm tasks.'
  },
  {
    timing: '~3 min',
    title: 'Property 3: Tunable Compliance & Peg-in-Hole',
    text: 'On the Figure-of-8 demo (left), point out that the human leader hand executes the exact same trajectory across k=10, 25, and 400 N/m: lower stiffness makes the follower lag further behind and trace a smaller 8. On the 0.02 mm ManipulationNet peg-in-hole task (right), low stiffness (50 N/m) achieves higher success (80% vs 70%) and 3× lower robot jitter (0.37 mm vs 1.10 mm).'
  },
  {
    timing: '~2–3 min',
    title: 'Property 4: Data Amplification & Diffusion Policy',
    text: 'Show how 1 human MoCap recording replayed through compliant VMC automatically adapts to different playdough sizes, colors, and raised chopping boards — and varies speed. Standard diffusion policies trained on 175 episodes (<40 min collection, 18 min data @ 30 fps) achieve 80% (16/20) real-world autonomous success.'
  },
  {
    timing: '~1–2 min',
    title: 'Autonomous Policy & Replay Video',
    text: 'Play the Paper Explainer starting at 2:18 (138s) to showcase compliant trajectory replay and autonomous Diffusion Policy rollouts executing asynchronously via VMC.'
  },
  {
    timing: '~2 min',
    title: 'Hardware Ecosystem: 3 Embodiments & 2 MoCap Systems',
    text: 'Highlight the practical plug-and-play nature of WARM-T right before the live demo: one single ROS 2 VMC heuristic controls Franka FR3, OpenArm 2.0, and lightweight Sciurus17—and works with both high-speed OptiTrack (120 Hz IR markers) and low-cost marker-less FreeMoCap (7.5 Hz RGB webcams via MediaPipe).'
  },
  {
    timing: '~15 min Live Demo + Q&A',
    title: 'Hands-On Live Demo & Q&A',
    text: 'Leave this slide on screen during the live hardware demonstration so the audience can follow the 3 key properties (whole-arm null-space, tunable compliance, 1 kHz CPU torque) and scan the QR code for the open-source ROS 2 code & paper.'
  }
];

const PLATFORMS = {
  fr3: {
    name: 'Franka Research 3 (FR3)',
    img: 'assets/img/robot-fr3.png',
    badge: 'Torque-Sensed 7-DoF',
    dof: '7-DoF (Single)',
    payload: '3.0 kg',
    stiffness: '40–500 N/m',
    damping: '5.0 N·s/m',
    tethers: '10 points',
    sensing: 'Joint Torque Sensors',
    note: 'Robotiq 2F-140 gripper. High-bandwidth 1 kHz torque interface enables both ultra-soft contact compliance and crisp tracking.'
  },
  openarm: {
    name: 'OpenArm 2.0 (Bimanual)',
    img: 'assets/img/robot-openarm.png',
    badge: 'Bimanual 2×7-DoF',
    dof: '2 × 7-DoF',
    payload: '4.1 kg / arm',
    stiffness: '125 N/m',
    damping: '2.0 N·s/m',
    tethers: '15 points',
    sensing: 'Motor Current Est.',
    note: '~600 mm reach bimanual humanoid arms. Enables natural elbow-hand coordination and heavy bimanual basket lifting.'
  },
  sciurus17: {
    name: 'Sciurus17 (Bimanual)',
    img: 'assets/img/robot-sciurus17.png',
    badge: 'Lightweight 2×7-DoF',
    dof: '2 × 7-DoF',
    payload: '0.5 kg / arm',
    stiffness: '10 N/m',
    damping: '0.8 N·s/m',
    tethers: '10 points',
    sensing: 'Motor Current Est.',
    note: 'Lightweight (~6 kg total) plastic upper-body robot. Same ROS 2 heuristic works out of the box with lower spring stiffness.'
  }
};

const MATRIX_NOTES = {
  'joint': '<strong>Joint-to-Joint Leader Arms (e.g. ALOHA, GELLO):</strong> Great intuitive feel and low latency, but requires building/buying a bespoke leader arm for every robot morphology—and steering the elbow requires a second hand.',
  'ee-ik': '<strong>End-Effector IK (VR / SpaceMouse):</strong> Works across robots, but discards null-space control (elbows collide with shelves), feels rigid on contact, and adds iterative IK optimization overhead.',
  'mocap-ik': '<strong>Motion-Capture + Whole-Body IK:</strong> Captures human arm posture, but still relies on rigid inverse kinematics solvers without passive physical compliance or natural force yielding.',
  'warmt': '<strong>WARM-T (Ours):</strong> The only framework achieving all four properties simultaneously—natural whole-arm null-space control, embodiment-agnostic retargeting, tunable spring-damper compliance, and 14 ms / 1 kHz CPU torque control with zero IK.'
};

const REPLAY_STATES = {
  orig: {
    img: 'assets/img/replay-orig.png',
    badge: '1× HUMAN MOCAP DEMO · PINK PLAYDOUGH',
    caption: 'Single recorded human chopping trajectory captured via MoCap.'
  },
  color: {
    img: 'assets/img/replay-color.png',
    badge: 'ZERO-SHOT REPLAY · NEW COLOR & SIZE',
    caption: 'Replayed open-loop through WARM-T VMC—no human operator needed.'
  },
  board: {
    img: 'assets/img/replay-board.png',
    badge: 'COMPLIANT ADAPTATION · RAISED CHOPPING BOARD',
    caption: 'Virtual spring compliance automatically absorbs height shift without crashing.'
  }
};

const BIBTEX = `@misc{zhou2026warmtarmteleoperationframework,
  title         = {WARM-T: A Whole Arm Teleoperation Framework for Dexterous Manipulation and Robot Learning},
  author        = {Liyou Zhou and Omar Faris and Sebastian Pattinson and Fulvio Forni},
  year          = {2026},
  eprint        = {2612.03667},
  archivePrefix = {arXiv},
  primaryClass  = {cs.RO},
  url           = {https://arxiv.org/abs/2612.03667}
}`;

class PresentationApp {
  constructor() {
    this.slides = Array.from(document.querySelectorAll('.slide'));
    this.total = this.slides.length;
    this.current = 0;

    // Canvases
    this.heroSim = new HeroCanvas(document.getElementById('heroCanvas'));
    this.vmcSim = new VmcPlayground(
      document.getElementById('vmcCanvas'),
      document.getElementById('vmcHudReadout')
    );
    this.compSim = new ComplianceCanvas(document.getElementById('complianceCanvas'));

    // Timer state
    this.timerSeconds = 0;
    this.timerRunning = true;

    this._buildDotsAndOverview();
    this._bindNavigation();
    this._bindInteractions();
    this._startTimer();
    this.goTo(0, true);
  }

  _buildDotsAndOverview() {
    const dotStrip = document.getElementById('dotStrip');
    const overviewGrid = document.getElementById('overviewGrid');
    dotStrip.innerHTML = '';
    overviewGrid.innerHTML = '';

    this.slides.forEach((slide, idx) => {
      const dot = document.createElement('button');
      dot.className = 'slide-dot';
      dot.setAttribute('aria-label', `Go to slide ${idx + 1}`);
      dot.addEventListener('click', () => this.goTo(idx));
      dotStrip.appendChild(dot);

      const note = SPEAKER_NOTES[idx] || { title: `Slide ${idx + 1}`, timing: '' };
      const item = document.createElement('div');
      item.className = 'overview-item';
      item.innerHTML = `
        <span class="o-num">SLIDE ${String(idx + 1).padStart(2, '0')} · ${note.timing}</span>
        <div class="o-title">${note.title}</div>
        <div class="o-meta">${slide.dataset.chapter || ''}</div>
      `;
      item.addEventListener('click', () => {
        this.toggleOverview(false);
        this.goTo(idx);
      });
      overviewGrid.appendChild(item);
    });
  }

  goTo(index, instant = false) {
    const next = Math.max(0, Math.min(this.total - 1, index));
    this.current = next;

    this.slides.forEach((s, i) => {
      s.classList.remove('active', 'prev');
      if (i === next) s.classList.add('active');
      else if (i < next) s.classList.add('prev');
    });

    // Update progress & counters
    const pct = ((next + 1) / this.total) * 100;
    document.getElementById('progressFill').style.width = `${pct}%`;
    document.getElementById('slideCounter').textContent = `${next + 1} / ${this.total}`;
    document.getElementById('prevBtn').disabled = next === 0;
    document.getElementById('nextBtn').disabled = next === this.total - 1;

    // Update dots
    document.querySelectorAll('.slide-dot').forEach((d, i) => {
      d.classList.toggle('active', i === next);
    });
    document.querySelectorAll('.overview-item').forEach((o, i) => {
      o.classList.toggle('current', i === next);
    });

    // Update chapter pills
    const activeChapter = this.slides[next].dataset.chapter;
    document.querySelectorAll('.chapter-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.chapter === activeChapter);
    });

    // Update speaker notes
    const note = SPEAKER_NOTES[next];
    if (note) {
      document.getElementById('notesTitle').textContent = `Slide ${next + 1}: ${note.title} (${note.timing})`;
      document.getElementById('notesBody').textContent = note.text;
    }

    // Lifecycle: Canvas engines (only run active slide's simulation)
    if (next === 0) this.heroSim.start(); else this.heroSim.stop();
    if (next === 4) this.vmcSim.start(); else this.vmcSim.stop();
    if (next === 6) this.compSim.start(); else this.compSim.stop();

    // Lifecycle: Pause all inline videos whenever switching slides (click video to play)
    document.querySelectorAll('.video-wrap video').forEach((vid) => {
      vid.pause();
      vid.closest('.video-wrap')?.classList.remove('is-playing');
    });
  }

  _bindNavigation() {
    document.getElementById('prevBtn').addEventListener('click', () => this.goTo(this.current - 1));
    document.getElementById('nextBtn').addEventListener('click', () => this.goTo(this.current + 1));

    document.querySelectorAll('.chapter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slide);
        this.goTo(idx);
      });
    });

    document.getElementById('brandHome').addEventListener('click', () => this.goTo(0));
    document.getElementById('startTalkBtn').addEventListener('click', () => this.goTo(1));
    document.getElementById('watchDemoHeroBtn').addEventListener('click', () => {
      this.goTo(3);
      this.loadYouTube('ytStage1', 'pMWRZaUNglI', 0);
    });

    // Notes, Overview, Fullscreen buttons
    document.getElementById('notesBtn').addEventListener('click', () => this.toggleNotes());
    document.getElementById('closeNotesBtn').addEventListener('click', () => this.toggleNotes(false));
    document.getElementById('overviewBtn').addEventListener('click', () => this.toggleOverview());
    document.getElementById('closeOverviewBtn').addEventListener('click', () => this.toggleOverview(false));
    document.getElementById('fullscreenBtn').addEventListener('click', () => this.toggleFullscreen());

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        this.goTo(this.current + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        this.goTo(this.current - 1);
      } else if (e.key >= '1' && e.key <= '9') {
        this.goTo(Number(e.key) - 1);
      } else if (e.key === '0') {
        this.goTo(9);
      } else if (e.key.toLowerCase() === 'n') {
        this.toggleNotes();
      } else if (e.key.toLowerCase() === 'o') {
        this.toggleOverview();
      } else if (e.key.toLowerCase() === 'f') {
        this.toggleFullscreen();
      } else if (e.key === 'Escape') {
        this.closeLightbox();
        this.toggleOverview(false);
        this.toggleNotes(false);
      }
    });
  }

  _bindInteractions() {
    // Click-to-play / pause for all inline MP4 videos
    document.querySelectorAll('.video-wrap').forEach((wrap) => {
      const vid = wrap.querySelector('video');
      if (!vid) return;
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        if (vid.paused) {
          vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      });
      vid.addEventListener('play', () => wrap.classList.add('is-playing'));
      vid.addEventListener('pause', () => wrap.classList.remove('is-playing'));
    });

    // Slide 2: Matrix row selection
    const matrixCallout = document.getElementById('matrixCallout');
    document.querySelectorAll('#compareTable tbody tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        document.querySelectorAll('#compareTable tbody tr').forEach((r) => r.classList.remove('selected-row'));
        tr.classList.add('selected-row');
        const key = tr.dataset.row;
        if (MATRIX_NOTES[key]) matrixCallout.innerHTML = MATRIX_NOTES[key];
      });
    });

    // Slide 3: YouTube Tab Switcher & Chapter Jumps
    document.querySelectorAll('.cinema-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cinema-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const vid = btn.dataset.yt;
        const start = Number(btn.dataset.start || 0);
        this.loadYouTube('ytStage1', vid, start);
      });
    });

    document.querySelectorAll('.chapter-jump').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.target || 'ytStage1';
        const vid = btn.dataset.yt;
        const start = Number(btn.dataset.start || 0);
        this.loadYouTube(target, vid, start);
      });
    });

    // Poster clicks for YouTube stages
    document.querySelectorAll('.yt-poster').forEach((poster) => {
      poster.addEventListener('click', () => {
        const target = poster.dataset.target;
        const vid = poster.dataset.yt;
        const start = Number(poster.dataset.start || 0);
        this.loadYouTube(target, vid, start);
      });
    });

    // Slide 4: VMC Playground Controls
    const stiffSlider = document.getElementById('vmcStiffness');
    const stiffVal = document.getElementById('vmcStiffnessVal');
    stiffSlider.addEventListener('input', (e) => {
      const v = e.target.value;
      stiffVal.textContent = `${v} N/m`;
      this.vmcSim.setStiffness(v);
    });

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.vmcSim.setPreset(btn.dataset.preset);
      });
    });

    // Slide 4: Diagram switcher
    const diagramImg = document.getElementById('methodDiagramImg');
    document.querySelectorAll('.diagram-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diagram-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        diagramImg.src = btn.dataset.src;
        diagramImg.alt = btn.dataset.alt;
      });
    });

    // Slide 6: Posture-Based Load Optimization (Fig. 7 per-joint effort bars)
    const jointData = {
      up: {
        vals: [0.6, 35.1, 18.6, 28.4, 1.0, 6.2, 0.1],
        caption: '<strong>Elbow Up (90.01 N·m):</strong> Higher total effort—Joints 2 (35.1 N·m) and 4 (28.4 N·m) carry the heaviest gravitational load.'
      },
      down: {
        vals: [0.6, 27.6, 39.0, 12.1, 1.2, 6.8, 0.3],
        caption: '<strong>Elbow Down (87.56 N·m):</strong> Null-space steering transfers peak torque off Joints 2 &amp; 4 onto Joint 3, reducing overall joint effort by <strong>2.72%</strong> without moving the gripper.'
      }
    };
    const jointColors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#a855f7', '#06b6d4', '#94a3b8'];
    const jointBarsGrid = document.getElementById('jointBarsGrid');
    const postureCaption = document.getElementById('postureCaption');

    const renderJointBars = (mode) => {
      if (!jointBarsGrid) return;
      const d = jointData[mode];
      jointBarsGrid.innerHTML = d.vals.map((v, i) => {
        const pct = Math.max(4, Math.round((v / 42) * 100));
        return `
          <div class="j-col">
            <span class="j-val">${v.toFixed(1)}</span>
            <div class="j-bar-wrap">
              <div class="j-bar" style="height:${pct}%;background:${jointColors[i]};"></div>
            </div>
            <span class="j-lbl">J${i + 1}</span>
          </div>
        `;
      }).join('');
      if (postureCaption) postureCaption.innerHTML = d.caption;
    };

    document.querySelectorAll('.posture-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.posture-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderJointBars(btn.dataset.posture);
      });
    });
    renderJointBars('down');

    // Slide 10: Platform Switcher
    const renderPlatform = (key) => {
      const p = PLATFORMS[key];
      if (!p) return;
      document.getElementById('platformImg').src = p.img;
      document.getElementById('platformName').textContent = p.name;
      document.getElementById('platformBadge').textContent = p.badge;
      document.getElementById('specDof').textContent = p.dof;
      document.getElementById('specPayload').textContent = p.payload;
      document.getElementById('specK').textContent = p.stiffness;
      document.getElementById('specC').textContent = p.damping;
      document.getElementById('specN').textContent = p.tethers;
      document.getElementById('specSense').textContent = p.sensing;
      document.getElementById('platformNote').textContent = p.note;
    };

    document.querySelectorAll('.platform-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.platform-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderPlatform(btn.dataset.platform);
      });
    });
    renderPlatform('fr3');

    // Slide 7: Figure-of-8 Compliance Stiffness Switcher (Identical leader motion)
    const compCaption = document.getElementById('compCaption');
    const compNotes = {
      all: '<strong>Same leader hand motion in all 3 runs:</strong> lower spring stiffness causes the robot follower to lag further behind and trace a smaller, softer Figure-of-8.',
      10: '<strong>k = 10 N/m (Low Stiffness):</strong> Largest phase lag behind the identical leader hand motion—traces a much smaller, gently compliant Figure-of-8.',
      25: '<strong>k = 25 N/m (Medium Stiffness):</strong> Moderate phase lag and medium Figure-of-8 amplitude—balanced compliance for everyday contact.',
      400: '<strong>k = 400 N/m (High Stiffness):</strong> Minimal lag—tightly follows the full amplitude of the human leader Figure-of-8.'
    };
    document.querySelectorAll('.stiff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.stiff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const k = btn.dataset.k;
        this.compSim.setStiffness(k);
        compCaption.innerHTML = compNotes[k];
      });
    });

    // Slide 7: Replay Amplifier Switcher & Speed Slider
    document.querySelectorAll('.replay-thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        document.querySelectorAll('.replay-thumb').forEach((t) => t.classList.remove('active'));
        thumb.classList.add('active');
        const st = REPLAY_STATES[thumb.dataset.replay];
        if (st) {
          document.getElementById('replayMainImg').src = st.img;
          document.getElementById('replayBadge').textContent = st.badge;
          document.getElementById('replayCaption').textContent = st.caption;
        }
      });
    });

    const speedSlider = document.getElementById('replaySpeed');
    const speedVal = document.getElementById('replaySpeedVal');
    speedSlider.addEventListener('input', (e) => {
      const v = Number(e.target.value).toFixed(1);
      speedVal.textContent = `${v}× Speed`;
    });

    // Lightbox for zoomable images & videos
    document.querySelectorAll('[data-lightbox-img]').forEach((el) => {
      el.addEventListener('click', () => {
        const src = el.dataset.lightboxImg === 'self'
          ? el.querySelector('img').src
          : el.dataset.lightboxImg;
        this.openLightbox('img', src);
      });
    });

    document.querySelectorAll('[data-lightbox-video]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openLightbox('video', btn.dataset.lightboxVideo);
      });
    });

    document.getElementById('lightboxClose').addEventListener('click', () => this.closeLightbox());
    document.getElementById('lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox') this.closeLightbox();
    });

    // Copy BibTeX button
    document.getElementById('copyBibBtn').addEventListener('click', () => {
      navigator.clipboard?.writeText(BIBTEX).catch(() => {});
      this.showToast('BibTeX copied to clipboard!');
    });

    // Timer pause/reset
    const timerPill = document.getElementById('timerPill');
    timerPill.addEventListener('click', () => {
      this.timerRunning = !this.timerRunning;
      timerPill.classList.toggle('paused', !this.timerRunning);
    });
    timerPill.addEventListener('dblclick', () => {
      this.timerSeconds = 0;
      this._renderTimer();
    });
  }

  loadYouTube(containerId, videoId, startSec = 0) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1${startSec ? `&start=${startSec}` : ''}`;
    el.innerHTML = `<iframe src="${src}" title="WARM-T Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  }

  toggleNotes(force) {
    const drawer = document.getElementById('notesDrawer');
    const btn = document.getElementById('notesBtn');
    const open = force !== undefined ? force : !drawer.classList.contains('open');
    drawer.classList.toggle('open', open);
    btn.classList.toggle('active', open);
  }

  toggleOverview(force) {
    const modal = document.getElementById('overviewModal');
    const open = force !== undefined ? force : !modal.classList.contains('open');
    modal.classList.toggle('open', open);
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  openLightbox(type, src) {
    const lb = document.getElementById('lightbox');
    const body = document.getElementById('lightboxBody');
    if (type === 'video') {
      body.innerHTML = `<video src="${src}" controls autoplay loop style="max-width:86vw;max-height:76vh;border-radius:10px;"></video>`;
    } else {
      body.innerHTML = `<img src="${src}" alt="Zoomed view" />`;
    }
    lb.classList.add('open');
  }

  closeLightbox() {
    const lb = document.getElementById('lightbox');
    lb.classList.remove('open');
    document.getElementById('lightboxBody').innerHTML = '';
  }

  showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
  }

  _startTimer() {
    setInterval(() => {
      if (this.timerRunning) {
        this.timerSeconds++;
        this._renderTimer();
      }
    }, 1000);
  }

  _renderTimer() {
    const m = String(Math.floor(this.timerSeconds / 60)).padStart(2, '0');
    const s = String(this.timerSeconds % 60).padStart(2, '0');
    document.getElementById('timerText').textContent = `${m}:${s}`;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new PresentationApp();
});
