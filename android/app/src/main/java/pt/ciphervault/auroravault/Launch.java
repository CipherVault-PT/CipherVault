package pt.ciphervault.auroravault;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

/**
 * O que a app tem de fazer logo que o cofre abrir: atalho do ícone, aviso tocado, conta nova vinda do preenchimento
 * automático, ficheiros partilhados de outra app. Só em memória — nada disto fica escrito no telemóvel.
 */
final class Launch {

    /** Ação dos atalhos do ícone e das notificações (só valores desta lista; vindos de fora não fazem mais nada). */
    static final String ACTION_GO = "pt.ciphervault.auroravault.GO";
    private static final Set<String> GO = new HashSet<>(Arrays.asList("gen", "totp", "add", "search", "cal", "ai"));
    private static final long SAVE_TTL = 15 * 60_000L, SHARE_TTL = 60 * 60_000L;

    private static String go;
    private static AutofillForm.Saved save;
    private static long saveAt, shareAt;
    private static ShareIn.Payload share;

    private Launch() {}

    static synchronized void go(String g) {
        if (g != null && GO.contains(g)) go = g;
    }

    static synchronized void putSave(AutofillForm.Saved s) {
        save = s;
        saveAt = System.currentTimeMillis();
    }

    static synchronized void putShare(ShareIn.Payload o) {
        share = o;
        shareAt = System.currentTimeMillis();
    }

    /** {go, save, share}: o que está à espera (sem tirar a conta nem os ficheiros — isso é takeSave/takeShare). */
    static synchronized JSONObject take() {
        JSONObject r = new JSONObject();
        try {
            if (go != null) r.put("go", go);
            go = null;
            long now = System.currentTimeMillis();
            if (save != null && now - saveAt > SAVE_TTL) save = null;
            if (share != null && now - shareAt > SHARE_TTL) share = null;
            r.put("save", save != null);
            r.put("share", share != null && (!share.data.isEmpty() || !share.text.isEmpty() || share.skipped > 0));
        } catch (Exception ignored) {}
        return r;
    }

    static synchronized AutofillForm.Saved takeSave() {
        AutofillForm.Saved s = save != null && System.currentTimeMillis() - saveAt <= SAVE_TTL ? save : null;
        save = null;
        return s;
    }

    static synchronized ShareIn.Payload takeShare() {
        ShareIn.Payload s = share != null && System.currentTimeMillis() - shareAt <= SHARE_TTL ? share : null;
        share = null;
        return s;
    }
}
