package pt.ciphervault.auroravault;

import android.app.assist.AssistStructure;
import android.content.Context;
import android.os.Build;
import android.os.CancellationSignal;
import android.service.autofill.AutofillService;
import android.service.autofill.Dataset;
import android.service.autofill.FillCallback;
import android.service.autofill.FillContext;
import android.service.autofill.FillRequest;
import android.service.autofill.FillResponse;
import android.service.autofill.InlinePresentation;
import android.service.autofill.SaveCallback;
import android.service.autofill.SaveInfo;
import android.service.autofill.SaveRequest;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillValue;
import android.widget.RemoteViews;
import android.widget.Toast;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Preenchimento automático do Android. Por baixo dos campos de entrada (noutras apps e nos browsers) aparece
 * «Aurora Vault»: ao tocar, pede a impressão digital e mostra as contas desse site/app. Nada sai do telemóvel e o
 * serviço nunca vê as passwords sem a impressão digital — só o ecrã de escolha (AutofillPickerActivity) as abre.
 * Em registos novos sugere uma password forte; quando escreves uma conta nova, oferece-se para a guardar no cofre
 * (um toque: fica cifrada na caixa de entrada e entra no cofre quando ele abrir — ver Inbox).
 */
public class AuroraAutofillService extends AutofillService {

    private static final AtomicInteger REQ = new AtomicInteger(100);
    private static final SecureRandom RNG = new SecureRandom();
    /** Ecrãs do próprio sistema onde não faz sentido aparecer. */
    private static final Set<String> SKIP = new HashSet<>(Arrays.asList(
        "android", "com.android.systemui", "com.android.settings", "com.samsung.android.honeyboard",
        "com.google.android.inputmethod.latin", "com.android.vending"
    ));

    @Override
    public void onFillRequest(FillRequest request, CancellationSignal cancel, FillCallback callback) {
        FillResponse r = null;
        try {
            r = build(request);
        } catch (Exception ignored) {
            // nunca deixa a outra app à espera; e não regista nada (podia conter dados do ecrã)
        }
        callback.onSuccess(r);
    }

    private FillResponse build(FillRequest request) {
        List<FillContext> ctxs = request.getFillContexts();
        if (ctxs == null || ctxs.isEmpty()) return null;
        AssistStructure st = ctxs.get(ctxs.size() - 1).getStructure();
        BrowserCheck.init(this);
        boolean browser = BrowserCheck.trusted(this, AutofillForm.pkgOf(st));
        AutofillForm f = AutofillForm.parse(st, browser);
        if (f.pkg.isEmpty() || f.pkg.equals(getPackageName()) || SKIP.contains(f.pkg)) return null;
        diag(f, (request.getFlags() & FillRequest.FLAG_COMPATIBILITY_MODE_REQUEST) != 0);
        boolean fill = f.fillable(), gen = !f.newPass.isEmpty();
        boolean save = AutofillVault.offerSave(this) && (!f.pass.isEmpty() || gen);
        if (!fill && !gen && !save) return null;

        FillResponse.Builder rb = new FillResponse.Builder();
        int inlineIdx = 0;
        // conta escolhida há instantes neste site/app (o browser perdeu o preenchimento): já pronta, sem nova impressão digital
        // (numa página sem https não: aí pergunta-se sempre)
        Accounts.Account recent = fill && !(browser && "http".equals(f.scheme))
            ? AutofillRecent.get(AutofillRecent.key(f.pkg, f.domain, browser), System.currentTimeMillis()) : null;
        if (recent != null) {
            String title = recent.name.isEmpty() ? getString(R.string.af_unlock_title) : recent.name;
            String sub = recent.user.isEmpty() ? getString(R.string.af_recent_sub) : recent.user;
            RemoteViews pres = AutofillUi.chip(this, title, sub);
            InlinePresentation inl = Build.VERSION.SDK_INT >= 30
                ? AutofillUi.inline(this, request, inlineIdx, title, sub, R.mipmap.ic_launcher_round) : null;
            @SuppressWarnings("deprecation")
            Dataset.Builder db = new Dataset.Builder(pres);
            int n = 0;
            if (!recent.user.isEmpty()) for (AutofillId id : f.user) {
                setText(db, id, recent.user, pres, inl);
                n++;
            }
            if (!recent.pw.isEmpty()) for (AutofillId id : f.pass) {
                setText(db, id, recent.pw, pres, inl);
                n++;
            }
            if (n > 0) {
                rb.addDataset(db.build());
                if (inl != null) inlineIdx++;
            }
        }
        if (fill) {
            String title = getString(R.string.af_unlock_title), sub = getString(R.string.af_unlock_sub);
            RemoteViews pres = AutofillUi.chip(this, title, sub);
            InlinePresentation inl = Build.VERSION.SDK_INT >= 30
                ? AutofillUi.inline(this, request, inlineIdx++, title, sub, R.mipmap.ic_launcher_round) : null;
            @SuppressWarnings("deprecation")
            Dataset.Builder db = new Dataset.Builder(pres);
            List<AutofillId> ids = new ArrayList<>(f.user);
            ids.addAll(f.pass);
            for (AutofillId id : ids) setNull(db, id, pres, inl);
            db.setAuthentication(AutofillPickerActivity.sender(this, REQ.getAndIncrement(), f, browser));
            rb.addDataset(db.build());
        }
        if (gen) {
            // registo novo: password forte já escrita nos campos «password» e «confirmar»; ao continuar, o Android
            // pergunta se a queres guardar no Aurora Vault
            String pw = Passwords.generate(RNG, 20);
            String title = getString(R.string.af_gen_title), sub = getString(R.string.af_gen_sub);
            RemoteViews pres = AutofillUi.chip(this, title, sub);
            InlinePresentation inl = Build.VERSION.SDK_INT >= 30
                ? AutofillUi.inline(this, request, inlineIdx, title, sub, R.drawable.ic_af_key) : null;
            @SuppressWarnings("deprecation")
            Dataset.Builder db = new Dataset.Builder(pres);
            for (AutofillId id : f.newPass) setText(db, id, pw, pres, inl);
            rb.addDataset(db.build());
        }
        if (save) {
            List<AutofillId> required = gen ? f.newPass : f.pass;
            List<AutofillId> optional = new ArrayList<>(f.user);
            if (gen) optional.addAll(f.pass);
            int type = SaveInfo.SAVE_DATA_TYPE_PASSWORD | (f.user.isEmpty() ? 0 : SaveInfo.SAVE_DATA_TYPE_USERNAME);
            SaveInfo.Builder sb = new SaveInfo.Builder(type, required.toArray(new AutofillId[0]))
                .setFlags(SaveInfo.FLAG_SAVE_ON_ALL_VIEWS_INVISIBLE);
            if (!optional.isEmpty()) sb.setOptionalIds(optional.toArray(new AutofillId[0]));
            rb.setSaveInfo(sb.build());
        }
        return rb.build();
    }

