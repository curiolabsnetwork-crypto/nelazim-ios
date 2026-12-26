# Emülatörde web görünümüne (debug APK) bağlanıp davet düğmesinin ürettiği WhatsApp metnini okur.
import json, subprocess, sys, time, urllib.request
import websocket

def sh(c):
    return subprocess.run(c, shell=True, capture_output=True, text=True).stdout.strip()

cikti = open(sys.argv[1], "w")
soketler = [l.split("@")[-1] for l in sh("adb shell cat /proc/net/unix").splitlines() if "webview_devtools_remote" in l]
if not soketler:
    cikti.write("WEBVIEW HATA AYIKLAMA SOKETI YOK\n"); sys.exit(0)
sh(f"adb forward tcp:9333 localabstract:{soketler[-1]}")
sayfalar = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json"))
sayfa = next(p for p in sayfalar if p.get("type") == "page")
ws = websocket.create_connection(sayfa["webSocketDebuggerUrl"], timeout=20, suppress_origin=True)
ifade = r"""(() => {
  const orj = window.encodeURIComponent; let metin = null;
  window.encodeURIComponent = (s) => { metin = s; return orj(s); };
  const d = document.getElementById("davetBtn");
  try { if (d) d.click(); } finally { window.encodeURIComponent = orj; }
  return JSON.stringify({ adres: location.href, yerli: typeof YERLI !== "undefined" ? YERLI : null,
    surum: typeof SURUM !== "undefined" ? SURUM : null, dugme: !!d, metin });
})()"""
ws.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": ifade, "returnByValue": True}}))
while True:
    m = json.loads(ws.recv())
    if m.get("id") == 1:
        break
sonuc = json.loads(m["result"]["result"]["value"])
cikti.write(json.dumps(sonuc, ensure_ascii=False, indent=1) + "\n")
metin = sonuc.get("metin") or ""
cikti.write("DAVET LINKI: " + ("DOGRU (web.app)" if "https://market-listesi-md.web.app/?l=" in metin else "YANLIS ya da metin yok") + "\n")
if "localhost" in metin:
    cikti.write("UYARI: metinde localhost var\n")
