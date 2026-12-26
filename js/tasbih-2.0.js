/* v2.1: عدّاد التسبيح في صفحته المستقلة */
(function () {
    var KEY = 'rafeeq.tasbih';
    var DHIKR = [
        'سُبْحَانَ اللَّهِ',
        'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
        'اللَّهُ أَكْبَرُ',
        'لَا إِلَهَ إِلَّا اللَّهُ',
        'أَسْتَغْفِرُ اللَّهَ'
    ];
    var state = { count: 0, target: 33, rounds: 0, total: 0, dhikr: 0 };

    function load() {
        var saved = null;
        try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
        if (!saved) return;
        if (Number.isInteger(saved.count) && saved.count >= 0) state.count = saved.count;
        if ([33, 99, 1000].indexOf(saved.target) !== -1) state.target = saved.target;
        if (Number.isInteger(saved.rounds) && saved.rounds >= 0) state.rounds = saved.rounds;
        if (Number.isInteger(saved.total) && saved.total >= 0) state.total = saved.total;
        if (Number.isInteger(saved.dhikr) && DHIKR[saved.dhikr]) state.dhikr = saved.dhikr;
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }

    function arabicNum(n) {
        return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; });
    }

    var tapEl = document.getElementById('tasbihTap');
    if (!tapEl) return;

    function paint() {
        var percent = state.target ? Math.min(100, Math.round(100 * state.count / state.target)) : 0;
        tapEl.style.setProperty('--p', String(percent));
        document.getElementById('tasbihCount').innerHTML = window.rafeeqNum ? rafeeqNum(state.count) : arabicNum(state.count);
        document.getElementById('tasbihSub').textContent = 'من ' + arabicNum(state.target);
        document.getElementById('tasbihDhikr').textContent = DHIKR[state.dhikr];
        document.getElementById('tasbihRounds').innerHTML = window.rafeeqNum ? rafeeqNum(state.rounds) : arabicNum(state.rounds);
        document.getElementById('tasbihTotal').innerHTML = window.rafeeqNum ? rafeeqNum(state.total) : arabicNum(state.total);
        var targets = document.querySelectorAll('.tasbih-targets button');
        for (var i = 0; i < targets.length; i++) {
            targets[i].classList.toggle('active', Number(targets[i].dataset.target) === state.target);
        }
        var chips = document.querySelectorAll('.dhikr-chip');
        for (var j = 0; j < chips.length; j++) {
            chips[j].classList.toggle('active', Number(chips[j].dataset.dhikr) === state.dhikr);
        }
    }

    var toastEl = document.getElementById('tasbihToast');
    var toastTimer = null;
    function toast(text) {
        if (!toastEl) return;
        toastEl.textContent = text;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
    }

    function buzz(pattern) {
        if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) {} }
    }

    function tap() {
        state.count += 1;
        state.total += 1;
        if (state.count >= state.target) {
            state.rounds += 1;
            state.count = 0;
            buzz([40, 55, 40]);
            toast('تمت الجولة ✓  ' + arabicNum(state.rounds) + ' جولات');
        } else {
            buzz(12);
        }
        tapEl.classList.remove('bump');
        void tapEl.offsetWidth;
        tapEl.classList.add('bump');
        save();
        paint();
    }

    load();
    paint();
    tapEl.addEventListener('click', tap);

    document.getElementById('tasbihReset').addEventListener('click', function () {
        state.count = 0;
        state.rounds = 0;
        state.total = 0;
        save();
        paint();
        toast('تم التصفير');
        buzz(20);
    });

    Array.prototype.forEach.call(document.querySelectorAll('.tasbih-targets button'), function (button) {
        button.addEventListener('click', function () {
            state.target = Number(button.dataset.target);
            if (state.count > state.target) state.count = 0;
            save();
            paint();
        });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.dhikr-chip'), function (chip) {
        chip.addEventListener('click', function () {
            state.dhikr = Number(chip.dataset.dhikr);
            save();
            paint();
        });
    });
})();
