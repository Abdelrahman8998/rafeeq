/* v2.2: عدّاد التسبيح + أذكار المستخدم */
(function () {
    var KEY = 'rafeeq.tasbih';
    var CKEY = 'rafeeq.tasbih.custom';
    var BUILTIN = [
        'سُبْحَانَ اللَّهِ',
        'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
        'اللَّهُ أَكْبَرُ',
        'لَا إِلَهَ إِلَّا اللَّهُ',
        'أَسْتَغْفِرُ اللَّهَ'
    ];
    var TARGETS = [33, 99, 1000];
    var state = { count: 0, target: 33, rounds: 0, total: 0, dhikr: 'b0' };
    var custom = [];

    function loadCustom() {
        var saved = null;
        try { saved = JSON.parse(localStorage.getItem(CKEY)); } catch (e) {}
        custom = Array.isArray(saved) ? saved.filter(function (d) {
            return d && typeof d.text === 'string' && d.text.trim();
        }).map(function (d) {
            return { id: String(d.id || ('c' + Date.now())), text: d.text.trim(), target: TARGETS.indexOf(Number(d.target)) !== -1 ? Number(d.target) : 0 };
        }) : [];
    }
    function saveCustom() {
        try { localStorage.setItem(CKEY, JSON.stringify(custom)); } catch (e) {}
    }

    function findDhikr(id) {
        if (typeof id === 'string' && id.charAt(0) === 'c') {
            for (var i = 0; i < custom.length; i++) if (custom[i].id === id) return custom[i];
        }
        var n = typeof id === 'string' ? Number(id.replace('b', '')) : id;
        if (Number.isInteger(n) && BUILTIN[n]) return { id: 'b' + n, text: BUILTIN[n], target: 0 };
        return { id: 'b0', text: BUILTIN[0], target: 0 };
    }

    function load() {
        var saved = null;
        try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
        if (!saved) return;
        if (Number.isInteger(saved.count) && saved.count >= 0) state.count = saved.count;
        if (TARGETS.indexOf(saved.target) !== -1) state.target = saved.target;
        if (Number.isInteger(saved.rounds) && saved.rounds >= 0) state.rounds = saved.rounds;
        if (Number.isInteger(saved.total) && saved.total >= 0) state.total = saved.total;
        if (typeof saved.dhikr === 'string' || Number.isInteger(saved.dhikr)) state.dhikr = String(saved.dhikr);
        else if (Number.isInteger(saved.dhikr)) state.dhikr = 'b' + saved.dhikr;
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }

    function arabicNum(n) {
        return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; });
    }
    function num(n) { return window.rafeeqNum ? rafeeqNum(n) : arabicNum(n); }

    var tapEl = document.getElementById('tasbihTap');
    if (!tapEl) return;
    var picker = document.getElementById('dhikrPicker');

    function renderChips() {
        if (!picker) return;
        var html = '<button type="button" class="dhikr-chip dhikr-add" id="dhikrAdd"><i class="fas fa-plus" aria-hidden="true"></i> أضف ذكر</button>';
        for (var i = 0; i < BUILTIN.length; i++) {
            html += '<button type="button" class="dhikr-chip" data-dhikr="b' + i + '">' + BUILTIN[i] + '</button>';
        }
        for (var j = 0; j < custom.length; j++) {
            html += '<button type="button" class="dhikr-chip dhikr-mine" data-dhikr="' + custom[j].id + '">' + escapeHtml(custom[j].text) + '</button>';
        }
        picker.innerHTML = html;
        var addBtn = document.getElementById('dhikrAdd');
        if (addBtn) addBtn.addEventListener('click', function () { openSheet(null); });
        Array.prototype.forEach.call(picker.querySelectorAll('.dhikr-chip'), function (chip) {
            chip.addEventListener('click', function () {
                if (!chip.dataset.dhikr) return;
                selectDhikr(chip.dataset.dhikr);
            });
        });
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function selectDhikr(id) {
        var d = findDhikr(id);
        state.dhikr = d.id;
        if (d.target) {
            state.target = d.target;
            if (state.count > state.target) state.count = 0;
        }
        save();
        paint();
        var active = picker && picker.querySelector('.dhikr-chip.active');
        if (active && active.scrollIntoView) {
            try { active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
        }
    }

    function paint() {
        var d = findDhikr(state.dhikr);
        var percent = state.target ? Math.min(100, Math.round(100 * state.count / state.target)) : 0;
        tapEl.style.setProperty('--p', String(percent));
        document.getElementById('tasbihCount').innerHTML = num(state.count);
        document.getElementById('tasbihSub').textContent = 'من ' + arabicNum(state.target);
        document.getElementById('tasbihDhikr').textContent = d.text;
        document.getElementById('tasbihRounds').innerHTML = num(state.rounds);
        document.getElementById('tasbihTotal').innerHTML = num(state.total);
        var targets = document.querySelectorAll('.tasbih-targets button');
        for (var i = 0; i < targets.length; i++) {
            targets[i].classList.toggle('active', Number(targets[i].dataset.target) === state.target);
        }
        var chips = picker ? picker.querySelectorAll('.dhikr-chip') : [];
        for (var j = 0; j < chips.length; j++) {
            chips[j].classList.toggle('active', chips[j].dataset.dhikr === state.dhikr);
        }
        var editBtn = document.getElementById('dhikrEdit');
        if (editBtn) {
            var mine = typeof state.dhikr === 'string' && state.dhikr.charAt(0) === 'c';
            editBtn.hidden = !mine;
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

    /* ---- شيت الذكر الخاص ---- */
    var sheet = document.getElementById('dhikrSheet');
    var input = document.getElementById('dhikrText');
    var targetSel = document.getElementById('dhikrTarget');
    var deleteBtn = document.getElementById('dhikrDelete');
    var editing = null;

    function openSheet(id) {
        if (!sheet) return;
        editing = id;
        var d = id ? findDhikr(id) : null;
        if (input) input.value = d ? d.text : '';
        if (targetSel) targetSel.value = d && d.target ? String(d.target) : '0';
        if (deleteBtn) deleteBtn.hidden = !id;
        var title = document.getElementById('dhikrSheetTitle');
        if (title) title.textContent = id ? 'عدّل الذكر' : 'أضف ذكر';
        sheet.hidden = false;
        if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
    }
    function closeSheet() {
        if (sheet) sheet.hidden = true;
        editing = null;
    }

    if (sheet) {
        sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
    }
    var cancelBtn = document.getElementById('dhikrCancel');
    if (cancelBtn) cancelBtn.addEventListener('click', closeSheet);

    var saveBtn = document.getElementById('dhikrSave');
    if (saveBtn) saveBtn.addEventListener('click', function () {
        var text = input ? input.value.trim() : '';
        if (!text) { if (input) input.focus(); toast('اكتب الذكر الأول'); return; }
        var target = targetSel ? Number(targetSel.value) || 0 : 0;
        if (editing) {
            for (var i = 0; i < custom.length; i++) {
                if (custom[i].id === editing) { custom[i].text = text; custom[i].target = target; }
            }
            if (state.dhikr === editing && target) state.target = target;
        } else {
            var id = 'c' + Date.now();
            custom.push({ id: id, text: text, target: target });
            state.dhikr = id;
            if (target) { state.target = target; state.count = 0; }
        }
        saveCustom();
        save();
        closeSheet();
        renderChips();
        paint();
        toast(editing ? 'تم التعديل' : 'تمت الإضافة');
    });

    if (deleteBtn) deleteBtn.addEventListener('click', function () {
        if (!editing) return;
        custom = custom.filter(function (d) { return d.id !== editing; });
        if (state.dhikr === editing) state.dhikr = 'b0';
        saveCustom();
        save();
        closeSheet();
        renderChips();
        paint();
        toast('تم الحذف');
    });

    var editBtn2 = document.getElementById('dhikrEdit');
    if (editBtn2) editBtn2.addEventListener('click', function () {
        if (typeof state.dhikr === 'string' && state.dhikr.charAt(0) === 'c') openSheet(state.dhikr);
    });

    loadCustom();
    load();
    if (!findDhikr(state.dhikr)) state.dhikr = 'b0';
    renderChips();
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
})();
