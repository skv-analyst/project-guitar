(function () {
  "use strict";

  var SETTINGS_KEY = "gp:intervalSeconds";
  var STEP = 5;
  var MAX_TIMEOUT_MS = 2147483647;
  var signal = document.getElementById("intervalSignal");
  var duration = document.getElementById("intervalDuration");
  var decrease = document.getElementById("intervalDecrease");
  var increase = document.getElementById("intervalIncrease");
  var toggle = document.getElementById("intervalToggle");
  var announcement = document.getElementById("intervalAnnouncement");

  var seconds = 60;
  try {
    var saved = Number(localStorage.getItem(SETTINGS_KEY));
    if (Number.isSafeInteger(saved) && saved >= STEP && saved % STEP === 0) seconds = saved;
  } catch (e) {
    // Настройка остаётся доступна до закрытия страницы.
  }

  var startedAt = null;
  var timeout = null;
  var intervalShown = 0;

  function renderControls() {
    var running = startedAt !== null;
    duration.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    decrease.disabled = running || seconds === STEP;
    increase.disabled = running;
    toggle.textContent = running ? "Стоп таймера" : "Старт таймера";
    toggle.classList.toggle("playing", running);
  }

  function changeDuration(delta) {
    seconds = Math.max(STEP, seconds + delta);
    try {
      localStorage.setItem(SETTINGS_KEY, String(seconds));
    } catch (e) {
      // Текущая длительность уже обновлена.
    }
    renderControls();
  }

  function updateSignal() {
    clearTimeout(timeout);
    var period = seconds * 1000;
    var elapsed = performance.now() - startedAt;
    // Считаем от старта, чтобы задержки отдельных таймеров не сдвигали смены.
    var completed = Math.floor(elapsed / period);
    var terracotta = completed % 2 === 1;
    signal.classList.toggle("sand", !terracotta);
    signal.classList.toggle("terracotta", terracotta);
    if (completed !== intervalShown) {
      intervalShown = completed;
      announcement.textContent = terracotta ?
        "Интервал завершён. Терракотовый фон." : "Интервал завершён. Песочный фон.";
    }
    var nextDelay = Math.ceil(period - elapsed % period);
    timeout = setTimeout(updateSignal, Math.min(nextDelay, MAX_TIMEOUT_MS));
  }

  toggle.addEventListener("click", function () {
    if (startedAt === null) {
      intervalShown = 0;
      startedAt = performance.now();
      updateSignal();
    } else {
      clearTimeout(timeout);
      startedAt = null;
      signal.classList.remove("sand", "terracotta");
      announcement.textContent = "";
    }
    renderControls();
  });

  decrease.addEventListener("click", function () { changeDuration(-STEP); });
  increase.addEventListener("click", function () { changeDuration(STEP); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && startedAt !== null) updateSignal();
  });
  renderControls();
})();
