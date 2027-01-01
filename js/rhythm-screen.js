/*
 * Звуковой метроном.
 *
 * Такт всегда 4 доли; переключатель "signature" — это не размер такта,
 * а разрешение клика метронома внутри доли: 4/4 = клик на каждую долю,
 * 4/8 = клик на каждую восьмую, 4/16 = клик на каждую шестнадцатую.
 *
 * Метроном намеренно продолжает играть при переключении вкладок (как и
 * раньше) — экраны скрываются через CSS display:none, а не удаляются из
 * DOM, поэтому таймеры планировщика не прерываются.
 */
(function () {
  "use strict";

  var bpmValueEl = document.getElementById("bpmValue");
  var startBtn = document.getElementById("startBtn");
  var tapBtn = document.getElementById("tapBtn");
  var accentSwitchEl = document.getElementById("accentSwitch");
  var statusEl = document.getElementById("metronomeStatus");

  // ---------- metronome state ----------
  var bpm = 70;
  var playing = false;
  var audioCtx = null;
  var nextNoteTime = 0;
  var currentClick = 0;
  var schedulerTimer = null;
  var accentFirst = true;
  var signature = "4/4";
  var CLICKS_PER_BEAT = { "4/4": 1, "4/8": 2, "4/16": 4 };

  var LOOKAHEAD = 25;
  var SCHEDULE_AHEAD = 0.1;

  function totalClicks() { return 4 * CLICKS_PER_BEAT[signature]; }
  function secondsPerClick() { return (60 / bpm) / CLICKS_PER_BEAT[signature]; }

  function setAudioSessionType(type) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = type;
    } catch (e) {
      // Web Audio также работает в браузерах без Audio Session API.
    }
  }

  function releaseAudio() {
    if (audioCtx && audioCtx.state !== "closed") audioCtx.close().catch(function () {});
    audioCtx = null;
  }

  function showStatus(message) {
    statusEl.textContent = message;
    statusEl.hidden = !message;
  }

  async function resumeAudio() {
    var timeout;
    try {
      await Promise.race([
        audioCtx.resume(),
        new Promise(function (_, reject) {
          timeout = setTimeout(function () { reject(new Error("AudioContext resume timed out")); }, 2000);
        })
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }

  function playClick(time, isAccent) {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.frequency.value = isAccent ? 1400 : 900;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.gain.setValueAtTime(isAccent ? 0.25 : 0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    osc.start(time);
    osc.stop(time + 0.07);
  }

  function scheduler() {
    while (nextNoteTime < audioCtx.currentTime + SCHEDULE_AHEAD) {
      var isAccent = accentFirst && currentClick === 0;
      playClick(nextNoteTime, isAccent);

      nextNoteTime += secondsPerClick();
      currentClick = (currentClick + 1) % totalClicks();
    }
    schedulerTimer = setTimeout(scheduler, LOOKAHEAD);
  }

  // Секундомер (session-screen.js) по этим событиям считает средний темп
  // сессии: сколько времени метроном реально играл и на каком BPM.
  function notifyState() {
    window.gpMetronome = { playing: playing, bpm: bpm };
    document.dispatchEvent(new CustomEvent("gp:metronome", { detail: window.gpMetronome }));
  }

  function setBpm(value) {
    if (!Number.isFinite(value)) return;
    bpm = Math.min(240, Math.max(30, value));
    bpmValueEl.textContent = String(bpm);
    localStorage.setItem("gp:bpm", String(bpm));
    notifyState();
  }

  function setPlaying(active) {
    playing = active;
    startBtn.textContent = playing ? "СТОП" : "СТАРТ";
    startBtn.classList.toggle("playing", playing);
    if (!playing) {
      clearTimeout(schedulerTimer);
      setAudioSessionType("auto");
    }
    notifyState();
  }

  async function startStop() {
    if (startBtn.disabled) return;
    if (playing) {
      setPlaying(false);
      return;
    }

    startBtn.disabled = true;
    showStatus("");
    try {
      if (audioCtx && (audioCtx.state === "interrupted" || audioCtx.state === "closed")) releaseAudio();
      setAudioSessionType("playback");
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioCtx.addEventListener("statechange", function (event) {
          if (event.currentTarget === audioCtx && playing && audioCtx.state !== "running") {
            setPlaying(false);
            showStatus("Звук прерван. Нажмите «Старт», чтобы продолжить.");
          }
        });
      }
      if (audioCtx.state !== "running") await resumeAudio();
      if (audioCtx.state !== "running") throw new Error("AudioContext is not running");
      currentClick = 0;
      nextNoteTime = audioCtx.currentTime + 0.05;
      scheduler();
      setPlaying(true);
    } catch (e) {
      setPlaying(false);
      releaseAudio();
      showStatus("Звук не запустился. Нажмите «Старт» ещё раз.");
    } finally {
      startBtn.disabled = false;
    }
  }

  var tapTimes = [];
  function tapTempo() {
    var now = performance.now();
    tapTimes.push(now);
    tapTimes = tapTimes.filter(function (t) { return now - t < 2500; });
    if (tapTimes.length >= 2) {
      var intervals = [];
      for (var i = 1; i < tapTimes.length; i++) intervals.push(tapTimes[i] - tapTimes[i - 1]);
      var avg = intervals.reduce(function (a, b) { return a + b; }, 0) / intervals.length;
      setBpm(Math.round(60000 / avg));
    }
  }

  document.querySelectorAll(".bpm-controls [data-delta]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setBpm(bpm + Number(btn.dataset.delta));
    });
  });

  document.querySelectorAll(".signature-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      signature = btn.dataset.sig;
      document.querySelectorAll(".signature-btn").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      currentClick = 0;
      localStorage.setItem("gp:signature", signature);
    });
  });

  startBtn.addEventListener("click", startStop);
  tapBtn.addEventListener("click", tapTempo);
  accentSwitchEl.addEventListener("click", function () {
    accentFirst = !accentFirst;
    accentSwitchEl.classList.toggle("on", accentFirst);
    localStorage.setItem("gp:accent", accentFirst ? "1" : "0");
  });

  // Restore last-used settings (persistence, как и раньше у метронома).
  var savedBpm = parseInt(localStorage.getItem("gp:bpm"), 10);
  setBpm(Number.isFinite(savedBpm) ? savedBpm : bpm);

  var savedSignature = localStorage.getItem("gp:signature");
  if (savedSignature && CLICKS_PER_BEAT[savedSignature]) {
    signature = savedSignature;
    document.querySelectorAll(".signature-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.sig === signature);
    });
  }

  var savedAccent = localStorage.getItem("gp:accent");
  if (savedAccent !== null) {
    accentFirst = savedAccent === "1";
    accentSwitchEl.classList.toggle("on", accentFirst);
  }
})();