    /**
     * Diagnóstico (Definições → Segurança): só o último pedido — que app, se veio pelo modo de compatibilidade e
     * quantos campos se reconheceram. Sem o site, sem o conteúdo dos campos.
     */
    private void diag(AutofillForm f, boolean compat) {
        try {
            org.json.JSONObject o = new org.json.JSONObject()
                .put("pkg", f.pkg).put("at", System.currentTimeMillis()).put("compat", compat)
                .put("seen", f.seen).put("user", f.user.size()).put("pass", f.pass.size()).put("neu", f.newPass.size());
            getSharedPreferences(AuroraNativePlugin.PREFS, MODE_PRIVATE).edit().putString("af_diag", o.toString()).apply();
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private static void setNull(Dataset.Builder db, AutofillId id, RemoteViews pres, InlinePresentation inl) {
        if (inl != null && Build.VERSION.SDK_INT >= 30) db.setValue(id, null, pres, inl);
        else db.setValue(id, null, pres);
    }

    @SuppressWarnings("deprecation")
    private static void setText(Dataset.Builder db, AutofillId id, String v, RemoteViews pres, InlinePresentation inl) {
        if (inl != null && Build.VERSION.SDK_INT >= 30) db.setValue(id, AutofillValue.forText(v), pres, inl);
        else db.setValue(id, AutofillValue.forText(v), pres);
    }

    /** Conta nova escrita noutra app: abre o Aurora Vault com o formulário já preenchido (confirmas e guardas). */
    @Override
    public void onSaveRequest(SaveRequest request, SaveCallback callback) {
        try {
            BrowserCheck.init(this);
            AutofillForm.Saved s = AutofillForm.collect(request.getFillContexts(), p -> BrowserCheck.trusted(this, p));
            if (s.password.isEmpty() || s.pkg.equals(getPackageName())) {
                callback.onSuccess();
                return;
            }
            s.browser = BrowserCheck.trusted(this, s.pkg) && !s.domain.isEmpty();
            s.label = s.browser ? s.domain : AutofillUi.appLabel(this, s.pkg);
            if (Inbox.ready(this)) {
                // um toque: fica na caixa de entrada cifrada e entra sozinha no cofre quando ele abrir (ou já, se está aberto)
                Inbox.put(this, s);
                Toast.makeText(getApplicationContext(), getString(R.string.af_saved_inbox, s.label), Toast.LENGTH_LONG).show();
                MainActivity.pokeIfAlive();
                callback.onSuccess();
                return;
            }
            // cofre ainda sem caixa de entrada: abre a app com o formulário já preenchido
            Launch.putSave(s);
            callback.onSuccess(MainActivity.saveSender(this));
        } catch (Exception e) {
            callback.onFailure(getString(R.string.af_save_failed));
        }
    }

    static boolean isSelected(Context c) {
        android.view.autofill.AutofillManager m = c.getSystemService(android.view.autofill.AutofillManager.class);
        return m != null && m.isAutofillSupported() && m.hasEnabledAutofillServices();
    }
}
