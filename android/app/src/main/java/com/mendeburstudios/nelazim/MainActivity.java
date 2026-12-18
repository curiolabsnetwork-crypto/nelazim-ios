package com.mendeburstudios.nelazim;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Capacitor köprüsü + Android Paylaş menüsü:
 *  - WhatsApp ekran görüntüsü / el yazısı fotoğrafı (image/*) → web'deki gorselOku()
 *  - Kopyalanan / paylaşılan yazı (text/plain) → aktarma paneli
 *  - Davet bağlantısı (market-listesi-md.web.app/?l=...) → o listeyi aç
 */
public class MainActivity extends BridgeActivity {
    private static final Pattern LISTE = Pattern.compile("market-listesi-md\\.web\\.app/?\\?l=([a-z0-9]{16,40})");

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        isle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        isle(intent);
    }

    private void isle(Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String eylem = intent.getAction();
        String tur = intent.getType() == null ? "" : intent.getType();
        try {
            if (Intent.ACTION_VIEW.equals(eylem) && intent.getData() != null) {
                String id = intent.getData().getQueryParameter("l");
                if (id != null && id.matches("^[a-z0-9]{16,40}$")) js("location.replace('/?l=" + id + "')", 0);
                return;
            }
            if (Intent.ACTION_SEND.equals(eylem) && tur.startsWith("text/")) {
                String t = intent.getStringExtra(Intent.EXTRA_TEXT);
                if (t == null) return;
                Matcher m = LISTE.matcher(t);
                if (m.find()) { js("location.replace('/?l=" + m.group(1) + "')", 0); return; }
                js("window.aktarAc && window.aktarAc(" + JSONObject.quote(t) + ")", 0);
                return;
            }
            ArrayList<Uri> uriler = new ArrayList<>();
            if (Intent.ACTION_SEND.equals(eylem) && tur.startsWith("image/")) {
                Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) uriler.add(u);
            } else if (Intent.ACTION_SEND_MULTIPLE.equals(eylem) && tur.startsWith("image/")) {
                ArrayList<Uri> l = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) uriler.addAll(l);
            }
            if (uriler.isEmpty()) return;
            JSONArray gorseller = new JSONArray();
            for (int i = 0; i < uriler.size() && i < 4; i++) {
                String d = kucult(uriler.get(i));
                if (d != null) gorseller.put(d);
            }
            if (gorseller.length() == 0) return;
            js("(async function(){var g=" + gorseller + ";var d=[];for(var i=0;i<g.length;i++){var b=await (await fetch(g[i])).blob();d.push(new File([b],'paylasim'+i+'.jpg',{type:'image/jpeg'}));}"
                + "window.aktarAc('');window.gorselOku(d);})()", 0);
        } catch (Exception e) {
            e.printStackTrace();
        } finally {
            intent.setAction(null); // döndürmede tekrar işlenmesin
        }
    }

    /** Görseli en çok 1600 px'e küçültüp JPEG data URL'ye çevirir. */
    private String kucult(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            Bitmap b = BitmapFactory.decodeStream(in);
            if (b == null) return null;
            float o = Math.min(1f, 1600f / Math.max(b.getWidth(), b.getHeight()));
            if (o < 1f) b = Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * o), Math.round(b.getHeight() * o), true);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 85, out);
            return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    /** Sayfa ve app.js hazır olunca JS çalıştırır (soğuk açılışta birkaç kez dener). */
    private void js(String kod, int deneme) {
        if (bridge == null || bridge.getWebView() == null) {
            if (deneme < 40) getWindow().getDecorView().postDelayed(() -> js(kod, deneme + 1), 250);
            return;
        }
        WebView wv = bridge.getWebView();
        wv.post(() -> wv.evaluateJavascript("(window.gorselOku&&window.aktarAc)?'1':''", s -> {
            if ("\"1\"".equals(s)) wv.evaluateJavascript(kod, null);
            else if (deneme < 40) wv.postDelayed(() -> js(kod, deneme + 1), 250);
        }));
    }
}
