#!/usr/bin/env python3
"""End-to-end test of AutoJoma on an emulator, against the PRACTICE pages only.
Never opens any real company site; practice pages only."""
import json
import os, re, subprocess, sys, time, traceback

APK, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
PKG = 'com.sohel.autojoma'
RESULTS = []
N = [0]
LOG = open(os.path.join(OUT, 'steps.log'), 'w')


def say(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + '\n'); LOG.flush()


def adb(*a, t=120, check=False):
    r = subprocess.run(['adb', *a], capture_output=True, text=True, timeout=t)
    if check and r.returncode:
        raise RuntimeError(f'adb {a} failed: {r.stderr}')
    return r.stdout


def sh(cmd, t=120):
    return adb('shell', cmd, t=t)


def shot(name):
    N[0] += 1
    p = os.path.join(OUT, f'{N[0]:02d}-{name}.png')
    with open(p, 'wb') as f:
        f.write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)
    say('  [shot]', p)


def result(name, ok, detail=''):
    RESULTS.append((name, ok, detail))
    say(('PASS ' if ok else 'FAIL ') + name + ('  — ' + detail if detail else ''))


def logcat():
    return adb('logcat', '-d', '-v', 'raw', '-s', 'AJUI:I', 'AJPAGE:I', 'AJ:I', 'AJSTORE:I', 'AndroidRuntime:E', t=60)


def dbg(cmd, **kw):
    args = ['shell', 'am', 'broadcast', '-a', 'com.sohel.autojoma.DBG', '-p', PKG, '--es', 'cmd', cmd]
    for k, v in kw.items():
        if isinstance(v, int):
            args += ['--ei', k, str(v)]
        else:
            if (' ' in v or '›' in v) and not v.startswith("'"):
                v = "'" + v + "'"
            args += ['--es', k, v]
    adb(*args)


def ui_block():
    """Latest overlay buttons the app logged: list of (kind, text, x, y)."""
    lines = logcat().splitlines()
    start = max([i for i, l in enumerate(lines) if l.startswith('==UI== ')] or [-1])
    out = []
    if start < 0:
        return out
    for l in lines[start + 1:]:
        if l.startswith('==UI== '):
            out = []
            continue
        p = l.split('\t')
        if len(p) == 4 and p[0] in ('B', 'T'):
            out.append((p[0], p[1], int(p[2]), int(p[3])))
    return out


def ui_text():
    return ' | '.join(t for k, t, x, y in ui_block())


def wait_ui(sub, timeout=60):
    end = time.time() + timeout
    while time.time() < end:
        if any(sub in t for k, t, x, y in ui_block()):
            return True
        time.sleep(1.5)
    say('  waited for', repr(sub), 'but card shows:', ui_text()[:400])
    return False


def tap(x, y):
    sh(f'input tap {x} {y}')


def tap_ui(sub, exact=False):
    for k, t, x, y in reversed(ui_block()):
        if k == 'B' and ((t == sub) if exact else (sub in t)):
            say('  tap card:', t)
            tap(x, y)
            return True
    say('  no card button', repr(sub), 'in:', ui_text()[:400])
    return False


def page():
    dbg('dump')
    time.sleep(2)
    lines = logcat().splitlines()
    starts = [i for i, l in enumerate(lines) if l.startswith('---- mode=')]
    lines = lines[starts[-1] + 1:] if starts else []
    items = []
    for l in lines:
        if l.startswith('---- end'):
            break
        if not l.startswith(('C\t', '-\t', 'E\t')):
            continue
        p = l.split('\t')
        if p[0] == 'E':
            items.append(('E', p[1], int(p[2]), int(p[3]), p[4]))
        elif len(p) >= 5:
            items.append((p[0], p[1], int(p[2]), int(p[3]), p[4]))
    return items


def page_text():
    return ' | '.join(i[1] for i in page() if i[0] != 'E')


def card_top():
    b = ui_block()
    return min([y for k, t, x, y in b] or [99999]) - 120


def clear_logs():
    adb('logcat', '-c')


def step(name, fn):
    say('\n=== ' + name)
    try:
        fn()
    except Exception as e:
        result(name, False, 'error: ' + repr(e))
        traceback.print_exc(file=LOG)
        shot('error')


# ----------------------------------------------------------------- setup

POPUP_WORDS = ['No thanks', 'No, thanks', 'Close app', 'Got it', 'Not now', "Don't allow", 'Don’t allow', 'Skip', 'Use without an account']


