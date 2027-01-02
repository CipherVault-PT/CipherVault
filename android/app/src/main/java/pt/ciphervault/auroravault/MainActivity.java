package pt.ciphervault.auroravault;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.IntentSender;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import java.lang.ref.WeakReference;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {

    /** Conta nova vinda do preenchimento automático (ver AuroraAutofillService.onSaveRequest). */
    static final String ACTION_SAVE = "pt.ciphervault.auroravault.AF_SAVE";

    private static WeakReference<MainActivity> current = new WeakReference<>(null);
    /** O cofre está aberto nesta janela (a app avisa ao abrir e ao bloquear) — o botão das definições rápidas usa isto. */
    static volatile boolean unlocked;

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(AuroraNativePlugin.class);
        super.onCreate(savedInstanceState);
        current = new WeakReference<>(this);

        // Sem capturas de ecrã e conteúdo escondido na lista de apps recentes (desligável em Definições → Entrar e bloquear)
        applySecure(this, getSharedPreferences(AuroraNativePlugin.PREFS, MODE_PRIVATE).getBoolean("secure", true));

        // O Android 12+ estica o ecrã inteiro (barras incluídas) ao puxar uma página que já chegou ao fim, e o CSS não o trava
        // no WebView. Deslizar para outro separador com a página esticada deixava tudo desnivelado
        WebView page = webView();
        if (page != null) page.setOverScrollMode(View.OVER_SCROLL_NEVER);

        // «Voltar» do Android: a app decide (fecha a janela aberta, volta ao separador anterior, pede 2.º toque para sair…)
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = webView();
                if (wv == null) {
                    finish();
                    return;
                }
                wv.evaluateJavascript(
                    "(function(){try{return !!(window.avNativeBack&&window.avNativeBack());}catch(e){return false;}})()",
                    handled -> {
                        if (!"true".equals(handled)) finish();
                    }
                );
            }
        });

        // atalho do ícone, aviso tocado, partilha ou conta nova (ao recriar a janela, o pedido já foi tratado)
        if (savedInstanceState == null) handle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        // de volta de outra app: há uma palavra-passe forte acabada de escolher (ou uma conta) por juntar ao cofre?
        if (Inbox.count(this) > 0) poke();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) Clip.onFocus(this);
    }

    @Override
    public void onDestroy() {
        if (current.get() == this) {
            current = new WeakReference<>(null);
            unlocked = false; // o cofre vivia nesta janela
            LockTileService.refresh(this);
        }
        io.shutdown();
        super.onDestroy();
    }

    private void handle(Intent i) {
        if (i == null) return;
        String a = i.getAction();
        if (Launch.ACTION_GO.equals(a)) {
            Launch.go(i.getStringExtra("go"));
            poke();
        } else if (ACTION_SAVE.equals(a)) {
            poke();
        } else if (ShareIn.isShare(i)) {
            final Context ctx = getApplicationContext();
            io.execute(() -> {
                ShareIn.Payload p;
                try {
                    p = ShareIn.read(ctx, i);
                } catch (Exception e) {
                    p = null;
                }
                if (p != null) Launch.putShare(p);
                runOnUiThread(this::poke);
            });
        }
    }

    /** Avisa a página de que há alguma coisa à espera (se ainda não carregou, ela própria pergunta ao arrancar). */
    private void poke() {
        WebView wv = webView();
        if (wv != null) wv.evaluateJavascript("try{window.avNativeGo&&window.avNativeGo()}catch(e){}", null);
    }

    private WebView webView() {
        return getBridge() != null ? getBridge().getWebView() : null;
    }

    /** Há novidades para a página (ex.: conta nova na caixa de entrada) — se a app estiver aberta, ela vê já. */
    static void pokeIfAlive() {
        MainActivity a = current.get();
        if (a != null) a.runOnUiThread(a::poke);
    }

    /** Botão «Bloquear» das definições rápidas. */
    static boolean lockNow() {
        MainActivity a = current.get();
        if (a == null) return false;
        a.runOnUiThread(() -> {
            WebView wv = a.webView();
            if (wv != null) wv.evaluateJavascript("try{if(typeof masterKey!=='undefined'&&masterKey)lockSafe()}catch(e){}", null);
        });
        return true;
    }

    static IntentSender saveSender(Context c) {
        Intent i = new Intent(c, MainActivity.class).setAction(ACTION_SAVE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 3, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT).getIntentSender();
    }

    /** Abre a app num separador/ação (atalhos e notificações). */
    static Intent goIntent(Context c, String go) {
        return new Intent(c, MainActivity.class).setAction(Launch.ACTION_GO).putExtra("go", go)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    }

    static void applySecure(Activity a, boolean on) {
        if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if (Build.VERSION.SDK_INT >= 33) a.setRecentsScreenshotEnabled(!on);
    }
}
