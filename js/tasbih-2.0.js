/* v2.0: عدّاد التسبيح في صفحته المستقلة */
(function () {
    var KEY = 'rafeeq.tasbih';
    var state = { count: 0, target: 33, rounds: 0 };

    function load() {
        var saved = null;
        try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
        if (saved && Number.isInteger(saved.count) && saved.count >= 0) state.count = saved.count;
        if (saved && [33, 100, 1000].indexOf(saved.target) !== -1) state.target = saved.target;
        if (saved && Number.isInteger(saved.rounds) && saved.rounds >= 0) state.rounds = saved.rounds;
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }

    function arabicNum(n) {
        return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; });
    }

    function paint() {
        var tap = document.getElementById('tasbihTap');
        if (!tap) return;
        var percent = state.target ? Math.min(100, Math.round(100 * state.count / state.target)) : 0;
        tap.style.setProperty('--p', String(percent));
        document.getElementById('tasbihCount').textContent = arabicNum(state.count);
        document.getElementById('tasbihSub').textContent = 'من ' + arabicNum(state.target);
        document.getElementById('tasbihRounds').textContent = 'الجولات: ' + arabicNum(state.rounds);
        var btns = document.querySelectorAll('.tasbih-targets button');
        for (var i = 0; i < btns.length; i++) {
            btns[i].classList.toggle('active', Number(btns[i].dataset.target) === state.target);
        }
    }

    function tap() {
        state.count += 1;
        if (state.count >= state.target) {
            state.rounds += 1;
            state.count = 0;
            if (navigator.vibrate) { try { navigator.vibrate([45, 60, 45]); } catch (e) {} }
        } else if (navigator.vibrate) {
            try { navigator.vibrate(14); } catch (e) {}
        }
        save();
        paint();
    }

    load();
    paint();
    document.getElementById('tasbihTap').addEventListener('click', tap);
    document.getElementById('tasbihReset').addEventListener('click', function () {
        state.count = 0;
        save();
        paint();
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tasbih-targets button'), function (button) {
        button.addEventListener('click', function () {
            state.target = Number(button.dataset.target);
            if (state.count > state.target) state.count = 0;
            save();
            paint();
        });
    });
})();