def clear_popups(rounds=4):
    """Close Chrome promos and system 'not responding' boxes (emulator noise). Uses uiautomator, so only between tests."""
    for _ in range(rounds):
        sh('uiautomator dump /sdcard/p.xml', t=120)
        xml = adb('exec-out', 'cat', '/sdcard/p.xml')
        hit = None
        for w in POPUP_WORDS:
            m = re.search(r'text="' + re.escape(w) + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
            if m:
                hit = (w, m)
                break
        if not hit:
            return
        a, b, c, d = map(int, hit[1].groups())
        say('  closing pop-up:', hit[0])
        tap((a + c) // 2, (b + d) // 2)
        time.sleep(2)

def setup():
    adb('wait-for-device')
    adb('root')
    time.sleep(3)
    adb('wait-for-device')
    sh('pm disable-user --user 0 com.google.android.googlesdksetup')
    sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put global animator_duration_scale 0')
    say(adb('install', '-r', '-g', APK, t=300))
    sh(f'pm grant {PKG} android.permission.POST_NOTIFICATIONS')
    say('reverse:', adb('reverse', 'tcp:8000', 'tcp:8000'))
    sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS')  # stops Chrome's notifications offer covering the page
    chrome = sh('dumpsys package com.android.chrome | grep versionName').strip()
    say('Chrome:', chrome, ' Android:', sh('getprop ro.build.version.release').strip())
    RESULTS.append(('info: ' + chrome, True, ''))
    # skip Chrome's first-run screens
    sh('echo "chrome --disable-fre --no-default-browser-check --no-first-run --disable-features=SigninPromo" > /data/local/tmp/chrome-command-line')
    sh('am set-debug-app --persistent com.android.chrome')
    sh('am start -a android.intent.action.VIEW -d http://localhost:8000/practice/entry.html -n com.android.chrome/com.google.android.apps.chrome.Main')
    time.sleep(12)
    shot('chrome-first')
    clear_popups()
    time.sleep(15)
    clear_popups()
    shot('chrome-clean')
    sh(f'settings put secure enabled_accessibility_services {PKG}/{PKG}.AjService')
    sh('settings put secure accessibility_enabled 1')
    time.sleep(4)
    clear_logs()
    sh(f'am start -n {PKG}/.MainActivity')
    time.sleep(5)
    shot('main-start')
    ok = 'service connected' in adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I') or 'debug receiver ready' in adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I')
    if not ok:
        # service may have connected before logcat was cleared; check with a dump
        dbg('store')
        time.sleep(2)
        ok = 'AJSTORE' in adb('logcat', '-d', '-s', 'AJSTORE:I')
    result('accessibility service running', ok)
    dbg('seturl', id='practice-entry', url='http://localhost:8000/practice/entry.html')
    dbg('seturl', id='practice-fl', url='http://localhost:8000/practice/fl-check.html')
    time.sleep(1)
    # make sure the emulator's Chrome can really load the practice page
    for k in range(6):
        sh('am start -a android.intent.action.VIEW -d http://localhost:8000/practice/entry.html -n com.android.chrome/com.google.android.apps.chrome.Main')
        time.sleep(8)
        txt = page_text()
        if '연습' in txt:
            say('  practice page loads in Chrome')
            break
        say('  page not loaded yet (try %d): %s' % (k + 1, txt[:120]))
        sh('svc wifi disable; svc data disable')
        time.sleep(3)
        sh('svc wifi enable; svc data enable')
        time.sleep(10)
    result('emulator Chrome loads the practice page', '연습' in txt)
    sh('input keyevent KEYCODE_HOME')


# ----------------------------------------------------------------- teaching link 1

def answer_all(normal=True, odd_first=False):
    """Answer every question card. odd_first: pick the non-normal answer on the first question."""
    n = 0
    for _ in range(12):
        time.sleep(2.5)
        txt = ui_text()
        if 'হালকা সবুজটা' not in txt and '(হ্যাঁ)' not in txt and '(না)' not in txt and '(ভালো)' not in txt:
            return n
        blk = ui_block()
        answers = [(t, x, y) for k, t, x, y in blk if k == 'B' and '(' in t and ')' in t and 'ধাপ' not in t]
        if not answers:
            return n
        if odd_first and n == 0:
            pick = answers[0]  # first option on the card (예 on health questions = not normal)
        else:
            pick = answers[0]
            for a in answers:
                if a[0].startswith('아니오') and ('있습니까' in txt and '증상' in txt or '상처' in txt):
                    pick = a
            # the wizard marks the normal answer; we trust its order: choose by Korean rule
            ko = txt
            if '양호' in ''.join(a[0] for a in answers):
                pick = [a for a in answers if a[0].startswith('양호')][0]
            elif ('증상' in ko or '상처' in ko) and '입니까' not in ko:
                pick = [a for a in answers if a[0].startswith('아니오')][0]
            else:
                pick = [a for a in answers if a[0].startswith('예')][0]
        say('  answer:', pick[0])
        tap(pick[1], pick[2])
        n += 1
        time.sleep(2)
    return n


def teach_entry():
    clear_popups()
    time.sleep(5)
    clear_logs()
    dbg('run', id='practice-entry', mode='teach')
    ok = wait_ui('পরের পাতায় যেতে', 60)
    shot('teach1-nav')
    result('wizard opens and asks which button goes to the next page', ok)
    if not ok:
        return
    ok = tap_ui('직원 출입 체크리스트 작성')
    time.sleep(4)
    # first time: the name page -> the wizard asks the person to do it themselves
    if wait_ui('নিজে করুন', 25):
        shot('teach1-manual-name')
        result('wizard hands the name search to the person', True)
        items = page()
        edit = [i for i in items if i[0] == 'E' and 'EditText' in i[1]]
        if edit:
            tap(edit[0][2], edit[0][3])
            time.sleep(1)
            sh('input text SOHEL')
            time.sleep(2)
            hit = [i for i in page() if i[1] == 'SOHEL MD']
            if hit:
                tap(hit[0][2], hit[0][3])
                time.sleep(3)
        shot('teach1-name-picked')
        tap_ui('পরের ধাপ')
        time.sleep(3)
    ok = wait_ui('হালকা সবুজটা', 40)
    shot('teach1-q1')
    result('wizard shows the first question with Bengali meaning', ok and 'জ্বর' in ui_text(), ui_text()[:200])
    n = answer_all()
    result('wizard asked 6 questions one by one', n == 6, f'answered {n}')
    # signature (first time on the practice page)
    if wait_ui('নিজে করুন', 15):
        shot('teach1-manual-sign')
        result('wizard hands the signature to the person', True)
        sign()
        tap_ui('পরের ধাপ')
        time.sleep(3)
    ok = wait_ui('কোনটা জমা বাটন', 30)
    shot('teach1-submit-card')
    result('wizard asks for the submit button last', ok)
    tap_ui('작성 완료')
    ok = wait_ui('সব ঠিক আছে কি', 20)
    time.sleep(1)
    shot('teach1-review')
    txt = ui_text()
    result('review page lists the steps in Bengali', ok and 'জমা বাটন' in txt and txt.count('✅') >= 6, txt[:300])
    ptxt = page_text()
    result('teaching did NOT submit the practice form', '정상 — 작업장에 출입하세요' not in ptxt)
    tap_ui('💾 সেভ করুন')
    time.sleep(3)
    shot('teach1-saved')
    clear_logs()
    dbg('store')
    time.sleep(2)
    store = adb('logcat', '-d', '-v', 'raw', '-s', 'AJSTORE:I')
    m = re.search(r'"id":"practice-entry".*?"steps":\[(.*?)\]', store)
    nsteps = store.count('"q":"') if 'practice-entry' in store else 0
    result('link 1 saved with nav + 6 answers + submit', '"submit":true' in store and nsteps >= 6, f'{nsteps} answers')


def card_bounds():
    b = ui_block()
    ys = [y for k, t, x, y in b]
    return (min(ys) - 130, max(ys) + 130) if ys else (99999, -1)


def card_to_top():
    lo, hi = card_bounds()
    if lo > 1000:  # card is at the bottom
        if not tap_ui('ওপরে'):
            tap_ui('⬆', exact=True)
        time.sleep(2)


def scroll_to(pred, lo=700, hi=2150):
    for _ in range(6):
        items = page()
        hit = [i for i in items if pred(i)]
        if hit and lo <= hit[0][3] <= hi:
            return hit[0], items
        if not hit or hit[0][3] > hi:
            sh('input swipe 540 1700 540 1100 400')
        else:
            sh('input swipe 540 1100 540 1700 400')
        time.sleep(1.5)
    return None, page()


def sign():
    card_to_top()
    lo, hi = card_bounds()
    clr, items = scroll_to(lambda i: i[1] == '지우기', max(hi + 450, 900), 2250)
    if not clr:
        say('  no 지우기 button found for the signature pad')
        return
    y = clr[3] - 230
    say('  signing at y', y, 'card bottom', hi)
    sh(f'input swipe 300 {y} 800 {y + 60} 400')
    sh(f'input swipe 350 {y + 50} 700 {y - 40} 400')
    time.sleep(1)


# ----------------------------------------------------------------- running

def fill_then_submit_sick_day():
    """'✏ দেখে বদলান': fill, change one answer by hand, sign once, then '✅ জমা দিন'."""
    clear_logs()
    dbg('run', id='practice-entry', mode='fill')
    ok = wait_ui('সব ভরা হয়েছে', 90)
    shot('fill-done')
    result('fill mode fills the answers and stops before submitting', ok, ui_text()[:200])
    if not ok:
        return
    ptxt = page_text()
    result('fill mode did not submit', '정상 — 작업장에 출입하세요' not in ptxt)
    # sick day: change question 1 to 예 by hand
    card_to_top()
    lo, hi = card_bounds()
    q1, items = scroll_to(lambda i: i[1].startswith('1.'), hi + 50, 1900)
    if q1:
        yes = [i for i in items if i[1] == '예' and i[3] > q1[3]]
        if yes:
            say('  sick day: tapping 예 on question 1')
            tap(yes[0][2], yes[0][3])
            time.sleep(1)
    # signature still needed the first time
    if '저장된 서명' not in page_text():
        sign()
    # the status card is still on screen; its buttons were logged when it appeared
    for _ in range(3):
        if tap_ui('জমা দিন'):
            break
        time.sleep(2)
    ok = wait_ui('জমা হয়েছে', 60)
    time.sleep(2)
    shot('fill-submitted')
    ptxt = page_text()
    result('sick-day path: changed answer submitted after own tap', ok and '이상 항목이 있습니다' in ptxt, ptxt[:200])


def teach_fl_from_chain():
    ok = tap_ui('এবার')
    ok2 = wait_ui('পরের পাতায় যেতে', 60)
    shot('teach2-nav')
    result('after link 1, "এবার: অনুশীলন ২" starts teaching link 2', ok and ok2, ui_text()[:200])
    if not ok2:
        return
    tap_ui('지게차 1호기')
    ok = wait_ui('হালকা সবুজটা', 40)
    shot('teach2-q1')
    result('link 2 question card shows Bengali meaning', ok and 'ব্রেক' in ui_text(), ui_text()[:200])
    n = answer_all()
    result('link 2: 6 questions asked', n == 6, f'answered {n}')
    ok = wait_ui('কোনটা জমা বাটন', 30)
    shot('teach2-submit-card')
    tap_ui('점검 완료')
    ok = wait_ui('সব ঠিক আছে কি', 20) and ok
    shot('teach2-review')
    result('link 2 review page', ok, ui_text()[:300])
    tap_ui('💾 সেভ করুন')
    time.sleep(3)


def submit_now(times=2):
    for k in range(times):
        clear_logs()
        dbg('run', id='practice-entry', mode='submit')
        ok = wait_ui('জমা হয়েছে', 120)
        time.sleep(2)
        shot(f'submit-now-{k + 1}')
        ptxt = page_text()
        result(f'"এখন জমা" #{k + 1}: page accepted, answers normal', ok and '정상 — 작업장에 출입하세요' in ptxt, ui_text()[:150])
        if k == times - 1:
            # chain: link 2 now runs taught steps and waits for the person's tap
            if tap_ui('এবার'):
                ok = wait_ui('সব ভরা হয়েছে', 90)
                shot('chain-fl-filled')
                tap_ui('জমা দিন')
                ok2 = wait_ui('জমা হয়েছে', 90)
                time.sleep(2)
                shot('chain-fl-submitted')
                ptxt = page_text()
                result('link 2 via chain: filled, then submitted on tap', ok and ok2 and '오늘 점검 완료' in ptxt, ptxt[:200])
            else:
                result('link 2 via chain', False, 'no এবার button')
        else:
            tap_ui('বন্ধ')
            time.sleep(2)


def next_day():
    """The practice pages remember what was already checked today; move the phone clock one day on."""
    sh('settings put global auto_time 0')
    sh('date @$(( $(date +%s) + 86400 ))')
    sh('am broadcast -a android.intent.action.TIME_SET')
    say('  phone date now', sh('date').strip())


def go_diag(tag):
    say(f'  [{tag}] resumed:', sh('dumpsys activity activities | grep -iE "topResumedActivity|mResumedActivity" | head -3').strip())
    say(f'  [{tag}] keyguard:', sh('dumpsys window | grep -iE "isKeyguardShowing|mDreamingLockscreen" | head -2').strip())
    say(f'  [{tag}] log:', ' || '.join(l for l in adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I', 'ActivityTaskManager:W', t=60).splitlines()
                                       if 'go:' in l or 'Background' in l or 'background' in l or 'Abort' in l)[-600:])


def notification_cycle():
    next_day()
    now = sh('date +%H:%M').strip()
    h, m = map(int, now.split(':'))
    m += 2
    if m >= 60:
        h, m = (h + 1) % 24, m - 60
    say('  device time', now, '-> alarm at', f'{h:02d}:{m:02d}')
    dbg('set', id='practice-entry', hour=h, minute=m)
    sh('input keyevent KEYCODE_HOME')
    got = False
    for _ in range(60):
        time.sleep(5)
        if 'com.sohel.autojoma' in sh('dumpsys notification --noredact | grep -i "pkg=com.sohel.autojoma"'):
            got = True
            break
    result('notification arrives at the set time', got, 'set for %02d:%02d' % (h, m))
    if not got:
        return
    x = y = None
    for attempt in range(4):
        if attempt % 2 == 0:
            sh('cmd statusbar expand-notifications')
        else:
            sh('input swipe 540 10 540 1600 300')
        time.sleep(3)
        if attempt == 0:
            shot('notification')
        sh('uiautomator dump /sdcard/n.xml', t=120)
        xml = adb('exec-out', 'cat', '/sdcard/n.xml')
        mm = re.search(r'text="[^"]*জমা দিন[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
        if mm:
            a, b, c, d = map(int, mm.groups())
            x, y = (a + c) // 2, (b + d) // 2
            break
        mm = re.search(r'text="[^"]*আজকের জমা[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
        if mm:  # collapsed: pull it open to show its buttons
            a, b, c, d = map(int, mm.groups())
            sh(f'input swipe {(a + c) // 2} {b} {(a + c) // 2} {b + 500} 300')
            time.sleep(2)
            sh('uiautomator dump /sdcard/n.xml', t=120)
            xml = adb('exec-out', 'cat', '/sdcard/n.xml')
            mm = re.search(r'text="[^"]*জমা দিন[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml)
            if mm:
                a, b, c, d = map(int, mm.groups())
                x, y = (a + c) // 2, (b + d) // 2
                break
        say('  notification shade texts:', re.findall(r'text="([^"]+)"', xml)[:25])
    shot('notification-open')
    via = 'tap on the notification'
    if x is None:
        say('  notification shade did not open on this emulator; pressing the notification button through Android instead')
        via = 'notification button (sent through Android)'
    time.sleep(4)  # accessibility services come back after the dump
    clear_logs()
    if x is not None:
        tap(x, y)
    else:
        sh('input keyevent KEYCODE_BACK')
        dbg('notifaction', title='জমা দিন')
    res = wait_result(300)
    time.sleep(2)
    shot('notification-submitted')
    ptxt = page_text()
    result('one tap on notification "✅ জমা দিন" submits BOTH links (' + via + ')',
           'দুটোই জমা হয়েছে' in res and '오늘 점검 완료' in ptxt, res[:150] + ' / ' + ptxt[:120])
    tap_ui('বন্ধ')


def result_notification():
    out = sh('dumpsys notification --noredact')
    m = re.findall(r'android\.title=String \(((?:✅|⚠)[^)]*জমা[^)]*)\)', out)
    t = re.findall(r'android\.text=String \(([^)]*)\)', out)
    return (m[-1] + ' | ' + ' '.join(t[:3])) if m else ''


def wait_result(timeout):
    end = time.time() + timeout
    while time.time() < end:
        r = result_notification()
        if r:
            return r
        time.sleep(4)
    return ''


def locked_cycle():
    """Phone locked with a PIN: one tap on the lock-screen notification, PIN once, both links get submitted."""
    next_day()
    dbg('cancelall')
    sh('locksettings set-pin 1234')
    sh('svc power stayon true')
    time.sleep(2)
    sh('input keyevent KEYCODE_HOME')
    dbg('notify', id='practice-entry')
    time.sleep(3)
    sh('input keyevent KEYCODE_SLEEP')
    time.sleep(3)
    sh('input keyevent KEYCODE_WAKEUP')
    time.sleep(3)
    kg = sh('dumpsys window | grep -iE "isKeyguardShowing" | head -2')
    locked = 'true' in kg.lower()
    shot('locked-notification')
    say('  power:', sh('dumpsys power | grep -E "mWakefulness=" | head -1').strip())
    clear_logs()
    dbg('notifaction', title='জমা দিন')
    time.sleep(5)
    go_diag('after tap')
    shot('locked-asks-pin')
    sh('input text 1234')
    sh('input keyevent KEYCODE_ENTER')
    time.sleep(5)
    via = 'app asked for the PIN itself'
    if 'go: unlocked' not in adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I', t=60):
        # on a real phone the lock screen asks for the PIN before it runs the button; do the same here
        go_diag('app could not unlock')
        via = 'lock screen asked for the PIN first'
        sh('wm dismiss-keyguard')
        time.sleep(3)
        sh('input text 1234')
        sh('input keyevent KEYCODE_ENTER')
        time.sleep(3)
        dbg('notify', id='practice-entry')
        time.sleep(2)
        dbg('notifaction', title='জমা দিন')
    time.sleep(5)
    go_diag('after PIN')
    res = wait_result(300)
    time.sleep(2)
    shot('locked-done')
    ptxt = page_text()
    result('locked phone: one tap + PIN, app submits both links and says so (' + via + ')',
           locked and 'দুটোই জমা হয়েছে' in res and '오늘 점검 완료' in ptxt, ('locked ' if locked else 'NOT locked ') + res[:150])
    sh('locksettings clear --old 1234')
    tap_ui('বন্ধ')


def ajlog(sub, timeout=60):
    end = time.time() + timeout
    while time.time() < end:
        for l in adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I', t=60).splitlines():
            if sub in l:
                return l
        time.sleep(2)
    return ''


def report_notification():
    out = sh('dumpsys notification --noredact')
    m = re.findall(r'android\.title=String \(([^)]*রিপোর্ট সেভ[^)]*)\)', out)
    return m[-1] if m else ''


def report_cycle():
    """His own personal report: saved by the app itself at the set time, phone locked, screen off, no tap."""
    dbg('cancelall')
    clear_logs()
    dbg('reporturl', url='http://localhost:8000/practice/my-report.html')
    dbg('reportread')
    l = ajlog('report questions:', 60)
    nq = l.count('","') + 1 if '"questions":[' in l else 0
    result('report: app reads the 8 questions from the page (inside the app, no Chrome)', nq == 8, l[:300])
    sh(f'am start -n {PKG}/.ReportActivity')
    time.sleep(4)
    shot('report-screen')
    sh('input swipe 540 1800 540 600 400')
    time.sleep(2)
    shot('report-screen-2')
    sh('input keyevent KEYCODE_HOME')
    # lock with a PIN and turn the screen off
    sh('locksettings set-pin 1234')
    sh('svc power stayon false')
    now = sh('date +%H:%M').strip()
    h, m = map(int, now.split(':'))
    m += 2
    if m >= 60:
        h, m = (h + 1) % 24, m - 60
    clear_logs()
    dbg('reportset', hour=h, minute=m)
    say('  report alarm at', f'{h:02d}:{m:02d}', 'now', now)
    time.sleep(2)
    sh('input keyevent KEYCODE_SLEEP')
    time.sleep(3)
    say('  screen:', sh('dumpsys power | grep -E "mWakefulness=" | head -1').strip(),
        sh('dumpsys window | grep -iE "isKeyguardShowing" | head -1').strip())
    title = ''
    for _ in range(60):
        time.sleep(5)
        title = report_notification()
        if title:
            break
    say('  while locked:', sh('dumpsys window | grep -iE "isKeyguardShowing" | head -1').strip(),
        sh('dumpsys power | grep -E "mWakefulness=" | head -1').strip())
    say('  result line:', ajlog('report result', 5))
    dbg('reportlog')
    log = ajlog('report log:', 60)
    today = sh('date +%Y-%m-%d').strip()
    saved = f'"date":"{today}"' in log and '"yes":7' in log
    result('report: saved by itself at the set time, phone locked + screen off, no tap', 'সেভ হয়েছে' in title and saved,
           title + ' / ' + log[:200])
    sh('input keyevent KEYCODE_WAKEUP')
    time.sleep(3)
    shot('report-lockscreen')
    # a question that no longer matches: nothing is saved, and he is told
    dbg('reportoff')
    time.sleep(1)
    next_day()
    dbg('cancelall')
    clear_logs()
    dbg('reportcorrupt')
    time.sleep(1)
    dbg('reportsave')
    r = ajlog('report result', 60)
    time.sleep(3)
    title = report_notification()
    dbg('reportlog')
    log = ajlog('report log:', 60)
    day2 = sh('date +%Y-%m-%d').strip()
    result('report: a changed question stops it, nothing saved, notification says so',
           '"ok":false' in r and 'সেভ হয়নি' in title and f'"date":"{day2}"' not in log, 'title=' + title + ' / ' + r[:150] + ' / ' + log[-120:])
    # unlock again for the rest
    sh('wm dismiss-keyguard')
    time.sleep(2)
    sh('input text 1234')
    sh('input keyevent KEYCODE_ENTER')
    time.sleep(2)
    sh('locksettings clear --old 1234')
    sh('svc power stayon true')


def ua_tap(sub, tries=4):
    """Tap a normal Android view (dialog button, switch) by its text, through uiautomator."""
    for _ in range(tries):
        sh('uiautomator dump /sdcard/u.xml', t=120)
        xml = adb('exec-out', 'cat', '/sdcard/u.xml')
        for mm in re.finditer(r'text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml):
            if sub in mm.group(1):
                a, b, c, d = map(int, mm.groups()[1:])
                say('  ua tap:', mm.group(1)[:60])
                tap((a + c) // 2, (b + d) // 2)
                return True
        time.sleep(2)
    say('  ua: not found', repr(sub), re.findall(r'text="([^"]+)"', xml)[:30])
    return False


def rec_tap(text, nth=0):
    clear_logs()
    dbg('recfind', text=text, nth=nth)
    l = ajlog('rec rect', 20)
    m = re.search(r'rec rect (\d+) (\d+)', l)
    if not m:
        say('  rec: not found', text, nth, l)
        return False
    time.sleep(0.5)
    tap(int(m.group(1)), int(m.group(2)))
    time.sleep(1.2)
    return True


def web_cycle():
    """A link taught inside the app (here his own report page): records taps, choices and text; the submit
    button is only pointed at; with the switch on it submits by itself on a locked phone; company links never."""
    next_day()
    day = sh('date +%Y-%m-%d').strip()
    dbg('restore', json="'" + json.dumps({"id": "myrep-web", "name": "Report link", "url": "http://localhost:8000/practice/my-report.html",
                                          "engine": "web", "steps": [], "enabled": True, "hour": 6, "minute": 45}) + "'")
    time.sleep(1)
    sh(f'am start -n {PKG}/.RecordActivity --es id myrep-web --es mode teach')
    time.sleep(7)
    shot('rec-start')
    ok = rec_tap('শুরু করুন ›')
    time.sleep(1.5)
    for i in range(8):
        ok = (rec_tap('না ✗', 2) if i == 2 else rec_tap('হ্যাঁ ✓', i)) and ok
    ok = rec_tap('css:#memo') and ok
    sh('input text KIIP%smock%stest')
    time.sleep(1)
    shot('rec-answered')
    ok = ua_tap('জমা বাটন দেখাব') and ok
    time.sleep(1.5)
    shot('rec-point-submit')
    ok = rec_tap('রিপোর্ট সেভ করুন') and ok
    time.sleep(2)
    shot('rec-review')
    sh('uiautomator dump /sdcard/u.xml', t=120)
    review = ' | '.join(re.findall(r'text="([^"]+)"', adb('exec-out', 'cat', '/sdcard/u.xml')))
    sh('input swipe 540 1700 540 500 400')  # the list is long: the last lines are further down
    time.sleep(1.5)
    sh('uiautomator dump /sdcard/u.xml', t=120)
    review += ' | ' + ' | '.join(re.findall(r'text="([^"]+)"', adb('exec-out', 'cat', '/sdcard/u.xml')))
    # the review list is one long text that the screen dump leaves out; the saved steps are checked below
    result('in-app teaching: the review list opens before saving', ok and 'সব ঠিক আছে কি' in review, review[:300])
    ua_tap('সেভ করুন')
    time.sleep(2)
    shot('rec-ask-auto')
    ua_tap('হ্যাঁ, নিজে জমা')
    time.sleep(2)
    dbg('reportlog')
    log = ajlog('report log:', 60)
    result('teaching did NOT submit the page', f'"date":"{day}"' not in log, log[:150])
    clear_logs()
    dbg('store', id='myrep-web')
    time.sleep(2)
    st = [l for l in adb('logcat', '-d', '-v', 'raw', '-s', 'AJSTORE:I', t=60).splitlines() if 'myrep-web' in l]
    t = json.loads(st[-1]) if st else {}
    nsteps = len(t.get('steps', []))
    result('saved: 11 steps (start, 8 answers, text, submit) and the lock switch on',
           nsteps == 11 and t.get('auto') is True and t['steps'][-1].get('submit') is True, f'{nsteps} steps auto={t.get("auto")}')
    # sick day: "দেখে বদলান" fills the answers and leaves the submit button to him
    sh(f'am start -n {PKG}/.RecordActivity --es id myrep-web --es mode fill')
    time.sleep(12)
    shot('web-fill')
    sh('uiautomator dump /sdcard/u.xml', t=120)
    ftxt = ' | '.join(re.findall(r'text="([^"]+)"', adb('exec-out', 'cat', '/sdcard/u.xml')))
    dbg('reportlog')
    log = ajlog('report log:', 60)
    result('"দেখে বদলান" fills the answers and does not submit', 'সব ভরা হয়েছে' in ftxt and f'"date":"{day}"' not in log, ftxt[:200])
    sh('input keyevent KEYCODE_BACK')
    time.sleep(1)
    sh(f'am start -n {PKG}/.MainActivity')
    time.sleep(4)
    shot('main-web-card')
    sh('input keyevent KEYCODE_HOME')
    # the time comes with the phone locked and the screen off
    sh('locksettings set-pin 1234')
    sh('svc power stayon false')
    now = sh('date +%H:%M').strip()
    h, m = map(int, now.split(':'))
    m += 2
    if m >= 60:
        h, m = (h + 1) % 24, m - 60
    dbg('cancelall')
    clear_logs()
    dbg('set', id='myrep-web', hour=h, minute=m)
    time.sleep(2)
    sh('input keyevent KEYCODE_SLEEP')
    time.sleep(3)
    say('  screen:', sh('dumpsys power | grep -E "mWakefulness=" | head -1').strip(), sh('dumpsys window | grep -iE "isKeyguardShowing" | head -1').strip())
    title = ''
    for _ in range(60):
        time.sleep(5)
        out = sh('dumpsys notification --noredact')
        mm = re.findall(r'android\.title=String \(((?:✅|⚠) Report link[^)]*)\)', out)
        if mm:
            title = mm[-1]
            break
    say('  run:', ajlog('web run', 5))
    dbg('reportlog')
    log = ajlog('report log:', 60)
    saved = f'"date":"{day}"' in log and '"yes":7' in log and 'KIIP mock test' in log
    result('switch on: the link submitted by itself, phone locked + screen off, notification says so',
           'জমা হয়েছে' in title and saved, title + ' / ' + log[:220])
    # a health / safety declaration page never submits by itself, even with the switch on
    dbg('restore', json="'" + json.dumps({"id": "decl-web", "name": "Declaration test", "url": "http://localhost:8000/practice/fl-check.html",
                                          "engine": "web", "auto": True, "enabled": True, "hour": 6, "minute": 45,
                                          "steps": [{"k": "click", "text": "x", "ctx": "", "occ": 0, "total": 1, "submit": True}]}) + "'")
    time.sleep(1)
    dbg('cancelall')
    clear_logs()
    dbg('alarm', id='decl-web')
    l = ajlog('declaration page, tap only', 150)
    say('  AJ log:', ' || '.join(adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I', t=60).splitlines()[-12:]))
    time.sleep(3)
    out = sh('dumpsys notification --noredact')
    tapnote = 'Declaration test — আজকের জমা' in out
    result('declaration page: never submits by itself, only the one-tap notification comes', bool(l) and tapnote, l + ' notification=' + str(tapnote))
    # the same page marked by him as his own site (🏠): no hold, it tries by itself
    dbg('restore', json="'" + json.dumps({"id": "decl-own", "name": "Own site test", "url": "http://localhost:8000/practice/entry.html",
                                          "own": True, "engine": "web", "auto": True, "enabled": True, "hour": 6, "minute": 45,
                                          "steps": [{"k": "click", "text": "x", "ctx": "", "occ": 0, "total": 1, "submit": True}]}) + "'")
    time.sleep(1)
    dbg('cancelall')
    clear_logs()
    dbg('alarm', id='decl-own')
    time.sleep(40)
    held = ajlog('declaration page, tap only', 3)
    result('own site (🏠): a declaration page is not held for a tap', not held, held or 'not held')
    sh('input keyevent KEYCODE_WAKEUP')
    sh('wm dismiss-keyguard')
    time.sleep(2)
    sh('input text 1234')
    sh('input keyevent KEYCODE_ENTER')
    time.sleep(2)
    sh('locksettings clear --old 1234')
    sh('svc power stayon true')
    sh(f'am start -n {PKG}/.MainActivity')
    time.sleep(3)
    sh('input swipe 540 1900 540 500 300')
    time.sleep(2)
    shot('main-declaration-card')
    dbg('remove', id='decl-web')


def mismatch_stops():
    clear_logs()
    dbg('corrupt', id='practice-entry')
    time.sleep(1)
    dbg('run', id='practice-entry', mode='submit')
    ok = wait_ui('অনুমান করবে না', 90) or wait_ui('পাওয়া যায়নি', 30)
    time.sleep(1)
    shot('mismatch')
    ptxt = page_text()
    result('when a button does not match, the app stops and submits nothing',
           ok and '정상 — 작업장에 출입하세요' not in ptxt and 'জমা হয়নি' in ui_text(), ui_text()[:200])
    tap_ui('বন্ধ')


def main_screen():
    tap_ui('বন্ধ')
    sh(f'am start -n {PKG}/.MainActivity')
    time.sleep(4)
    shot('main-end')
    # the "new link" window shows the QR scan button, full width
    sh(f'am start -f 0x10008000 -n {PKG}/.MainActivity')  # a fresh main screen (not the report screen)
    time.sleep(4)
    def nodes():
        sh('uiautomator dump /sdcard/u.xml', t=120)
        x = adb('exec-out', 'cat', '/sdcard/u.xml')
        return re.findall(r'text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
    for _ in range(10):
        hit = [n for n in nodes() if 'নতুন লিঙ্ক যোগ করুন' in n[0]]
        if hit:
            t, x1, y1, x2, y2 = hit[0]
            tap((int(x1) + int(x2)) // 2, (int(y1) + int(y2)) // 2)
            break
        sh('input swipe 540 1800 540 600 300')
        time.sleep(1)
    time.sleep(2)
    shot('add-link-dialog')
    q = [n for n in nodes() if 'QR' in n[0]]
    w = (int(q[0][3]) - int(q[0][1])) if q else 0
    result('new link window shows the QR scan button (visible, full width)', w > 300, f'width={w} {q[:1]}')
    g = [n for n in nodes() if 'ছবি থেকে QR' in n[0]]
    gw = (int(g[0][3]) - int(g[0][1])) if g else 0
    result('new link window shows the "QR from a picture" button', gw > 300, f'width={gw}')
    # a QR picture (as from the gallery) is read on the phone and gives the link
    adb('push', 'ci/qr-test.png', '/data/local/tmp/qr-test.png')
    sh(f'run-as {PKG} mkdir -p files')
    sh(f'run-as {PKG} cp /data/local/tmp/qr-test.png files/qr-test.png')
    say('  qr file:', sh(f'run-as {PKG} ls -la files/qr-test.png'))
    clear_logs()
    dbg('qrfile', file='qr-test.png')
    l = ajlog('qr image: http', 60) or ajlog('qr image:', 5)
    say('  AJ qr log:', ' || '.join(x for x in adb('logcat', '-d', '-v', 'raw', '-s', 'AJ:I', t=60).splitlines() if 'qr' in x))
    result('a QR code in a picture is read and gives the link', 'https://sohelshaji-cloud.github.io/practice/entry.html' in l, l)
    sh('input keyevent KEYCODE_BACK')
    clear_logs()


def practice_record():
    sh('am start -a android.intent.action.VIEW -d http://localhost:8000/practice/entry.html -n com.android.chrome/com.google.android.apps.chrome.Main')
    time.sleep(8)
    shot('practice-record')
    say('  record:', page_text()[:800])


if __name__ == '__main__':
    step('setup', setup)
    step('teach link 1 with the wizard', teach_entry)
    step('fill, change, submit (sick day) + chain into link 2 teaching', fill_then_submit_sick_day)
    step('teach link 2', teach_fl_from_chain)
    step('submit now x2 + chain link 2', submit_now)
    step('scheduled notification -> জমা দিন', notification_cycle)
    step('locked phone: lock-screen tap + PIN -> both links', locked_cycle)
    step('mismatch stops', mismatch_stops)
    step('my personal report: saves by itself while locked', report_cycle)
    step('link taught inside the app + lock switch + company limit', web_cycle)
    step('main screen', main_screen)
    step('practice record', practice_record)
    say('\n======== SUMMARY')
    for n, ok, d in RESULTS:
        say(('PASS ' if ok else 'FAIL ') + n + ('  — ' + d if d else ''))
    adb('logcat', '-d', '-v', 'time')  # keep going
    with open(os.path.join(OUT, 'logcat.txt'), 'w') as f:
        f.write(adb('logcat', '-d', '-v', 'time', t=120))
    sys.exit(0 if all(ok for _, ok, _ in RESULTS) else 1)
