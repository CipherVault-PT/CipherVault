package pt.ciphervault.auroravault;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(AuroraNativePlugin.class);
        super.onCreate(savedInstanceState);

        // Sem capturas de ecrã e conteúdo escondido na lista de apps recentes (desligável em Definições → Segurança)
        applySecure(this, getSharedPreferences(AuroraNativePlugin.PREFS, MODE_PRIVATE).getBoolean("secure", true));

        // «Voltar» do Android: a app decide (fecha a janela aberta, volta ao separador anterior, pede 2.º toque para sair…)
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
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
    }

    static void applySecure(Activity a, boolean on) {
        if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if (Build.VERSION.SDK_INT >= 33) a.setRecentsScreenshotEnabled(!on);
    }
}
