#!/usr/bin/env python3
"""يفشل البناء لو أي تخطيط ويدجت فيه View مش مسموح بيه في RemoteViews.
الـRemoteViews بيسمح بس بالكلاسات المعلّمة @RemoteView، وأي كلاس تاني
(زي <View> العادي) بيرمي InflateException على اللانشر ويطلع مربع خطأ مكان الأداة.
"""
import glob, re, sys

ALLOWED = {
    'AdapterViewFlipper', 'AnalogClock', 'Button', 'Chronometer', 'FrameLayout',
    'GridLayout', 'GridView', 'ImageButton', 'ImageView', 'LinearLayout', 'ListView',
    'ProgressBar', 'RelativeLayout', 'StackView', 'TextClock', 'TextView',
    'ViewFlipper', 'ViewStub', 'Space',
}
bad = {}
for path in sorted(glob.glob('res/layout/widget_*.xml')):
    src = open(path, encoding='utf-8').read()
    src = re.sub(r'<!--.*?-->', '', src, flags=re.S)
    for tag in re.findall(r'<([A-Za-z][A-Za-z0-9_.]*)', src):
        if tag not in ALLOWED:
            bad.setdefault(path, set()).add(tag)
if bad:
    for path, tags in bad.items():
        print('WIDGET LAYOUT ERROR: %s uses %s — not allowed in RemoteViews'
              % (path, ', '.join(sorted(tags))), file=sys.stderr)
    sys.exit(1)
print('widget layouts ok')
