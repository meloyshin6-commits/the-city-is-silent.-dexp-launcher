import json, time, subprocess, pathlib, urllib.request
import websocket
out=pathlib.Path("reports")
def adb(*args): return subprocess.check_output(["adb",*args])
def shot(name):
    (out/(name+".png")).write_bytes(adb("exec-out","screencap","-p"))
for _ in range(45):
    try:
        pid=adb("shell","pidof","studio.varden.androidlab").decode().strip().split()[0]
        adb("forward","tcp:9222","localabstract:webview_devtools_remote_"+pid)
        targets=json.load(urllib.request.urlopen("http://127.0.0.1:9222/json/list",timeout=2))
        target=next(t for t in targets if t.get("type")=="page")
        ws=websocket.create_connection(target["webSocketDebuggerUrl"],timeout=15,suppress_origin=True)
        break
    except Exception: time.sleep(2)
else: raise RuntimeError("WebView debugging target unavailable")
seq=0; errors=[]; checks=[]
def cdp(method,params=None):
    global seq
    seq+=1; ident=seq
    ws.send(json.dumps({"id":ident,"method":method,"params":params or {}}))
    while True:
        msg=json.loads(ws.recv())
        if msg.get("method")=="Runtime.exceptionThrown": errors.append(msg.get("params",{}))
        if msg.get("id")==ident:
            if "error" in msg: raise RuntimeError(str(msg["error"]))
            return msg.get("result",{})
def js(expr):
    result=cdp("Runtime.evaluate",{"expression":expr,"returnByValue":True,"awaitPromise":True})
    if "exceptionDetails" in result: raise RuntimeError(str(result["exceptionDetails"]))
    return result.get("result",{}).get("value")
def wait(expr,seconds=30):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        if js(expr): return True
        time.sleep(.5)
    return False
def check(name,ok):
    checks.append({"name":name,"pass":bool(ok)})
    print(name, "PASS" if ok else "FAIL",flush=True)
def visible(sel):
    return "(()=>{let e=document.querySelector("+json.dumps(sel)+");return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'})()"
def tap(sel):
    if not wait(visible(sel),8): return False
    rect=js("(()=>{let r=document.querySelector("+json.dumps(sel)+").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    x,y=rect
    cdp("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
    cdp("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
    time.sleep(.5)
    return True
try:
    cdp("Runtime.enable")
    check("game DOM loaded",wait("document.readyState==='complete'&&!!document.querySelector('#gorod-molchit')",45))
    shot("01-launch")
    # Initial video normally expires on its own. Enter a synthetic nickname only.
    for _ in range(30):
        if js(visible("[data-play]")): break
        if js(visible("[data-name-submit]")):
            js("""(()=>{let b=document.querySelector('[data-name-submit]'),i=b.form.querySelector('input');if(i){i.value='VARS Lab';i.dispatchEvent(new Event('input',{bubbles:true}));}})()""")
            tap("[data-name-submit]")
        if js(visible("[data-cine-skip]")): tap("[data-cine-skip]")
        time.sleep(1)
    check("menu visible",wait(visible("[data-play]"),15));shot("02-menu")
    check("settings tap",tap("[data-settings]"));check("settings panel",wait(visible(".gm-settings-panel"),8));shot("03-settings")
    # Reload is intentional: verifies local test profile persists and resets panel state.
    cdp("Page.reload")
    wait(visible("[data-play]"),30)
    check("armory tap",tap("[data-armory]"));check("armory panel",wait(visible(".gm-armory"),8));shot("04-armory")
    cdp("Page.reload")
    wait(visible("[data-play]"),30)
    check("play tap",tap("[data-play]"))
    for _ in range(15):
        if js(visible(".gm-hud")): break
        if js(visible("[data-cine-skip]")): tap("[data-cine-skip]")
        time.sleep(1)
    check("game HUD visible",wait(visible(".gm-hud"),15));shot("05-game")
    if js(visible(".gm-joystick")):
        r=js("(()=>{let r=document.querySelector('.gm-joystick').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        x,y=r
        cdp("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
        cdp("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+30,"y":y}]})
        time.sleep(1)
        cdp("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        check("movement gesture dispatched",True)
    else: check("movement control visible",False)
    check("fire gesture dispatched",tap(".gm-fire"));check("reload gesture dispatched",tap(".gm-reload"));shot("06-controls")
    metrics=js("""new Promise(resolve=>{let n=0,t=performance.now();function tick(){n++;if(performance.now()-t<3000)requestAnimationFrame(tick);else resolve({raf:n*1000/(performance.now()-t),width:innerWidth,height:innerHeight,dpr:devicePixelRatio,canvas:document.querySelectorAll('canvas').length});}requestAnimationFrame(tick);})""")
    (out/"frame-sample.json").write_text(json.dumps(metrics,indent=2))
    check("no uncaught JS exceptions",not errors)
finally:
    (out/"checks.json").write_text(json.dumps({"checks":checks,"exceptions":errors},indent=2,ensure_ascii=False))
    ws.close()
if not checks or not all(c["pass"] for c in checks): raise SystemExit(1)
