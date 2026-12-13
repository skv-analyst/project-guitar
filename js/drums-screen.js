(function () {
  "use strict";

  // Заглавная буква отмечает акцент. Вторая группа зеркалит первую.
  var exercises = [
    { name: "Одиночный парадидл", strokes: "Rlrr", perClick: 4 },
    { name: "Двойной парадидл", strokes: "Rlrlrr", perClick: 3 },
    { name: "Тройной парадидл", strokes: "Rlrlrlrr", perClick: 4 },
    { name: "Парадидл-дидл", strokes: "Rlrrll", perClick: 3,
      note: "Повторяй одну группу, затем начни с другой руки." },
    { name: "Парадидл с двойкой в середине", strokes: "rllR", perClick: 4 },
    { name: "Парадидл с двойкой в начале", strokes: "rrLr", perClick: 4 }
  ];

  function renderGroup(strokes, mirrored) {
    var labels = [];
    var cubes = Array.from(strokes, function (stroke) {
      var isRight = (stroke.toUpperCase() === "R") !== mirrored;
      var accented = stroke === stroke.toUpperCase();
      var color = accented ? " drum-accent" : isRight ? "" : " drum-left";
      labels.push((isRight ? "правая" : "левая") + (accented ? " с акцентом" : ""));
      return '<span class="seq-cube' + color + '" aria-hidden="true">' + (isRight ? "R" : "L") + "</span>";
    });
    return '<div class="seq-cubes drum-group" role="img" aria-label="' + labels.join(", ") + '">' + cubes.join("") + "</div>";
  }

  document.getElementById("drumsGrid").innerHTML = exercises.map(function (exercise) {
    var timing = exercise.perClick + " удара на клик";
    if (exercise.note) timing += ". " + exercise.note;
    return '<article class="drum-exercise">' +
      "<h2>" + exercise.name + "</h2>" +
      '<p class="drum-timing">' + timing + "</p>" +
      '<div class="drum-pattern">' + renderGroup(exercise.strokes, false) +
      renderGroup(exercise.strokes, true) + "</div>" +
      "</article>";
  }).join("");
})();
