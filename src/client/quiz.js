// Client-side interactive 5-question Mini-Quiz grader for /academy/ pages
(function () {
  document.querySelectorAll('.quiz-box').forEach(function (box) {
    var btn = box.querySelector('[data-quiz-grade]');
    var out = box.querySelector('[data-quiz-result]');
    if (!btn || !out) return;
    btn.addEventListener('click', function () {
      var qs = box.querySelectorAll('[data-q-ans]');
      var score = 0;
      qs.forEach(function (qEl) {
        var correct = qEl.getAttribute('data-q-ans');
        var picked = qEl.querySelector('input[type="radio"]:checked');
        qEl.querySelectorAll('.quiz-opt').forEach(function (lbl) {
          lbl.classList.remove('is-correct', 'is-wrong');
          var inp = lbl.querySelector('input');
          if (inp && inp.value === correct) lbl.classList.add('is-correct');
          else if (inp && inp.checked) lbl.classList.add('is-wrong');
        });
        if (picked && picked.value === correct) score++;
      });
      out.textContent = 'Score: ' + score + ' / ' + qs.length + (score === qs.length ? ' — Excellent! Ready for lab cutover.' : ' — Review highlighted answers above.');
      out.style.display = 'block';
    });
  });
})();
