package com.abdelrahmanmohrag.rafeeq;

/**
 * اختيار أول صفحة تتفتح لما التطبيق يبدأ من جديد:
 * لينك صريح (ودجت/لينك خارجي) لو موجود، وإلا آخر صفحة كان فيها المستخدم،
 * وإلا الرئيسية. المنطق هنا لوحده عشان يتختبر من غير أندرويد.
 */
final class StartPage {

    static final String HOME = "index.html";

    /** بيسأل: الصفحة دي موجودة في النسخة المدمجة؟ */
    interface Exists {
        boolean has(String rel);
    }

    private StartPage() {}

    static String pick(String savedRel, Exists exists) {
        String rel = clean(savedRel);
        if (rel == null) return HOME;
        if (exists == null || !exists.has(rel)) return HOME;
        return rel;
    }

    /**
     * نفس الاختيار، بس بشرط إن التطبيق لسه في نفس المهمة (task) اللي اتقفل عليها.
     * لو المستخدم شال التطبيق من قائمة التطبيقات الأخيرة، المهمة بتتمسح وبتبقى
     * المهمة الجديدة رقم مختلف، فبنبدأ من الرئيسية زي أي تطبيق تاني.
     * ولو النظام قتل العملية والمهمة لسه موجودة، الرقم بيفضل زي ما هو فبنرجّعه لمكانه.
     */
    static String pick(String savedRel, int savedTask, int currentTask, Exists exists) {
        if (savedTask <= 0 || currentTask <= 0 || savedTask != currentTask) return HOME;
        return pick(savedRel, exists);
    }

    /**
     * ينضّف اسم الصفحة: بيشيل ?query و#hash، ويرفض أي مسار فيه .. أو بيبدأ بـ /.
     * بيرجع null لو مفيش اسم صالح.
     */
    static String clean(String rel) {
        if (rel == null) return null;
        String p = rel.trim();
        if (p.length() == 0) return null;
        int cut = p.indexOf('#');
        if (cut >= 0) p = p.substring(0, cut);
        cut = p.indexOf('?');
        String path = cut >= 0 ? p.substring(0, cut) : p;
        if (path.length() == 0) return null;
        if (path.startsWith("/") || path.contains("..")) return null;
        return p;
    }
}
