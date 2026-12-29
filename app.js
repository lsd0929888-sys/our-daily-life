/* ============================================================
   我们的日常 · Private Memory Journal Application
   Zero-dependency, LocalStorage persisted, Web Audio Piano BGM
   ============================================================ */
(function () {
  "use strict";

  const STORAGE_KEY = "our_daily_life_archive_v1";
  const SUPABASE_URL = "https://kqlgxkrjoiozyrnjwyoy.supabase.co";
  const SUPABASE_KEY = "sb_publishable_BJgN4t7efArayn3D42qU6Q_KG_PItO0";

  // Generate warm film-style placeholder SVGs so first launch looks editorial & complete
  function makeFilmSvg(title, bg1, bg2, accent) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#g)"/>
      <circle cx="590" cy="170" r="95" fill="${accent}" opacity="0.28"/>
      <path d="M0 430 Q210 340 420 400 T800 370 L800 600 L0 600 Z" fill="${accent}" opacity="0.22"/>
      <path d="M0 485 Q260 420 520 475 T800 450 L800 600 L0 600 Z" fill="#262320" opacity="0.08"/>
      <text x="400" y="310" text-anchor="middle" fill="#4a433d" font-family="Georgia, serif" font-size="24" letter-spacing="4" opacity="0.68">${title}</text>
    </svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function todayStr(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  const MOOD_TYPES = [
    { key: "happy",   label: "满格开心", emoji: "☀️", color: "#E6B873" },
    { key: "sweet",   label: "温柔心动", emoji: "🌷", color: "#C98C84" },
    { key: "calm",    label: "平静松弛", emoji: "🍃", color: "#8FA896" },
    { key: "blue",    label: "有点低落", emoji: "🌧️", color: "#8B9DB0" },
    { key: "tired",   label: "疲惫放空", emoji: "🪫", color: "#A99E96" },
    { key: "grumpy",  label: "委屈烦躁", emoji: "🔥", color: "#C47464" }
  ];

  const NEED_TAGS = [
    "想要一个抱抱",
    "想听你讲话",
    "一起吃顿好吃的",
    "想出去散散步",
    "需要安静充会儿电",
    "夸夸我吧"
  ];

  const DAILY_PROMPTS = [
    "最近哪一个瞬间，让你觉得自己被我偏爱了？",
    "如果明天突然多出一天假期，你最想和我怎么度过？",
    "在一起之后，你觉得自己因为我改变了哪一点？",
    "有没有一件很小很小的事，但你一直记到现在？",
    "如果现在可以瞬移到任何地方吃晚饭，你想带我去哪儿？",
    "你最喜欢我平时对你说的哪一句话？",
    "最近有什么让你觉得有点累的事吗？我可以怎么帮你分担？",
    "用三个词形容你眼中的我，会是哪三个词？",
    "十年后的今天，你想象中我们在过怎样的生活？",
    "我们一起吃过最难忘的一顿饭是哪一次？",
    "今天有什么想吐槽或者想分享的小趣事吗？",
    "如果给我们的关系选一首主题曲，你会选哪一首？"
  ];

  const DEFAULT_STATE = {
    settings: {
      boyName: "Da",
      girlName: "Anria",
      startDate: "2021-12-18",
      passcode: "5201314",
      quote: "慢下来，把每一个寻常日子都珍藏。"
    },
    missYouCount: 0,
    hiddenBuiltinTracks: [],
    neteaseTracks: [
      { id: "ne1", kind: "song", neteaseId: "186016", title: "晴天 · 周杰伦（可删除）" }
    ],
    activeNeteaseId: "ne1",
    locations: {
      boy: { place: "城市街角 · 正在想你", lat: null, lng: null, updatedAt: "" },
      girl: { place: "温暖小屋 · 听歌发呆", lat: null, lng: null, updatedAt: "" }
    },
    footprints: [
      { id: "f1", place: "青岛 · 小麦岛海边", date: "2025-08-14", note: "吹了整整一下午海风，看了橘子海日落。", lat: 36.054, lng: 120.422 },
      { id: "f2", place: "杭州 · 北山街银杏大道", date: "2025-11-03", note: "踩在金黄落叶上拍了整整一盒拍立得。", lat: 30.261, lng: 120.145 }
    ],
    moods: {
      [todayStr(0)]: {
        boy: { mood: "sweet", energy: 4, need: "想听你讲话", note: "刚忙完，很想和你一起窝着听歌。" },
        girl: { mood: "happy", energy: 4, need: "一起吃顿好吃的", note: "今天天气超好，晚饭想吃热乎乎的寿喜锅！" }
      },
      [todayStr(-1)]: {
        boy: { mood: "calm", energy: 3, need: "想出去散散步", note: "晚风很舒服，适合牵手散步。" },
        girl: { mood: "sweet", energy: 5, need: "想要一个抱抱", note: "收到你买的小蛋糕，开心了一整天。" }
      },
      [todayStr(-2)]: {
        boy: { mood: "happy", energy: 5, need: "一起吃顿好吃的", note: "傍晚的橘色晚霞太浪漫了。" },
        girl: { mood: "happy", energy: 4, need: "想要一个抱抱", note: "肉桂卷和热拿铁都超好喝！" }
      },
      [todayStr(-4)]: {
        boy: { mood: "tired", energy: 2, need: "需要安静充会儿电", note: "加班有点久，回家抱抱你就能满血复活。" },
        girl: { mood: "calm", energy: 4, need: "想听你讲话", note: "等你回家，给你留了热汤。" }
      },
      [todayStr(-6)]: {
        boy: { mood: "sweet", energy: 4, need: "夸夸我吧", note: "学会了一道你爱吃的新菜！" },
        girl: { mood: "blue", energy: 2, need: "想要一个抱抱", note: "工作有点小委屈，还好有你陪我聊天。" }
      }
    },
    anniversaries: [
      { id: "a1", name: "相恋纪念日", date: "2024-05-20" },
      { id: "a2", name: "她的生日", date: "2001-10-18" },
      { id: "a3", name: "跨年之夜", date: "2026-12-31" }
    ],
    diaries: [
      {
        id: "d1",
        title: "初冬傍晚的热拿铁与橘色晚霞",
        date: todayStr(-2),
        tag: "约会",
        mood: "🌙 晚风浪漫",
        content: "下班后在街角咖啡店碰面，你把刚烤好的肉桂卷分了一大半给我。\n走出店门时整片天空都是柔和的橘粉色，路灯刚好亮起，觉得普通的一天也被你点亮了。",
        photos: [makeFilmSvg("SUNSET & LATTE", "#F3E4D8", "#DFC2B0", "#B87D72")]
      },
      {
        id: "d2",
        title: "窝在沙发里看老电影与煮热红酒",
        date: todayStr(-9),
        tag: "日常",
        mood: "🫧 平静治愈",
        content: "窗外下着细雨，我们在客厅点了香薰蜡烛，切了橙子和肉桂煮了一小锅热红酒。\n电影看到一半你靠在我肩膀上睡着了，连呼吸声都让人觉得好安心。",
        photos: [makeFilmSvg("RAINY EVENING", "#E6ECE8", "#C8D5CC", "#7D8F82")]
      }
    ],
    photos: [
      {
        id: "p1",
        src: makeFilmSvg("OUR FIRST SEA BREEZE", "#E2ECF2", "#C5D7E4", "#7A99B0"),
        caption: "海风吹乱头发的那个下午",
        date: "2025-08-14"
      },
      {
        id: "p2",
        src: makeFilmSvg("AUTUMN GINKGO WALK", "#F4EAD5", "#E4CFA7", "#C29B59"),
        caption: "踩在银杏叶上嘎吱作响",
        date: "2025-11-03"
      }
    ],
    wishes: [
      { id: "w1", text: "一起在海边看一次完整的日出", done: true, doneDate: "2025-08-15", note: "凌晨五点冻得发抖，但太阳升起来那一刻一切都值了。" },
      { id: "w2", text: "在雨天一起窝在家里看一部老电影", done: true, doneDate: todayStr(-9), note: "配了热红酒和烤橘子，满分！" },
      { id: "w3", text: "去雪山脚下住一晚看星空", done: false, doneDate: "", note: "" },
      { id: "w4", text: "一起逛清晨的菜市场，回家做一顿大餐", done: false, doneDate: "", note: "" },
      { id: "w5", text: "拍一组胶片感的情侣拍立得", done: true, doneDate: "2025-11-03", note: "银杏树下拍了整整一盒相纸。" },
      { id: "w6", text: "坐一次靠窗的长途绿皮火车或海边电车", done: false, doneDate: "", note: "" },
      { id: "w7", text: "互相给对方写一封一年后才拆开的时间胶囊信", done: false, doneDate: "", note: "" },
      { id: "w8", text: "去游乐园坐一次傍晚亮灯后的摩天轮", done: false, doneDate: "", note: "" },
      { id: "w9", text: "一起拼完一幅 1000 片的拼图并裱起来", done: false, doneDate: "", note: "" },
      { id: "w10", text: "在跨年零点倒数时拥抱彼此", done: false, doneDate: "", note: "" },
      { id: "w11", text: "一起去听一场喜欢的歌手的 Live 演唱会", done: false, doneDate: "", note: "" },
      { id: "w12", text: "在春天野餐垫上吹风、吃草莓三明治", done: false, doneDate: "", note: "" }
    ],
    capsules: [
      {
        id: "c1",
        author: "林屿",
        createdAt: todayStr(-5),
        unlockDate: "",
        content: "谢谢你总是包容我偶尔的笨拙，每次看到你笑起来眼睛弯弯的样子，我都觉得自己是世界上最幸运的人。"
      },
      {
        id: "c2",
        author: "苏晚",
        createdAt: todayStr(-1),
        unlockDate: todayStr(30),
        content: "这是一封写给一个月后我们的悄悄话：希望那时候的我们，依然像今天一样认真牵手、认真生活呀。"
      }
    ]
  };

  let state = loadState();
  let activePasscode = "";
  let isCloudMode = true;
  let syncDebounce = null;
  let isPushingCloud = false;
  let currentDiaryTag = "全部";
  let currentDiarySearch = "";
  let currentWishFilter = "all";
  let pendingDiaryPhotos = [];
  let lightboxItems = [];
  let lightboxIndex = 0;

  // Mood & Location UI state
  let activeMoodPerson = "boy";
  let activeLocPerson = "boy";
  let selectedMoodKey = "sweet";
  let selectedEnergy = 4;
  let selectedNeed = NEED_TAGS[0];
  let selectedCalendarDate = todayStr(0);
  const nowInit = new Date();
  let calendarYear = nowInit.getFullYear();
  let calendarMonth = nowInit.getMonth(); // 0-indexed
  let currentPromptIndex = nowInit.getDate() % DAILY_PROMPTS.length;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return Object.assign(structuredClone(DEFAULT_STATE), parsed);
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast("本地存储空间接近上限，建议先导出备份或减少大尺寸照片");
    }
    if (isCloudMode && activePasscode) {
      clearTimeout(syncDebounce);
      syncDebounce = setTimeout(() => pushCloudState(), 350);
    }
  }

  async function callSupabaseRpc(fnName, params) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_KEY
      },
      body: JSON.stringify(params)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${txt}`);
    }
    return await res.json();
  }

  async function pushCloudState(newPasscode = null) {
    if (!isCloudMode || !activePasscode) return;
    isPushingCloud = true;
    try {
      const data = await callSupabaseRpc("save_archive", {
        p_passcode: activePasscode,
        p_payload: state,
        p_new_passcode: newPasscode
      });
      if (data && data.ok) {
        if (newPasscode) activePasscode = newPasscode;
        const btn = document.getElementById("syncNowBtn");
        if (btn) btn.textContent = "已同步 ✓";
        setTimeout(() => { if (btn) btn.textContent = "同步"; }, 1800);
      } else {
        showToast("云端同步校验未通过，请重新锁屏输入密码");
      }
    } catch (err) {
      showToast("云端暂未连上，已暂存本地");
    } finally {
      isPushingCloud = false;
    }
  }

  async function pullCloudState(silent = true) {
    if (!isCloudMode || !activePasscode || isPushingCloud) return;
    try {
      const data = await callSupabaseRpc("unlock_archive", {
        p_passcode: activePasscode
      });
      if (data && data.ok && data.state && data.state.settings) {
        const incomingStr = JSON.stringify(data.state);
        const currentStr = JSON.stringify(state);
        if (incomingStr !== currentStr) {
          state = Object.assign(structuredClone(DEFAULT_STATE), data.state);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          renderAll();
        }
        if (!silent) showToast("已从云端同步最新动态 ✓");
      }
    } catch {
      if (!silent) showToast("当前网络不可用，已展示本地缓存");
    }
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("is-show"), 2600);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function compressImageFile(file, maxDim = 1080) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /* ============================================================
     FLOATING PETALS & DUST MOTES CANVAS (OPENING GATE)
     ============================================================ */
  const petalCanvas = document.getElementById("petalCanvas");
  const pCtx = petalCanvas.getContext("2d");
  let petals = [];
  let petalAnimId = null;

  function initPetals() {
    petalCanvas.width = window.innerWidth;
    petalCanvas.height = window.innerHeight;
    petals = Array.from({ length: 34 }, () => ({
      x: Math.random() * petalCanvas.width,
      y: Math.random() * petalCanvas.height,
      r: 2 + Math.random() * 4.2,
      vx: -0.25 + Math.random() * 0.5,
      vy: 0.25 + Math.random() * 0.55,
      alpha: 0.16 + Math.random() * 0.34,
      angle: Math.random() * Math.PI * 2,
      spin: -0.015 + Math.random() * 0.03
    }));
  }

  function drawPetals() {
    pCtx.clearRect(0, 0, petalCanvas.width, petalCanvas.height);
    for (const p of petals) {
      p.x += p.vx + Math.sin(p.angle) * 0.2;
      p.y += p.vy;
      p.angle += p.spin;
      if (p.y > petalCanvas.height + 12) {
        p.y = -12;
        p.x = Math.random() * petalCanvas.width;
      }
      pCtx.save();
      pCtx.translate(p.x, p.y);
      pCtx.rotate(p.angle);
      pCtx.fillStyle = `rgba(184, 125, 114, ${p.alpha})`;
      pCtx.beginPath();
      pCtx.ellipse(0, 0, p.r * 1.4, p.r * 0.78, 0, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.restore();
    }
    petalAnimId = requestAnimationFrame(drawPetals);
  }

  window.addEventListener("resize", () => {
    if (!document.getElementById("gateOverlay").classList.contains("is-gone")) {
      initPetals();
    }
  });

  /* ============================================================
     AMBIENT BACKGROUND MUSIC ENGINE (WEB AUDIO + CUSTOM MP3)
     ============================================================ */
  const MusicEngine = {
    ctx: null,
    isPlaying: false,
    trackIndex: 0,
    timer: null,
    step: 0,
    volume: 0.65,
    customAudio: null,
    customTrackName: "",
    tracks: [
      {
        name: "温柔钢琴 · 午后慢板",
        type: "synth",
        wave: "triangle",
        tempoMs: 760,
        notes: [
          349.23, 440.0, 523.25, 659.25,
          261.63, 392.0, 493.88, 587.33,
          293.66, 349.23, 440.0, 523.25,
          233.08, 349.23, 440.0, 523.25
        ]
      },
      {
        name: "八音盒 · 晚风星光",
        type: "synth",
        wave: "sine",
        tempoMs: 620,
        notes: [
          523.25, 659.25, 783.99, 659.25,
          493.88, 587.33, 783.99, 587.33,
          440.0, 523.25, 659.25, 523.25,
          392.0, 493.88, 587.33, 659.25
        ]
      },
      {
        name: "雨夜吉他 · 轻柔分解",
        type: "synth",
        wave: "triangle",
        tempoMs: 840,
        notes: [
          261.63, 329.63, 392.0, 493.88,
          220.0, 329.63, 392.0, 440.0,
          174.61, 261.63, 349.23, 440.0,
          196.0, 293.66, 392.0, 493.88
        ]
      }
    ],

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    },

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.customAudio) this.customAudio.volume = this.volume;
    },

    syncVisuals() {
      const visibleTracks = this.getVisibleTracks();
      if (this.trackIndex >= visibleTracks.length) this.trackIndex = 0;
      const track = visibleTracks[this.trackIndex];
      const nameEl = document.getElementById("musicTrackName");
      if (nameEl) nameEl.textContent = track ? track.name : "暂无曲目 · 点击音乐盒";
      const titleEl = document.getElementById("drawerTrackTitle");
      if (titleEl) titleEl.textContent = track ? track.name : "列表为空，可上传 MP3 或切到网易云";
      const subEl = document.getElementById("drawerTrackSub");
      if (subEl) subEl.textContent = !track ? "点击下方上传本地音乐或恢复内置轻音乐" : (track.type === "custom" ? "本地上传音频 · 支持拖拽进度" : "内置氛围轻音乐 · 随时离线播放");

      ["vinylDisc", "eqBars", "bigVinylDisc", "tonearm"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("is-playing", this.isPlaying && !!track);
      });
      const playBtn = document.getElementById("drawerPlayBtn");
      if (playBtn) playBtn.textContent = (this.isPlaying && track) ? "❚❚" : "▶";
      renderTurntableTrackList();
    },

    getVisibleTracks() {
      const hidden = state.hiddenBuiltinTracks || [];
      return this.tracks.filter((t) => t.type !== "synth" || !hidden.includes(t.name));
    },

    removeTrack(visibleIdx) {
      const visible = this.getVisibleTracks();
      const target = visible[visibleIdx];
      if (!target) return;
      const wasPlayingThis = this.isPlaying && visibleIdx === this.trackIndex;
      if (target.type === "synth") {
        if (!state.hiddenBuiltinTracks) state.hiddenBuiltinTracks = [];
        if (!state.hiddenBuiltinTracks.includes(target.name)) {
          state.hiddenBuiltinTracks.push(target.name);
        }
        saveState();
      } else {
        const rawIdx = this.tracks.indexOf(target);
        if (rawIdx >= 0) {
          if (target.url) URL.revokeObjectURL(target.url);
          this.tracks.splice(rawIdx, 1);
        }
      }
      if (wasPlayingThis) this.pause();
      if (this.trackIndex >= this.getVisibleTracks().length) {
        this.trackIndex = Math.max(0, this.getVisibleTracks().length - 1);
      }
      this.syncVisuals();
      showToast(`已删除「${target.name}」`);
    },

    restoreBuiltinTracks() {
      state.hiddenBuiltinTracks = [];
      saveState();
      this.syncVisuals();
      showToast("已恢复内置轻音乐");
    },

    playNote(freq, wave) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const oscSub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      oscSub.type = "sine";
      oscSub.frequency.setValueAtTime(freq / 2, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1450, now);

      const peak = Math.max(0.0002, 0.085 * this.volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

      osc.connect(filter);
      oscSub.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      oscSub.start(now);
      osc.stop(now + 2.2);
      oscSub.stop(now + 2.2);
    },

    start() {
      this.stopInternal();
      const visible = this.getVisibleTracks();
      if (!visible.length) {
        this.isPlaying = false;
        this.syncVisuals();
        showToast("当前曲目列表为空，请上传 MP3 或切到网易云播放");
        return;
      }
      if (this.trackIndex >= visible.length) this.trackIndex = 0;
      this.isPlaying = true;
      const track = visible[this.trackIndex];
      this.syncVisuals();

      if (track.type === "custom" && track.url) {
        if (!this.customAudio || this.customAudio.src !== track.url) {
          this.customAudio = new Audio(track.url);
          this.customAudio.loop = true;
          this.customAudio.addEventListener("timeupdate", () => this.updateProgressUI());
          this.customAudio.addEventListener("loadedmetadata", () => this.updateProgressUI());
        }
        this.customAudio.volume = this.volume;
        this.customAudio.play().catch(() => {});
        return;
      }

      this.updateProgressUI();
      this.ensureContext();
      this.step = 0;
      const tick = () => {
        if (!this.isPlaying) return;
        const note = track.notes[this.step % track.notes.length];
        this.playNote(note, track.wave);
        this.step++;
      };
      tick();
      this.timer = setInterval(tick, track.tempoMs);
    },

    updateProgressUI() {
      const curEl = document.getElementById("audioCurTime");
      const durEl = document.getElementById("audioDurTime");
      const slider = document.getElementById("audioSeekSlider");
      const track = this.tracks[this.trackIndex];
      if (!curEl || !durEl || !slider) return;
      if (track && track.type === "custom" && this.customAudio && isFinite(this.customAudio.duration)) {
        const cur = this.customAudio.currentTime || 0;
        const dur = this.customAudio.duration || 1;
        const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
        curEl.textContent = fmt(cur);
        durEl.textContent = fmt(dur);
        slider.value = Math.round((cur / dur) * 100);
      } else {
        curEl.textContent = this.isPlaying ? "♪" : "00:00";
        durEl.textContent = "∞";
        slider.value = 0;
      }
    },

    seekToPercent(pct) {
      const track = this.tracks[this.trackIndex];
      if (track && track.type === "custom" && this.customAudio && isFinite(this.customAudio.duration)) {
        this.customAudio.currentTime = (pct / 100) * this.customAudio.duration;
      }
    },

    stopInternal() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (this.customAudio) {
        this.customAudio.pause();
      }
    },

    pause() {
      this.isPlaying = false;
      this.stopInternal();
      this.syncVisuals();
    },

    toggle() {
      if (this.isPlaying) this.pause();
      else this.start();
    },

    next() {
      const len = this.getVisibleTracks().length;
      if (!len) return;
      this.trackIndex = (this.trackIndex + 1) % len;
      if (this.isPlaying) this.start();
      else this.syncVisuals();
    },

    prev() {
      const len = this.getVisibleTracks().length;
      if (!len) return;
      this.trackIndex = (this.trackIndex - 1 + len) % len;
      if (this.isPlaying) this.start();
      else this.syncVisuals();
    },

    selectTrack(idx) {
      const len = this.getVisibleTracks().length;
      if (idx >= 0 && idx < len) {
        this.trackIndex = idx;
        this.start();
      }
    },

    loadCustomFiles(fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      files.forEach((file) => {
        const url = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^.]+$/, "");
        this.tracks.push({ name: "♪ " + cleanName, type: "custom", url });
      });
      this.trackIndex = this.getVisibleTracks().length - files.length;
      this.start();
      showToast(`已导入 ${files.length} 首本地歌曲`);
    }
  };

  /* ============================================================
     PRIVATE GATE & OPENING ANIMATION SEQUENCE
     ============================================================ */
  function updateGateBranding() {
    const { boyName, girlName, quote } = state.settings;
    const mono = (boyName[0] || "L") + " & " + (girlName[0] || "Y");
    document.getElementById("waxMonogram").textContent = mono;
    document.getElementById("gateTitle").textContent = `${boyName} & ${girlName}`;
    document.getElementById("gateSubtitle").textContent = quote;
    document.getElementById("epigraphNames").textContent = `${boyName}  ·  ${girlName}`;
    document.getElementById("epigraphQuote").textContent = `“${quote}”`;
    const days = calcDaysTogether();
    document.getElementById("epigraphDays").textContent = `TOGETHER FOR ${days} DAYS`;
    const gateDaysEl = document.getElementById("gateDaysPreview");
    if (gateDaysEl) gateDaysEl.textContent = `OUR STORY · DAY ${days}`;
    const gateYearEl = document.getElementById("gateIssueYear");
    if (gateYearEl) gateYearEl.textContent = `EDITION ${new Date().getFullYear()}`;
    const hr = new Date().getHours();
    const greet = hr < 11 ? "早安，把今天的温柔也存起来 ☀" : hr < 18 ? "午后的风很温柔，欢迎回家 ☁" : "今晚月色真美，启封我们的日常 ☾";
    const eyebrow = document.querySelector(".gate-eyebrow");
    if (eyebrow) eyebrow.textContent = greet;
  }

  function playOpeningSequence(startMusic = true) {
    const gate = document.getElementById("gateOverlay");
    const app = document.getElementById("appShell");

    updateGateBranding();
    gate.classList.remove("is-gone", "is-opening", "is-epigraph", "is-unlocking");
    gate.classList.add("is-unlocking");

    if (startMusic && !MusicEngine.isPlaying) {
      MusicEngine.start();
    }

    // Step 1: Show poetic epigraph
    setTimeout(() => {
      gate.classList.add("is-epigraph");
    }, 350);

    // Step 2: Reveal main app behind curtains & part the linen curtains
    setTimeout(() => {
      app.classList.remove("is-hidden");
      gate.classList.remove("is-epigraph");
      gate.classList.add("is-opening");
    }, 1850);

    // Step 3: Dismiss overlay cleanly
    setTimeout(() => {
      gate.classList.add("is-gone");
      if (petalAnimId) {
        cancelAnimationFrame(petalAnimId);
        petalAnimId = null;
      }
    }, 3200);
  }

  function lockPrivateSpace() {
    const gate = document.getElementById("gateOverlay");
    const app = document.getElementById("appShell");
    MusicEngine.pause();
    app.classList.add("is-hidden");
    gate.classList.remove("is-gone", "is-opening", "is-epigraph", "is-unlocking");
    document.getElementById("passcodeInput").value = "";
    document.getElementById("gateError").textContent = "";
    initPetals();
    drawPetals();
  }

  /* ============================================================
     LIVE COUPLE TIMER & ANNIVERSARIES
     ============================================================ */
  function calcDaysTogether() {
    const start = new Date(state.settings.startDate + "T00:00:00");
    const now = new Date();
    const diff = Math.max(0, now - start);
    return Math.floor(diff / 86400000);
  }

  function updateLiveCounter() {
    const start = new Date(state.settings.startDate + "T00:00:00");
    const now = new Date();
    const diff = Math.max(0, now - start);
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    const pad = (n) => String(n).padStart(2, "0");
    document.getElementById("counterDays").textContent = days;
    document.getElementById("counterHMS").textContent = `${pad(hours)} 时 ${pad(mins)} 分 ${pad(secs)} 秒`;
  }

  function daysUntilAnnualDate(dateStr) {
    const parts = dateStr.split("-").map(Number);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let target = new Date(now.getFullYear(), parts[1] - 1, parts[2]);
    if (target < today) {
      target = new Date(now.getFullYear() + 1, parts[1] - 1, parts[2]);
    }
    return Math.round((target - today) / 86400000);
  }

  /* ============================================================
     RENDERERS
     ============================================================ */
  function renderAll() {
    renderBranding();
    renderFilmstrip();
    renderHomePulse();
    renderLocations();
    renderAnniversaries();
    renderHomePreviews();
    renderMoodPage();
    renderDiaries();
    renderPolaroidWall();
    renderWishes();
    renderCapsules();
    renderNeteaseSection();
    renderTurntableTrackList();
    updateLiveCounter();
  }

  /* ============================================================
     NETEASE CLOUD MUSIC PARSER & JUKEBOX RENDERER
     ============================================================ */
  function parseNeteaseInput(rawInput, customTitle) {
    const text = String(rawInput || "").trim();
    if (!text) return null;

    let kind = "song";
    let neteaseId = "";

    // Match playlist?id=123 or playlist/123
    const plMatch = text.match(/playlist(?:\/|\?id=)(\d+)/i);
    // Match song?id=123 or song/123
    const songMatch = text.match(/song(?:\/|\?id=)(\d+)/i);
    // Fallback: any id=123 or pure digits
    const idMatch = text.match(/[?&]id=(\d+)/i) || text.match(/^(\d{5,15})$/);

    if (plMatch) {
      kind = "playlist";
      neteaseId = plMatch[1];
    } else if (songMatch) {
      kind = "song";
      neteaseId = songMatch[1];
    } else if (idMatch) {
      kind = "song";
      neteaseId = idMatch[1];
    } else {
      return null;
    }

    let title = (customTitle || "").trim();
    if (!title) {
      const bookTitle = text.match(/《([^》]+)》/);
      if (bookTitle) title = bookTitle[1];
      else title = kind === "playlist" ? `网易云歌单 #${neteaseId}` : `网易云单曲 #${neteaseId}`;
    }

    return { id: "ne_" + Date.now(), kind, neteaseId, title };
  }

  function renderNeteaseSection() {
    const list = state.neteaseTracks || [];
    const active = list.find((t) => t.id === state.activeNeteaseId) || list[0];
    const iframeWrap = document.getElementById("neteaseIframeWrap");
    const listEl = document.getElementById("neteaseSavedList");
    if (!iframeWrap || !listEl) return;

    if (active) {
      const typeCode = active.kind === "playlist" ? 0 : 2;
      const height = active.kind === "playlist" ? 260 : 86;
      const src = `https://music.163.com/outchain/player?type=${typeCode}&id=${encodeURIComponent(active.neteaseId)}&auto=0&height=${height - 20}`;
      if (iframeWrap.dataset.currentSrc !== src) {
        iframeWrap.dataset.currentSrc = src;
        iframeWrap.innerHTML = `<iframe frameborder="no" border="0" marginwidth="0" marginheight="0" height="${height}" src="${src}"></iframe>`;
      }
    } else {
      iframeWrap.dataset.currentSrc = "";
      iframeWrap.innerHTML = `<p class="small-muted">在上方粘贴一首网易云歌曲或歌单链接，即可在这里直接播放。</p>`;
    }

    if (!list.length) {
      listEl.innerHTML = `<div class="empty-state">还没有收藏网易云歌曲，快粘贴你们最爱的那一首吧。</div>`;
      return;
    }

    listEl.innerHTML = list
      .map(
        (t) => `
        <div class="netease-item ${active && active.id === t.id ? "is-active" : ""}" data-play-netease="${t.id}">
          <div class="netease-item-main">
            <span class="netease-badge">${t.kind === "playlist" ? "歌单" : "单曲"}</span>
            <span class="netease-title">${escapeHtml(t.title)}</span>
          </div>
          <button type="button" class="action-link" data-del-netease="${t.id}">移除</button>
        </div>
      `
      )
      .join("");
  }

  function renderTurntableTrackList() {
    const el = document.getElementById("turntableTrackList");
    if (!el) return;
    const monoEl = document.getElementById("bigVinylMonogram");
    if (monoEl) {
      const b = state.settings.boyName || "D";
      const g = state.settings.girlName || "A";
      monoEl.textContent = `${b[0]} & ${g[0]}`;
    }
    const visible = MusicEngine.getVisibleTracks();
    if (!visible.length) {
      el.innerHTML = `<div class="empty-state" style="padding:20px;">曲目列表已清空。<button type="button" class="text-link-btn" id="restoreBuiltinBtn" style="margin-left:8px;">恢复内置轻音乐</button></div>`;
      return;
    }
    el.innerHTML = visible
      .map(
        (t, idx) => `
        <div class="turntable-track-item ${idx === MusicEngine.trackIndex ? "is-active" : ""}" data-select-track="${idx}">
          <div class="netease-item-main">
            <span class="netease-badge">${t.type === "custom" ? "本地" : "内置"}</span>
            <span class="netease-title">${escapeHtml(t.name)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="mono-stamp">${idx === MusicEngine.trackIndex && MusicEngine.isPlaying ? "播放中" : "点播"}</span>
            <button type="button" class="action-link" data-del-track="${idx}">删除</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  /* ============================================================
     LOCATION, DISTANCE & FOOTPRINTS ENGINE
     ============================================================ */
  function calcDistanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatRelativeTime(iso) {
    if (!iso) return "尚未定位";
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return "刚刚更新";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
    return `${Math.floor(diffSec / 86400)} 天前`;
  }

  async function reverseGeocode(lat, lng) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=zh-CN`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("geocode failed");
      const data = await res.json();
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.county || addr.state || "";
      const area = addr.suburb || addr.district || addr.road || addr.neighbourhood || "";
      const joined = [city, area].filter(Boolean).join(" · ");
      return joined || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    } catch {
      return `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
    }
  }

  function getBrowserPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("当前浏览器不支持 GPS 定位"));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const place = await reverseGeocode(lat, lng);
          resolve({ lat, lng, place });
        },
        (err) => {
          if (err.code === 1) reject(new Error("未获得定位权限，请在浏览器/手机设置中允许定位"));
          else reject(new Error("定位获取超时，请稍后再试或点击手动填写"));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }

  function renderLocations() {
    const { boyName, girlName } = state.settings;
    document.getElementById("locBtnBoy").textContent = boyName;
    document.getElementById("locBtnGirl").textContent = girlName;
    document.querySelectorAll("#locPersonSwitch .person-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.locPerson === activeLocPerson);
    });

    const locs = state.locations || {};
    const boyLoc = locs.boy || { place: "尚未更新位置" };
    const girlLoc = locs.girl || { place: "尚未更新位置" };

    // Calculate distance if both have coordinates
    const distEl = document.getElementById("coupleDistanceText");
    if (boyLoc.lat != null && boyLoc.lng != null && girlLoc.lat != null && girlLoc.lng != null) {
      const km = calcDistanceKm(boyLoc.lat, boyLoc.lng, girlLoc.lat, girlLoc.lng);
      if (km < 0.1) distEl.textContent = "就在彼此身边 ♡";
      else if (km < 1) distEl.textContent = `相距 ${Math.round(km * 1000)} 米`;
      else distEl.textContent = `相距 ${km.toFixed(1)} 公里`;
    } else {
      distEl.textContent = "开启定位查看实时距离";
    }

    const renderLocCard = (name, loc) => {
      const mapHref =
        loc.lat != null && loc.lng != null
          ? `https://uri.amap.com/marker?position=${loc.lng},${loc.lat}&name=${encodeURIComponent(loc.place || name)}`
          : "";
      return `
        <div class="today-person-pill">
          <div class="today-person-top">
            <span>📍 ${escapeHtml(name)}</span>
            <span class="mono-stamp">${formatRelativeTime(loc.updatedAt)}</span>
          </div>
          <div class="loc-person-place">${escapeHtml(loc.place || "尚未更新位置")}</div>
          <div class="loc-person-meta">
            <span>${loc.lat != null ? `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)}` : "点击右上角更新实时定位"}</span>
            ${mapHref ? `<a class="loc-map-link" href="${mapHref}" target="_blank" rel="noopener">查看地图 ↗</a>` : ""}
          </div>
        </div>
      `;
    };

    document.getElementById("coupleLocationPair").innerHTML =
      renderLocCard(boyName, boyLoc) + renderLocCard(girlName, girlLoc);

    const fps = state.footprints || [];
    document.getElementById("footprintSummary").textContent = `已点亮 ${fps.length} 个共同恋爱足迹`;
    renderFootprintList();
  }

  function renderFootprintList() {
    const listEl = document.getElementById("footprintList");
    if (!listEl) return;
    const fps = [...(state.footprints || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    if (!fps.length) {
      listEl.innerHTML = `<div class="empty-state">还没有点亮足迹，添加你们一起去过的第一个地方吧。</div>`;
      return;
    }
    listEl.innerHTML = fps
      .map(
        (f) => `
        <div class="footprint-item">
          <div>
            <div class="footprint-place">📍 ${escapeHtml(f.place)} <span class="mono-stamp" style="margin-left:8px;">${escapeHtml((f.date || "").replace(/-/g, "."))}</span></div>
            ${f.note ? `<div class="footprint-note">${escapeHtml(f.note)}</div>` : ""}
          </div>
          <button class="action-link" data-del-footprint="${f.id}">删除</button>
        </div>
      `
      )
      .join("");
  }

  function getMoodMeta(key) {
    return MOOD_TYPES.find((m) => m.key === key) || MOOD_TYPES[2];
  }

  function renderHomePulse() {
    const { boyName, girlName } = state.settings;
    const todayRec = (state.moods && state.moods[todayStr(0)]) || {};

    const renderPerson = (role, name) => {
      const rec = todayRec[role];
      if (!rec) {
        return `
          <div class="today-person-pill">
            <div class="today-person-top">
              <span>${escapeHtml(name)}</span>
              <span class="mono-stamp">未打卡</span>
            </div>
            <div class="today-note-mini">今天还没有记录心情哦</div>
          </div>
        `;
      }
      const meta = getMoodMeta(rec.mood);
      const battery = "▮".repeat(rec.energy || 3) + "▯".repeat(5 - (rec.energy || 3));
      return `
        <div class="today-person-pill">
          <div class="today-person-top">
            <span>${escapeHtml(name)}</span>
            <span class="mono-stamp" title="能量电量">${battery}</span>
          </div>
          <div class="mood-dot-badge">
            <span class="mood-color-dot" style="background:${meta.color}"></span>
            <span>${meta.emoji} ${meta.label}</span>
          </div>
          ${rec.need ? `<span class="today-need-chip">此刻：${escapeHtml(rec.need)}</span>` : ""}
          ${rec.note ? `<div class="today-note-mini" title="${escapeHtml(rec.note)}">${escapeHtml(rec.note)}</div>` : ""}
        </div>
      `;
    };

    document.getElementById("homeTodayMoodBody").innerHTML =
      renderPerson("boy", boyName) + renderPerson("girl", girlName);
    document.getElementById("missYouCount").textContent = state.missYouCount || 0;
    document.getElementById("dailyPromptText").textContent = `“${DAILY_PROMPTS[currentPromptIndex]}”`;
  }

  function renderMoodPage() {
    const { boyName, girlName } = state.settings;
    document.getElementById("moodBtnBoy").textContent = boyName;
    document.getElementById("moodBtnGirl").textContent = girlName;
    document.getElementById("calLegendBoy").textContent = boyName;
    document.getElementById("calLegendGirl").textContent = girlName;

    document.querySelectorAll("#moodPersonSwitch .person-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.person === activeMoodPerson);
    });

    const dateInput = document.getElementById("moodLogDate");
    if (!dateInput.value) dateInput.value = selectedCalendarDate;

    const currentName = activeMoodPerson === "boy" ? boyName : girlName;
    document.getElementById("moodLoggerHeading").textContent = `${currentName} 的心情打卡`;

    // Mood Palette Picker
    document.getElementById("moodPalettePicker").innerHTML = MOOD_TYPES.map(
      (m) => `
      <button type="button" class="mood-option-btn ${selectedMoodKey === m.key ? "is-selected" : ""}" data-pick-mood="${m.key}">
        <span class="mood-swatch" style="background:${m.color}"></span>
        <span class="mood-opt-label">${m.emoji} ${m.label}</span>
      </button>
    `
    ).join("");

    // Energy Picker 1..5
    document.getElementById("energyPicker").innerHTML = [1, 2, 3, 4, 5]
      .map(
        (lvl) => `
        <button type="button" class="energy-bar-btn ${lvl <= selectedEnergy ? "is-lit" : ""}" data-pick-energy="${lvl}">${lvl * 20}%</button>
      `
      )
      .join("");

    // Need Picker
    document.getElementById("needPicker").innerHTML = NEED_TAGS.map(
      (tag) => `
      <button type="button" class="need-chip-btn ${selectedNeed === tag ? "is-selected" : ""}" data-pick-need="${escapeHtml(tag)}">${escapeHtml(tag)}</button>
    `
    ).join("");

    renderMoodCalendar();
    renderSelectedDayInspector();
    renderMonthlyMoodStats();
  }

  function renderMoodCalendar() {
    document.getElementById("calMonthTitle").textContent = `${calendarYear} 年 ${calendarMonth + 1} 月`;
    const firstDay = new Date(calendarYear, calendarMonth, 1);
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    // Convert Sunday=0 to Monday-first offset (0..6)
    const startOffset = (firstDay.getDay() + 6) % 7;

    let html = "";
    for (let i = 0; i < startOffset; i++) {
      html += `<div class="pixel-cell is-empty"></div>`;
    }

    const pad = (n) => String(n).padStart(2, "0");
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${calendarYear}-${pad(calendarMonth + 1)}-${pad(day)}`;
      const rec = (state.moods && state.moods[dateStr]) || {};
      const boyColor = rec.boy ? getMoodMeta(rec.boy.mood).color : "transparent";
      const girlColor = rec.girl ? getMoodMeta(rec.girl.mood).color : "transparent";
      const isSelected = dateStr === selectedCalendarDate;

      html += `
        <button type="button" class="pixel-cell ${isSelected ? "is-selected" : ""}" data-cal-date="${dateStr}" title="${dateStr}">
          <span class="pixel-half-left" style="background:${boyColor}"></span>
          <span class="pixel-half-right" style="background:${girlColor}"></span>
          <span class="pixel-day-num">${day}</span>
        </button>
      `;
    }

    document.getElementById("moodPixelGrid").innerHTML = html;
  }

  function renderSelectedDayInspector() {
    const { boyName, girlName } = state.settings;
    document.getElementById("selectedDayTitle").textContent = `${selectedCalendarDate.replace(/-/g, ".")} 双人情绪`;
    const rec = (state.moods && state.moods[selectedCalendarDate]) || {};

    const cardFor = (role, name) => {
      const r = rec[role];
      if (!r) {
        return `
          <div class="day-person-card">
            <div class="day-person-head">
              <strong>${escapeHtml(name)}</strong>
              <span class="mono-stamp">未记录</span>
            </div>
            <p class="small-muted">这一天还没有留下心情记录</p>
          </div>
        `;
      }
      const meta = getMoodMeta(r.mood);
      const battery = "▮".repeat(r.energy || 3) + "▯".repeat(5 - (r.energy || 3));
      return `
        <div class="day-person-card">
          <div class="day-person-head">
            <strong>${escapeHtml(name)} · ${meta.emoji} ${meta.label}</strong>
            <span class="mono-stamp">能量 ${battery}</span>
          </div>
          ${r.need ? `<span class="today-need-chip">此刻需要：${escapeHtml(r.need)}</span>` : ""}
          ${r.note ? `<p class="day-person-note">“${escapeHtml(r.note)}”</p>` : ""}
        </div>
      `;
    };

    document.getElementById("selectedDayBody").innerHTML =
      cardFor("boy", boyName) + cardFor("girl", girlName);
  }

  function renderMonthlyMoodStats() {
    const pad = (n) => String(n).padStart(2, "0");
    const prefix = `${calendarYear}-${pad(calendarMonth + 1)}-`;
    const counts = {};
    MOOD_TYPES.forEach((m) => (counts[m.key] = 0));
    let totalEntries = 0;

    Object.entries(state.moods || {}).forEach(([dateStr, dayObj]) => {
      if (!dateStr.startsWith(prefix)) return;
      ["boy", "girl"].forEach((role) => {
        if (dayObj[role] && counts[dayObj[role].mood] !== undefined) {
          counts[dayObj[role].mood]++;
          totalEntries++;
        }
      });
    });

    if (!totalEntries) {
      document.getElementById("moodStatsBody").innerHTML = `<p class="small-muted">本月暂无情绪统计，去打一次卡吧。</p>`;
      return;
    }

    document.getElementById("moodStatsBody").innerHTML = MOOD_TYPES.map((m) => {
      const c = counts[m.key];
      const pct = Math.round((c / totalEntries) * 100);
      return `
        <div class="stat-bar-row">
          <span class="stat-bar-label">${m.emoji} ${m.label}</span>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:${pct}%; background:${m.color}"></div>
          </div>
          <span class="stat-bar-count">${c}次</span>
        </div>
      `;
    }).join("");
  }

  function spawnMissYouHearts(originEl) {
    const rect = originEl.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const el = document.createElement("span");
      el.className = "floating-heart";
      el.textContent = i % 2 === 0 ? "♡" : "✿";
      el.style.left = `${rect.left + rect.width / 2 + (Math.random() - 0.5) * 90}px`;
      el.style.top = `${rect.top + (Math.random() - 0.5) * 20}px`;
      el.style.animationDelay = `${i * 0.06}s`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1800);
    }
  }

  function renderBranding() {
    const { boyName, girlName, startDate, quote } = state.settings;
    document.getElementById("navBrandText").textContent = `${boyName} & ${girlName}`;
    document.getElementById("heroCoupleTitle").textContent = `${boyName} & ${girlName}`;
    document.getElementById("heroSignature").textContent = `“${quote}”`;
    document.getElementById("heroSinceChip").textContent = `相恋始于 ${startDate.replace(/-/g, ".")}`;
    const issueEl = document.getElementById("heroIssueDate");
    if (issueEl) issueEl.textContent = `EDITION ${new Date().getFullYear()}`;
    renderHeroStatsRibbon();
    updateGateBranding();
  }

  function renderHeroStatsRibbon() {
    const el = document.getElementById("heroStatsRibbon");
    if (!el) return;
    const diaryCount = (state.diaries || []).length;
    const photoCount = collectAllPhotos().length;
    const wishDone = (state.wishes || []).filter((w) => w.done).length;
    const fpCount = (state.footprints || []).length;
    el.innerHTML = `
      <div class="hero-stat-pill" data-jump="diary" style="cursor:pointer;">
        <span class="hero-stat-val">${diaryCount}</span>
        <span class="hero-stat-lbl">篇时光日记</span>
      </div>
      <div class="hero-stat-pill" data-jump="gallery" style="cursor:pointer;">
        <span class="hero-stat-val">${photoCount}</span>
        <span class="hero-stat-lbl">张拍立得</span>
      </div>
      <div class="hero-stat-pill" data-jump="wishes" style="cursor:pointer;">
        <span class="hero-stat-val">${wishDone}</span>
        <span class="hero-stat-lbl">件已解锁心愿</span>
      </div>
      <div class="hero-stat-pill" id="heroStatFootprint" style="cursor:pointer;">
        <span class="hero-stat-val">${fpCount}</span>
        <span class="hero-stat-lbl">个恋爱足迹</span>
      </div>
    `;
  }

  function renderAnniversaries() {
    const grid = document.getElementById("anniversaryGrid");
    if (!state.anniversaries.length) {
      grid.innerHTML = `<div class="empty-state">还没有添加纪念日，点击右上角添加一个吧。</div>`;
      return;
    }
    grid.innerHTML = state.anniversaries
      .map((a) => {
        const left = daysUntilAnnualDate(a.date);
        const countdownText = left === 0 ? "就是今天 🎉" : `还有 ${left} 天`;
        return `
          <div class="anniv-card">
            <button class="anniv-del" data-del-anniv="${a.id}" title="删除">×</button>
            <div class="anniv-name">${escapeHtml(a.name)}</div>
            <div class="anniv-date">${escapeHtml(a.date.replace(/-/g, "."))}</div>
            <div class="anniv-countdown">${countdownText}</div>
          </div>
        `;
      })
      .join("");
  }

  function collectAllPhotos() {
    const all = [];
    state.photos.forEach((p) => {
      all.push({ id: p.id, src: p.src, caption: p.caption, date: p.date, source: "gallery" });
    });
    state.diaries.forEach((d) => {
      (d.photos || []).forEach((src, i) => {
        all.push({ id: `${d.id}_${i}`, src, caption: d.title, date: d.date, source: "diary" });
      });
    });
    return all.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }

  function renderFilmstrip() {
    const track = document.getElementById("filmstripTrack");
    if (!track) return;
    const all = collectAllPhotos();
    if (!all.length) {
      track.innerHTML = `<div class="empty-state" style="width:100%;">上传几张拍立得或日记照片后，这里会自动流动播放你们的光影胶片。</div>`;
      track.style.animation = "none";
      return;
    }

    // Repeat items until at least 6 frames per half, then duplicate 2x for seamless -50% infinite loop
    const base = [];
    while (base.length < Math.max(6, all.length)) {
      all.forEach((p, idx) => base.push({ ...p, origIdx: idx }));
    }
    const doubled = [...base, ...base];

    track.style.animation = "";
    track.style.animationDuration = `${Math.max(22, base.length * 4.5)}s`;
    track.innerHTML = doubled
      .map(
        (p) => `
        <div class="film-frame" data-open-lightbox="${p.origIdx}">
          <div class="film-sprockets" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="film-img-box"><img src="${p.src}" alt="${escapeHtml(p.caption)}" loading="lazy" /></div>
          <div class="film-caption">${escapeHtml(p.caption || "美好瞬间")}</div>
          <div class="film-date">${escapeHtml((p.date || "").replace(/-/g, "."))}</div>
        </div>
      `
      )
      .join("");
  }

  function renderHomePreviews() {
    const recentDiaryEl = document.getElementById("homeRecentDiary");
    const sorted = [...state.diaries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    if (!sorted.length) {
      recentDiaryEl.innerHTML = `<div class="empty-state">还没有日记，写下第一篇吧。</div>`;
    } else {
      recentDiaryEl.innerHTML = sorted
        .map(
          (d) => `
          <div class="recent-diary-item" data-jump-diary="${d.id}">
            <div class="recent-diary-top">
              <span class="recent-diary-title">${escapeHtml(d.title)}</span>
              <span class="mono-stamp">${escapeHtml(d.date)}</span>
            </div>
            <p class="recent-diary-excerpt">${escapeHtml(d.content)}</p>
          </div>
        `
        )
        .join("");
    }

    const photoEl = document.getElementById("homeRecentPhotos");
    const recentPhotos = collectAllPhotos().slice(0, 4);
    if (!recentPhotos.length) {
      photoEl.innerHTML = `<div class="empty-state">相册还是空的，去上传第一张拍立得吧。</div>`;
    } else {
      photoEl.innerHTML = recentPhotos
        .map(
          (p, idx) => `
          <div class="polaroid-card" data-open-lightbox-home="${idx}">
            <div class="polaroid-img-wrap"><img src="${p.src}" alt="${escapeHtml(p.caption)}" /></div>
            <div class="polaroid-caption">${escapeHtml(p.caption)}</div>
            <div class="mono-stamp">${escapeHtml(p.date)}</div>
          </div>
        `
        )
        .join("");
    }
  }

  function renderDiaries() {
    const container = document.getElementById("diaryTimeline");
    const filtered = state.diaries
      .filter((d) => currentDiaryTag === "全部" || d.tag === currentDiaryTag)
      .filter((d) => {
        if (!currentDiarySearch) return true;
        const q = currentDiarySearch.toLowerCase();
        return d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    if (!filtered.length) {
      container.innerHTML = `<div class="empty-state">没有找到符合条件的日记，点击右上角「写一篇新日记」记录此刻吧。</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (d) => `
        <article class="diary-entry">
          <div class="diary-entry-meta">
            <span class="mono-stamp">${escapeHtml(d.date.replace(/-/g, "."))}</span>
            <div class="diary-badges">
              ${d.location ? `<span class="badge-soft">📍 ${escapeHtml(d.location)}</span>` : ""}
              <span class="badge-soft badge-rose">${escapeHtml(d.tag)}</span>
              <span class="badge-soft">${escapeHtml(d.mood)}</span>
            </div>
          </div>
          <h3 class="diary-entry-title">${escapeHtml(d.title)}</h3>
          <p class="diary-entry-body">${escapeHtml(d.content)}</p>
          ${
            d.photos && d.photos.length
              ? `<div class="diary-entry-photos">
                  ${d.photos
                    .map(
                      (src, i) =>
                        `<img src="${src}" alt="${escapeHtml(d.title)}" data-diary-photo="${d.id}" data-photo-idx="${i}" />`
                    )
                    .join("")}
                </div>`
              : ""
          }
          <div class="diary-entry-actions">
            <button class="action-link" data-edit-diary="${d.id}">编辑</button>
            <button class="action-link" data-del-diary="${d.id}">删除</button>
          </div>
        </article>
      `
      )
      .join("");
  }

  function renderPolaroidWall() {
    const wall = document.getElementById("polaroidWall");
    const all = collectAllPhotos();
    if (!all.length) {
      wall.innerHTML = `<div class="empty-state">相册墙空空的，点击右上角上传第一张拍立得照片吧。</div>`;
      return;
    }
    wall.innerHTML = all
      .map(
        (p, idx) => `
        <div class="polaroid-card" data-open-lightbox="${idx}">
          ${
            p.source === "gallery"
              ? `<button class="polaroid-del" data-del-photo="${p.id}" title="删除照片">×</button>`
              : ""
          }
          <div class="polaroid-img-wrap">
            <img src="${p.src}" alt="${escapeHtml(p.caption)}" />
          </div>
          <div class="polaroid-caption">${escapeHtml(p.caption)}</div>
          <div class="mono-stamp">${escapeHtml((p.date || "").replace(/-/g, "."))}</div>
        </div>
      `
      )
      .join("");
  }

  function renderWishes() {
    const total = state.wishes.length;
    const doneCount = state.wishes.filter((w) => w.done).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    document.getElementById("wishProgressText").textContent = `${doneCount} / ${total} 已完成 (${pct}%)`;
    document.getElementById("wishProgressFill").style.width = `${pct}%`;

    const list = state.wishes.filter((w) => {
      if (currentWishFilter === "done") return w.done;
      if (currentWishFilter === "todo") return !w.done;
      return true;
    });

    const grid = document.getElementById("wishGrid");
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state">当前分类下暂无心愿。</div>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (w) => `
        <div class="wish-card ${w.done ? "is-done" : ""}">
          <button class="wish-check" data-toggle-wish="${w.id}" aria-label="切换完成状态">${w.done ? "✓" : ""}</button>
          <div class="wish-body">
            <div class="wish-text">${escapeHtml(w.text)}</div>
            ${w.note ? `<div class="wish-note">${escapeHtml(w.note)}</div>` : ""}
            <div class="wish-meta">
              <span class="mono-stamp">${w.done && w.doneDate ? "打卡于 " + w.doneDate : "待解锁"}</span>
              <div>
                <button class="action-link" data-edit-wish="${w.id}">写感想</button>
                <button class="action-link" data-del-wish="${w.id}">删除</button>
              </div>
            </div>
          </div>
        </div>
      `
      )
      .join("");
  }

  function renderCapsules() {
    const grid = document.getElementById("capsuleGrid");
    if (!state.capsules.length) {
      grid.innerHTML = `<div class="empty-state">还没有悄悄话，写一封给 TA 或未来某天拆开的信吧。</div>`;
      return;
    }

    const today = todayStr(0);
    grid.innerHTML = state.capsules
      .map((c) => {
        const isLocked = c.unlockDate && c.unlockDate > today;
        if (isLocked) {
          return `
            <div class="capsule-card is-sealed">
              <div class="capsule-seal-icon">封</div>
              <strong>来自 ${escapeHtml(c.author)} 的时间胶囊</strong>
              <p class="small-muted">将于 ${escapeHtml(c.unlockDate.replace(/-/g, "."))} 自动解锁拆封</p>
              <button class="action-link" data-del-capsule="${c.id}">撤回删除</button>
            </div>
          `;
        }
        return `
          <div class="capsule-card">
            <div class="capsule-content">“${escapeHtml(c.content)}”</div>
            <div class="capsule-footer">
              <span class="mono-stamp">From ${escapeHtml(c.author)} · ${escapeHtml((c.createdAt || "").replace(/-/g, "."))}</span>
              <button class="action-link" data-del-capsule="${c.id}">删除</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  /* ============================================================
     MODALS & LIGHTBOX HELPERS
     ============================================================ */
  function openModal(id) {
    const el = document.getElementById(id);
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    el.classList.remove("is-open");
    el.setAttribute("aria-hidden", "true");
  }

  function openLightbox(items, startIdx) {
    lightboxItems = items;
    lightboxIndex = startIdx;
    updateLightboxView();
    const el = document.getElementById("lightboxModal");
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
  }

  function updateLightboxView() {
    const item = lightboxItems[lightboxIndex];
    if (!item) return;
    document.getElementById("lightboxImg").src = item.src;
    document.getElementById("lightboxCaption").textContent = item.caption || "";
    document.getElementById("lightboxDate").textContent = (item.date || "").replace(/-/g, ".");
  }

  function closeLightbox() {
    const el = document.getElementById("lightboxModal");
    el.classList.remove("is-open");
    el.setAttribute("aria-hidden", "true");
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-link, .mobile-tab").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("is-active", p.id === "tab-" + tabName);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ============================================================
     EVENT BINDINGS
     ============================================================ */
  function bindEvents() {
    // 1. Unlock form (Cloud server-side auth + Local fallback)
    document.getElementById("unlockForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("passcodeInput");
      const err = document.getElementById("gateError");
      const card = document.getElementById("gateCard");
      const entered = input.value.trim();

      if (isCloudMode) {
        try {
          const payload = await callSupabaseRpc("unlock_archive", { p_passcode: entered });
          if (payload && payload.ok) {
            activePasscode = entered;
            if (payload.state && payload.state.settings) {
              state = Object.assign(structuredClone(DEFAULT_STATE), payload.state);
              localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
              renderAll();
            } else {
              // First unlock ever: upload current local archive to Supabase cloud!
              await pushCloudState();
            }
            err.textContent = "";
            playOpeningSequence(true);
            return;
          } else {
            err.textContent = "密码不对哦，再试一次吧（默认 5201314）";
            card.classList.remove("shake");
            void card.offsetWidth;
            card.classList.add("shake");
            return;
          }
        } catch {
          // Offline fallback to local passcode check
        }
      }

      if (entered === state.settings.passcode) {
        activePasscode = entered;
        err.textContent = "";
        playOpeningSequence(true);
      } else {
        err.textContent = "密码不对哦，再试一次吧（默认 5201314）";
        card.classList.remove("shake");
        void card.offsetWidth;
        card.classList.add("shake");
      }
    });

    document.getElementById("resetPasscodeBtn").addEventListener("click", () => {
      if (confirm("将访问密码重置为默认的 5201314？（不会删除任何日记、照片或心情记录）")) {
        state.settings.passcode = "5201314";
        saveState();
        document.getElementById("passcodeInput").value = "5201314";
        document.getElementById("gateError").textContent = "";
        showToast("密码已恢复为 5201314，点击「开启回忆」即可进入");
      }
    });

    // 2. Navigation (Desktop + Mobile Bottom Tab Bar)
    document.querySelectorAll(".nav-link, .mobile-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.getElementById("syncNowBtn").addEventListener("click", () => {
      if (!isCloudMode) {
        showToast("当前为本地模式，部署到云端后即可实时同步");
      } else {
        pullCloudState(false);
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && isCloudMode && activePasscode) {
        pullCloudState(true);
      }
    });
    document.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.jump));
    });
    document.querySelector(".brand").addEventListener("click", (e) => {
      e.preventDefault();
      switchTab("home");
    });

    // 3. Music controls & Jukebox Drawer + NetEase Cloud Music
    document.getElementById("musicToggleBtn").addEventListener("click", () => MusicEngine.toggle());
    document.getElementById("musicNextBtn").addEventListener("click", () => MusicEngine.next());
    document.getElementById("openMusicDrawerBtn").addEventListener("click", () => {
      MusicEngine.syncVisuals();
      renderNeteaseSection();
      openModal("musicModal");
    });

    document.getElementById("musicModeTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".music-mode-btn");
      if (!btn) return;
      const mode = btn.dataset.musicMode;
      document.querySelectorAll(".music-mode-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      document.getElementById("musicPanelNetease").classList.toggle("is-active", mode === "netease");
      document.getElementById("musicPanelTurntable").classList.toggle("is-active", mode === "turntable");
      if (mode === "netease" && MusicEngine.isPlaying) {
        MusicEngine.pause();
      }
    });

    document.getElementById("neteaseAddForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const linkVal = document.getElementById("neteaseLinkInput").value;
      const titleVal = document.getElementById("neteaseTitleInput").value;
      const parsed = parseNeteaseInput(linkVal, titleVal);
      if (!parsed) {
        showToast("没识别到网易云 ID，请直接粘贴网易云分享链接或数字 ID");
        return;
      }
      if (!state.neteaseTracks) state.neteaseTracks = [];
      state.neteaseTracks.unshift(parsed);
      state.activeNeteaseId = parsed.id;
      if (MusicEngine.isPlaying) MusicEngine.pause();
      saveState();
      renderNeteaseSection();
      document.getElementById("neteaseAddForm").reset();
      showToast(`已加入网易云「${parsed.title}」并同步到云端 ☁`);
    });

    document.getElementById("drawerPrevBtn").addEventListener("click", () => MusicEngine.prev());
    document.getElementById("drawerPlayBtn").addEventListener("click", () => MusicEngine.toggle());
    document.getElementById("drawerNextBtn").addEventListener("click", () => MusicEngine.next());
    document.getElementById("audioSeekSlider").addEventListener("input", (e) => {
      MusicEngine.seekToPercent(Number(e.target.value));
    });
    document.getElementById("audioVolumeSlider").addEventListener("input", (e) => {
      const val = Number(e.target.value);
      MusicEngine.setVolume(val / 100);
      document.getElementById("audioVolumeVal").textContent = val + "%";
    });
    document.getElementById("musicUploadInput").addEventListener("change", (e) => {
      if (e.target.files && e.target.files.length) {
        MusicEngine.loadCustomFiles(e.target.files);
      }
    });

    // 3.5 Filmstrip play/pause toggle
    const filmFlowBtn = document.getElementById("toggleFilmFlowBtn");
    if (filmFlowBtn) {
      filmFlowBtn.addEventListener("click", () => {
        const track = document.getElementById("filmstripTrack");
        if (!track) return;
        const paused = track.classList.toggle("is-paused");
        filmFlowBtn.textContent = paused ? "▶ 继续流动" : "❚❚ 暂停流动";
      });
    }

    // 4. Topbar actions (Theme toggle, Replay, Lock, Settings)
    const applyVisualTheme = (isCandle) => {
      document.body.classList.toggle("theme-candle", isCandle);
      const label = isCandle ? "☀ 晨光" : "☾ 夜读";
      const btn = document.getElementById("themeToggleBtn");
      if (btn) btn.textContent = label;
      const gateBtn = document.getElementById("gateThemeToggle");
      if (gateBtn) gateBtn.textContent = label;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute("content", isCandle ? "#161412" : "#FAF8F4");
      try { localStorage.setItem("our_daily_life_theme", isCandle ? "candle" : "paper"); } catch {}
    };
    try {
      if (localStorage.getItem("our_daily_life_theme") === "candle") applyVisualTheme(true);
    } catch {}

    const onToggleTheme = () => {
      const next = !document.body.classList.contains("theme-candle");
      applyVisualTheme(next);
      showToast(next ? "已切换为「法式烛光 · 黑金夜读」模式" : "已切换为「晨光奶油 · 杂志宣纸」模式");
    };
    document.getElementById("themeToggleBtn").addEventListener("click", onToggleTheme);
    const gateThemeBtn = document.getElementById("gateThemeToggle");
    if (gateThemeBtn) gateThemeBtn.addEventListener("click", onToggleTheme);

    window.addEventListener("scroll", () => {
      const bar = document.getElementById("scrollProgress");
      if (!bar) return;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
      bar.style.width = pct + "%";
    }, { passive: true });

    document.getElementById("replayIntroBtn").addEventListener("click", () => {
      initPetals();
      drawPetals();
      playOpeningSequence(false);
    });
    document.getElementById("lockAppBtn").addEventListener("click", lockPrivateSpace);
    document.getElementById("openSettingsBtn").addEventListener("click", () => {
      document.getElementById("setBoyName").value = state.settings.boyName;
      document.getElementById("setGirlName").value = state.settings.girlName;
      document.getElementById("setStartDate").value = state.settings.startDate;
      document.getElementById("setPasscode").value = state.settings.passcode;
      document.getElementById("setQuote").value = state.settings.quote;
      openModal("settingsModal");
    });

    // 5. Close modals
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bg) => {
      bg.addEventListener("click", (e) => {
        if (e.target === bg) closeModal(bg.id);
      });
    });

    // 6. Diary editor
    const openNewDiary = () => {
      document.getElementById("diaryModalTitle").textContent = "写一篇新日记";
      document.getElementById("diaryEditId").value = "";
      document.getElementById("diaryTitleInput").value = "";
      document.getElementById("diaryDateInput").value = todayStr(0);
      document.getElementById("diaryTagInput").value = "日常";
      document.getElementById("diaryMoodInput").value = "☀️ 晴朗温柔";
      document.getElementById("diaryLocationInput").value = "";
      document.getElementById("diaryContentInput").value = "";
      document.getElementById("diaryPhotosInput").value = "";
      pendingDiaryPhotos = [];
      document.getElementById("diaryPhotoPreview").innerHTML = "";
      openModal("diaryModal");
    };
    document.getElementById("newDiaryBtn").addEventListener("click", openNewDiary);
    document.getElementById("heroQuickDiaryBtn").addEventListener("click", openNewDiary);

    document.getElementById("diaryPhotosInput").addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        const dataUrl = await compressImageFile(f);
        pendingDiaryPhotos.push(dataUrl);
      }
      document.getElementById("diaryPhotoPreview").innerHTML = pendingDiaryPhotos
        .map((src) => `<img src="${src}" alt="预览" />`)
        .join("");
    });

    document.getElementById("diaryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const editId = document.getElementById("diaryEditId").value;
      const entry = {
        id: editId || "d_" + Date.now(),
        title: document.getElementById("diaryTitleInput").value.trim(),
        date: document.getElementById("diaryDateInput").value,
        tag: document.getElementById("diaryTagInput").value,
        mood: document.getElementById("diaryMoodInput").value,
        location: document.getElementById("diaryLocationInput").value.trim(),
        content: document.getElementById("diaryContentInput").value.trim(),
        photos: [...pendingDiaryPhotos]
      };
      if (editId) {
        const idx = state.diaries.findIndex((d) => d.id === editId);
        if (idx >= 0) state.diaries[idx] = entry;
      } else {
        state.diaries.unshift(entry);
      }
      saveState();
      renderAll();
      closeModal("diaryModal");
      showToast(editId ? "日记已更新" : "新日记已珍藏");
    });

    // Diary filters
    document.getElementById("diaryTagFilters").addEventListener("click", (e) => {
      const btn = e.target.closest(".tag-pill");
      if (!btn) return;
      currentDiaryTag = btn.dataset.tag;
      document.querySelectorAll("#diaryTagFilters .tag-pill").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderDiaries();
    });
    document.getElementById("diarySearchInput").addEventListener("input", (e) => {
      currentDiarySearch = e.target.value.trim();
      renderDiaries();
    });

    // 7. Polaroid photo upload
    document.getElementById("newPhotoBtn").addEventListener("click", () => {
      document.getElementById("photoForm").reset();
      document.getElementById("polaroidDateInput").value = todayStr(0);
      openModal("photoModal");
    });
    document.getElementById("photoForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const file = document.getElementById("polaroidFileInput").files[0];
      if (!file) return;
      const src = await compressImageFile(file);
      state.photos.unshift({
        id: "p_" + Date.now(),
        src,
        caption: document.getElementById("polaroidCaptionInput").value.trim(),
        date: document.getElementById("polaroidDateInput").value
      });
      saveState();
      renderAll();
      closeModal("photoModal");
      showToast("已存入拍立得相册");
    });

    // 8. Anniversaries
    document.getElementById("addAnniversaryBtn").addEventListener("click", () => {
      document.getElementById("anniversaryForm").reset();
      openModal("anniversaryModal");
    });
    document.getElementById("anniversaryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.anniversaries.push({
        id: "a_" + Date.now(),
        name: document.getElementById("annivNameInput").value.trim(),
        date: document.getElementById("annivDateInput").value
      });
      saveState();
      renderAnniversaries();
      closeModal("anniversaryModal");
      showToast("已添加纪念日倒计时");
    });

    // 9. Wishes
    document.getElementById("newWishBtn").addEventListener("click", () => {
      document.getElementById("wishModalTitle").textContent = "添加新的心愿";
      document.getElementById("wishEditId").value = "";
      document.getElementById("wishTextInput").value = "";
      document.getElementById("wishNoteInput").value = "";
      openModal("wishModal");
    });
    document.getElementById("wishForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const editId = document.getElementById("wishEditId").value;
      const text = document.getElementById("wishTextInput").value.trim();
      const note = document.getElementById("wishNoteInput").value.trim();
      if (editId) {
        const item = state.wishes.find((w) => w.id === editId);
        if (item) {
          item.text = text;
          item.note = note;
        }
      } else {
        state.wishes.unshift({ id: "w_" + Date.now(), text, done: false, doneDate: "", note });
      }
      saveState();
      renderWishes();
      closeModal("wishModal");
      showToast("心愿清单已更新");
    });
    document.getElementById("wishFilters").addEventListener("click", (e) => {
      const btn = e.target.closest(".tag-pill");
      if (!btn) return;
      currentWishFilter = btn.dataset.wishFilter;
      document.querySelectorAll("#wishFilters .tag-pill").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderWishes();
    });

    // 10. Capsules
    document.getElementById("newCapsuleBtn").addEventListener("click", () => {
      document.getElementById("capsuleForm").reset();
      document.getElementById("capsuleAuthorInput").value = state.settings.boyName;
      openModal("capsuleModal");
    });
    document.getElementById("capsuleForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.capsules.unshift({
        id: "c_" + Date.now(),
        author: document.getElementById("capsuleAuthorInput").value.trim(),
        createdAt: todayStr(0),
        unlockDate: document.getElementById("capsuleUnlockDateInput").value,
        content: document.getElementById("capsuleContentInput").value.trim()
      });
      saveState();
      renderCapsules();
      closeModal("capsuleModal");
      showToast("悄悄话已投递封存");
    });

    // 11. Settings & Backup
    document.getElementById("settingsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.settings.boyName = document.getElementById("setBoyName").value.trim() || "林屿";
      state.settings.girlName = document.getElementById("setGirlName").value.trim() || "苏晚";
      state.settings.startDate = document.getElementById("setStartDate").value;
      const newPass = document.getElementById("setPasscode").value.trim() || "5201314";
      state.settings.passcode = newPass;
      state.settings.quote = document.getElementById("setQuote").value.trim();
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
      if (isCloudMode && activePasscode) {
        pushCloudState(newPass);
      } else {
        activePasscode = newPass;
      }
      renderAll();
      closeModal("settingsModal");
      showToast("专属设置与新密码已保存");
    });

    document.getElementById("exportDataBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `our-daily-life-backup-${todayStr(0)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("回忆备份已导出");
    });

    document.getElementById("importDataInput").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!imported.settings) throw new Error("格式不正确");
          state = Object.assign(structuredClone(DEFAULT_STATE), imported);
          saveState();
          renderAll();
          closeModal("settingsModal");
          showToast("回忆备份已成功导入！");
        } catch {
          showToast("备份文件格式有误，无法导入");
        }
      };
      reader.readAsText(file);
    });

    // 11.5 Home Pulse & Mood Journal Events
    document.getElementById("missYouBtn").addEventListener("click", (e) => {
      state.missYouCount = (state.missYouCount || 0) + 1;
      saveState();
      document.getElementById("missYouCount").textContent = state.missYouCount;
      spawnMissYouHearts(e.currentTarget);
      showToast(`已悄悄发送第 ${state.missYouCount} 次想念 ♡`);
    });

    document.getElementById("nextPromptBtn").addEventListener("click", () => {
      currentPromptIndex = (currentPromptIndex + 1) % DAILY_PROMPTS.length;
      document.getElementById("dailyPromptText").textContent = `“${DAILY_PROMPTS[currentPromptIndex]}”`;
    });

    document.getElementById("answerPromptBtn").addEventListener("click", () => {
      openNewDiary();
      document.getElementById("diaryTitleInput").value = DAILY_PROMPTS[currentPromptIndex];
      document.getElementById("diaryTagInput").value = "日常";
    });

    document.getElementById("moodPersonSwitch").addEventListener("click", (e) => {
      const btn = e.target.closest(".person-btn");
      if (!btn) return;
      activeMoodPerson = btn.dataset.person;
      const existing = state.moods && state.moods[selectedCalendarDate] && state.moods[selectedCalendarDate][activeMoodPerson];
      if (existing) {
        selectedMoodKey = existing.mood;
        selectedEnergy = existing.energy || 4;
        selectedNeed = existing.need || NEED_TAGS[0];
        document.getElementById("moodNoteInput").value = existing.note || "";
      } else {
        document.getElementById("moodNoteInput").value = "";
      }
      renderMoodPage();
    });

    document.getElementById("moodLogDate").addEventListener("change", (e) => {
      if (!e.target.value) return;
      selectedCalendarDate = e.target.value;
      const [y, m] = selectedCalendarDate.split("-").map(Number);
      calendarYear = y;
      calendarMonth = m - 1;
      renderMoodPage();
    });

    document.getElementById("saveMoodBtn").addEventListener("click", () => {
      const dateStr = document.getElementById("moodLogDate").value || todayStr(0);
      selectedCalendarDate = dateStr;
      if (!state.moods) state.moods = {};
      if (!state.moods[dateStr]) state.moods[dateStr] = {};
      state.moods[dateStr][activeMoodPerson] = {
        mood: selectedMoodKey,
        energy: selectedEnergy,
        need: selectedNeed,
        note: document.getElementById("moodNoteInput").value.trim()
      };
      saveState();
      renderHomePulse();
      renderMoodPage();
      const who = activeMoodPerson === "boy" ? state.settings.boyName : state.settings.girlName;
      showToast(`已记录 ${who} 在 ${dateStr} 的心情`);
    });

    document.getElementById("calPrevBtn").addEventListener("click", () => {
      calendarMonth--;
      if (calendarMonth < 0) {
        calendarMonth = 11;
        calendarYear--;
      }
      renderMoodCalendar();
      renderMonthlyMoodStats();
    });

    document.getElementById("calNextBtn").addEventListener("click", () => {
      calendarMonth++;
      if (calendarMonth > 11) {
        calendarMonth = 0;
        calendarYear++;
      }
      renderMoodCalendar();
      renderMonthlyMoodStats();
    });

    // 11.6 Location & Footprints Events
    document.getElementById("locPersonSwitch").addEventListener("click", (e) => {
      const btn = e.target.closest(".person-btn");
      if (!btn) return;
      activeLocPerson = btn.dataset.locPerson;
      renderLocations();
    });

    document.getElementById("locateMeBtn").addEventListener("click", async () => {
      const btn = document.getElementById("locateMeBtn");
      btn.disabled = true;
      btn.textContent = "定位中...";
      try {
        const res = await getBrowserPosition();
        if (!state.locations) state.locations = {};
        state.locations[activeLocPerson] = {
          place: res.place,
          lat: res.lat,
          lng: res.lng,
          updatedAt: new Date().toISOString()
        };
        saveState();
        renderLocations();
        const who = activeLocPerson === "boy" ? state.settings.boyName : state.settings.girlName;
        showToast(`已更新 ${who} 的位置：${res.place}`);
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "📍 更新我的位置";
      }
    });

    document.getElementById("manualLocBtn").addEventListener("click", () => {
      const who = activeLocPerson === "boy" ? state.settings.boyName : state.settings.girlName;
      const cur = (state.locations && state.locations[activeLocPerson] && state.locations[activeLocPerson].place) || "";
      const input = prompt(`手动填写 ${who} 此刻的位置或状态（例如：在公司加班 / 正在回家的地铁上）：`, cur);
      if (input && input.trim()) {
        if (!state.locations) state.locations = {};
        const prev = state.locations[activeLocPerson] || {};
        state.locations[activeLocPerson] = {
          place: input.trim(),
          lat: prev.lat ?? null,
          lng: prev.lng ?? null,
          updatedAt: new Date().toISOString()
        };
        saveState();
        renderLocations();
        showToast(`已更新 ${who} 的位置标签`);
      }
    });

    document.getElementById("openFootprintsBtn").addEventListener("click", () => {
      document.getElementById("fpDateInput").value = todayStr(0);
      renderFootprintList();
      openModal("footprintModal");
    });

    document.getElementById("fpUseCurrentBtn").addEventListener("click", async () => {
      const btn = document.getElementById("fpUseCurrentBtn");
      btn.disabled = true;
      btn.textContent = "定位中...";
      try {
        const res = await getBrowserPosition();
        document.getElementById("fpPlaceInput").value = res.place;
        showToast("已自动填入当前定位");
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "📍 填入当前定位";
      }
    });

    document.getElementById("footprintForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!state.footprints) state.footprints = [];
      state.footprints.unshift({
        id: "f_" + Date.now(),
        place: document.getElementById("fpPlaceInput").value.trim(),
        date: document.getElementById("fpDateInput").value,
        note: document.getElementById("fpNoteInput").value.trim()
      });
      saveState();
      renderLocations();
      document.getElementById("footprintForm").reset();
      document.getElementById("fpDateInput").value = todayStr(0);
      showToast("已点亮新的恋爱足迹 📍");
    });

    document.getElementById("diaryLocateBtn").addEventListener("click", async () => {
      const btn = document.getElementById("diaryLocateBtn");
      btn.disabled = true;
      btn.textContent = "定位中...";
      try {
        const res = await getBrowserPosition();
        document.getElementById("diaryLocationInput").value = res.place;
        showToast("已获取当前位置");
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "📍 定位";
      }
    });

    // 12. Delegated clicks inside dynamic grids
    document.addEventListener("click", (e) => {
      const pickMood = e.target.closest("[data-pick-mood]");
      if (pickMood) {
        selectedMoodKey = pickMood.dataset.pickMood;
        renderMoodPage();
        return;
      }

      const pickEnergy = e.target.closest("[data-pick-energy]");
      if (pickEnergy) {
        selectedEnergy = Number(pickEnergy.dataset.pickEnergy);
        renderMoodPage();
        return;
      }

      const pickNeed = e.target.closest("[data-pick-need]");
      if (pickNeed) {
        selectedNeed = pickNeed.dataset.pickNeed;
        renderMoodPage();
        return;
      }

      const calCell = e.target.closest("[data-cal-date]");
      if (calCell) {
        selectedCalendarDate = calCell.dataset.calDate;
        document.getElementById("moodLogDate").value = selectedCalendarDate;
        const existing = state.moods && state.moods[selectedCalendarDate] && state.moods[selectedCalendarDate][activeMoodPerson];
        if (existing) {
          selectedMoodKey = existing.mood;
          selectedEnergy = existing.energy || 4;
          selectedNeed = existing.need || NEED_TAGS[0];
          document.getElementById("moodNoteInput").value = existing.note || "";
        } else {
          document.getElementById("moodNoteInput").value = "";
        }
        renderMoodPage();
        return;
      }
      const delAnniv = e.target.closest("[data-del-anniv]");
      if (delAnniv) {
        state.anniversaries = state.anniversaries.filter((a) => a.id !== delAnniv.dataset.delAnniv);
        saveState();
        renderAnniversaries();
        return;
      }

      const jumpTab = e.target.closest("[data-jump]");
      if (jumpTab) {
        switchTab(jumpTab.dataset.jump);
        return;
      }

      if (e.target.closest("#heroStatFootprint")) {
        document.getElementById("openFootprintsBtn").click();
        return;
      }

      const jumpDiary = e.target.closest("[data-jump-diary]");
      if (jumpDiary) {
        switchTab("diary");
        return;
      }

      const editDiary = e.target.closest("[data-edit-diary]");
      if (editDiary) {
        const d = state.diaries.find((x) => x.id === editDiary.dataset.editDiary);
        if (!d) return;
        document.getElementById("diaryModalTitle").textContent = "编辑日记";
        document.getElementById("diaryEditId").value = d.id;
        document.getElementById("diaryTitleInput").value = d.title;
        document.getElementById("diaryDateInput").value = d.date;
        document.getElementById("diaryTagInput").value = d.tag;
        document.getElementById("diaryMoodInput").value = d.mood;
        document.getElementById("diaryLocationInput").value = d.location || "";
        document.getElementById("diaryContentInput").value = d.content;
        pendingDiaryPhotos = [...(d.photos || [])];
        document.getElementById("diaryPhotoPreview").innerHTML = pendingDiaryPhotos
          .map((src) => `<img src="${src}" alt="预览" />`)
          .join("");
        openModal("diaryModal");
        return;
      }

      const delDiary = e.target.closest("[data-del-diary]");
      if (delDiary) {
        state.diaries = state.diaries.filter((d) => d.id !== delDiary.dataset.delDiary);
        saveState();
        renderAll();
        showToast("已删除该篇日记");
        return;
      }

      const diaryPhoto = e.target.closest("[data-diary-photo]");
      if (diaryPhoto) {
        const d = state.diaries.find((x) => x.id === diaryPhoto.dataset.diaryPhoto);
        if (d && d.photos) {
          const items = d.photos.map((src) => ({ src, caption: d.title, date: d.date }));
          openLightbox(items, Number(diaryPhoto.dataset.photoIdx || 0));
        }
        return;
      }

      const delPhoto = e.target.closest("[data-del-photo]");
      if (delPhoto) {
        e.stopPropagation();
        state.photos = state.photos.filter((p) => p.id !== delPhoto.dataset.delPhoto);
        saveState();
        renderAll();
        showToast("已移除该张拍立得");
        return;
      }

      const lbHome = e.target.closest("[data-open-lightbox-home]");
      if (lbHome) {
        openLightbox(collectAllPhotos(), Number(lbHome.dataset.openLightboxHome));
        return;
      }

      const lbWall = e.target.closest("[data-open-lightbox]");
      if (lbWall) {
        openLightbox(collectAllPhotos(), Number(lbWall.dataset.openLightbox));
        return;
      }

      const toggleWish = e.target.closest("[data-toggle-wish]");
      if (toggleWish) {
        const w = state.wishes.find((x) => x.id === toggleWish.dataset.toggleWish);
        if (w) {
          w.done = !w.done;
          w.doneDate = w.done ? todayStr(0) : "";
          saveState();
          renderWishes();
          if (w.done) showToast("恭喜解锁一件浪漫小事！");
        }
        return;
      }

      const editWish = e.target.closest("[data-edit-wish]");
      if (editWish) {
        const w = state.wishes.find((x) => x.id === editWish.dataset.editWish);
        if (!w) return;
        document.getElementById("wishModalTitle").textContent = "编辑心愿与感想";
        document.getElementById("wishEditId").value = w.id;
        document.getElementById("wishTextInput").value = w.text;
        document.getElementById("wishNoteInput").value = w.note || "";
        openModal("wishModal");
        return;
      }

      const delWish = e.target.closest("[data-del-wish]");
      if (delWish) {
        state.wishes = state.wishes.filter((w) => w.id !== delWish.dataset.delWish);
        saveState();
        renderWishes();
        return;
      }

      const delFootprint = e.target.closest("[data-del-footprint]");
      if (delFootprint) {
        state.footprints = (state.footprints || []).filter((f) => f.id !== delFootprint.dataset.delFootprint);
        saveState();
        renderLocations();
        showToast("已删除该条足迹");
        return;
      }

      const playNe = e.target.closest("[data-play-netease]");
      if (playNe && !e.target.closest("[data-del-netease]")) {
        state.activeNeteaseId = playNe.dataset.playNetease;
        if (MusicEngine.isPlaying) MusicEngine.pause();
        saveState();
        renderNeteaseSection();
        return;
      }

      const delNe = e.target.closest("[data-del-netease]");
      if (delNe) {
        e.stopPropagation();
        state.neteaseTracks = (state.neteaseTracks || []).filter((t) => t.id !== delNe.dataset.delNetease);
        if (state.activeNeteaseId === delNe.dataset.delNetease) {
          state.activeNeteaseId = state.neteaseTracks[0] ? state.neteaseTracks[0].id : "";
        }
        saveState();
        renderNeteaseSection();
        showToast("已移除该条网易云收藏");
        return;
      }

      const delTrack = e.target.closest("[data-del-track]");
      if (delTrack) {
        e.stopPropagation();
        MusicEngine.removeTrack(Number(delTrack.dataset.delTrack));
        return;
      }

      if (e.target.closest("#restoreBuiltinBtn")) {
        MusicEngine.restoreBuiltinTracks();
        return;
      }

      const selTrack = e.target.closest("[data-select-track]");
      if (selTrack) {
        MusicEngine.selectTrack(Number(selTrack.dataset.selectTrack));
        return;
      }

      const delCapsule = e.target.closest("[data-del-capsule]");
      if (delCapsule) {
        state.capsules = state.capsules.filter((c) => c.id !== delCapsule.dataset.delCapsule);
        saveState();
        renderCapsules();
        showToast("已删除该条悄悄话");
      }
    });

    // 13. Lightbox controls & keyboard
    document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
    document.getElementById("lightboxPrev").addEventListener("click", () => {
      lightboxIndex = (lightboxIndex - 1 + lightboxItems.length) % lightboxItems.length;
      updateLightboxView();
    });
    document.getElementById("lightboxNext").addEventListener("click", () => {
      lightboxIndex = (lightboxIndex + 1) % lightboxItems.length;
      updateLightboxView();
    });
    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("lightboxModal");
      if (!lb.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") document.getElementById("lightboxPrev").click();
      if (e.key === "ArrowRight") document.getElementById("lightboxNext").click();
    });
  }

  /* ============================================================
     BOOTSTRAP + CLOUD LOCK-SCREEN META + PWA SERVICE WORKER
     ============================================================ */
  initPetals();
  drawPetals();
  renderAll();
  bindEvents();
  setInterval(updateLiveCounter, 1000);

  // Immediately hydrate lock screen names & days from cloud BEFORE unlocking
  callSupabaseRpc("get_gate_meta", {})
    .then((meta) => {
      if (meta && meta.boyName) {
        state.settings.boyName = meta.boyName;
        state.settings.girlName = meta.girlName || state.settings.girlName;
        if (meta.startDate) state.settings.startDate = meta.startDate;
        if (meta.quote) state.settings.quote = meta.quote;
        updateGateBranding();
      }
    })
    .catch(() => {});

  setInterval(() => {
    if (document.visibilityState === "visible" && isCloudMode && activePasscode) {
      pullCloudState(true);
    }
  }, 25000);

  if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
  }
})();
