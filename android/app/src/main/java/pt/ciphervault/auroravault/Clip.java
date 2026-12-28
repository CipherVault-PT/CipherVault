package pt.ciphervault.auroravault;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PersistableBundle;

/**
 * Área de transferência: o que sai do cofre vai marcado como sensível e apaga-se passado pouco tempo — mas só isso.
 * Com o Aurora Vault em segundo plano o Android não deixa ver o que lá está (a descrição vem nula): pode já ser o que
 * copiaste noutra app. Até à v13.21 apagava-se na mesma, e o «Colar» desaparecia a meio de mudares uma palavra-passe.
 * Agora fica marcado para apagar e resolve-se quando o Aurora Vault volta a estar à frente (Android 13+: o próprio
 * sistema também apaga ao fim de uma hora).
 */
final class Clip {

    static final String LABEL = "Aurora Vault";
    /** O que fazer quando chega a hora de apagar. */
    static final int KEEP = 0, CLEAR = 1, WAIT = 2;
    private static final String DUE = "clip_due";

    private Clip() {}

    /** focused: a nossa janela está à frente; seen: o Android disse o que lá está; label: a etiqueta disso. */
    static int decide(boolean focused, boolean seen, CharSequence label) {
        if (seen) return label != null && LABEL.contentEquals(label) ? CLEAR : KEEP;
        return focused ? KEEP : WAIT; // à frente e sem descrição: está vazia
    }

    /** Copia (sem pré-visualização no Android nem no teclado); ms: daqui a quanto tempo deve desaparecer. */
    static boolean put(Context c, String text, long ms) {
        ClipboardManager cm = c.getSystemService(ClipboardManager.class);
        if (cm == null) return false;
        ClipData clip = ClipData.newPlainText(LABEL, text);
        PersistableBundle extras = new PersistableBundle();
        extras.putBoolean(Build.VERSION.SDK_INT >= 33 ? ClipDescription.EXTRA_IS_SENSITIVE : "android.content.extra.IS_SENSITIVE", true);
        clip.getDescription().setExtras(extras);
        cm.setPrimaryClip(clip);
        prefs(c).edit().putLong(DUE, System.currentTimeMillis() + ms).apply();
        return true;
    }

    /** Está na hora de apagar o que o Aurora Vault copiou. */
    static void expire(Context c, boolean focused) {
        ClipboardManager cm = c.getSystemService(ClipboardManager.class);
        if (cm == null) return;
        ClipDescription d = cm.getPrimaryClipDescription();
        int what = decide(focused, d != null, d == null ? null : d.getLabel());
        if (what == WAIT) {
            prefs(c).edit().putLong(DUE, 1).apply(); // já passou da hora: apaga-se ao voltar
            return;
        }
        if (what == CLEAR) cm.clearPrimaryClip();
        prefs(c).edit().remove(DUE).apply();
    }

    /** O mesmo, por temporizador: se entretanto copiaste outra coisa do cofre, conta a hora dessa. */
    static void expireIfDue(Context c) {
        long due = prefs(c).getLong(DUE, 0);
        if (due > 0 && System.currentTimeMillis() >= due) expire(c, false);
    }

    /** Uma janela do Aurora Vault ficou à frente: apaga o que ficou por apagar (se ainda for o nosso). */
    static void onFocus(Activity a) {
        try {
            long due = prefs(a).getLong(DUE, 0);
            if (due > 0 && System.currentTimeMillis() >= due) expire(a, true);
        } catch (Exception ignored) {}
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(AuroraNativePlugin.PREFS, Context.MODE_PRIVATE);
    }
}
