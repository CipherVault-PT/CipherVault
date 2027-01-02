package pt.ciphervault.auroravault;

import android.app.assist.AssistStructure;
import android.content.Context;
import android.os.Build;
import android.os.CancellationSignal;
import android.service.autofill.AutofillService;
import android.service.autofill.Dataset;
import android.service.autofill.FillCallback;
import android.service.autofill.FillContext;
import android.service.autofill.FillEventHistory;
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
 * Preenchimento automático do Android. Por baixo dos campos de entrada (noutras apps e nos browsers) e na barra do
 * teclado aparecem as contas desse site/app («Gmail · eu@…»): um toque, a impressão digital, e está preenchido.
 * «Aurora Vault» abre o cofre todo, para procurar outra. Nada sai do telemóvel e o serviço nunca vê as passwords: só
 * conhece os nomes (AutofillVault.names); as passwords só o ecrã AutofillPickerActivity as abre, com a impressão digital.
 * Em registos novos sugere uma palavra-passe forte, que fica logo guardada (AutofillGenActivity); quando escreves uma
 * conta nova, oferece-se para a guardar no cofre (um toque: fica cifrada na caixa de entrada e entra no cofre quando
 * ele abrir — ver Inbox).
 */
public class AuroraAutofillService extends AutofillService {

    private static final AtomicInteger REQ = new AtomicInteger(100);
    private static final SecureRandom RNG = new SecureRandom();
    /** Contas mostradas logo na sugestão; as outras estão a um toque, em «Aurora Vault». */
    private static final int MAX_DIRECT = 3;
    private static final String GEN_ID = "gen";
    /** Ecrãs do próprio sistema onde não faz sentido aparecer. */
    private static final Set<String> SKIP = new HashSet<>(Arrays.asList(
        "android", "com.android.systemui", "com.android.settings", "com.samsung.android.honeyboard",
        "com.google.android.inputmethod.latin", "com.android.vending"
    ));

    /** O Android ligou-se ao serviço (foi tocado um campo): prepara já o que custa mais, antes de o pedido chegar. */
    @Override
    public void onConnected() {
        super.onConnected();
        final Context c = getApplicationContext();
        new Thread(() -> {
            try {
                BrowserCheck.init(c);
                AutofillVault.names(c);
            } catch (Exception ignored) {}
        }, "af-warm").start();
    }

    @Override
    public void onFillRequest(FillRequest request, CancellationSignal cancel, FillCallback callback) {
        FillResponse r = null;
        try {
            noteChosen();
            r = build(request);
        } catch (Exception ignored) {
            // nunca deixa a outra app à espera; e não regista nada (podia conter dados do ecrã)
        }
        callback.onSuccess(r);
    }

    /** A palavra-passe forte sugerida antes foi mesmo escolhida? (o Android conta-o no pedido seguinte) */
    private void noteChosen() {
        try {
            FillEventHistory h = getFillEventHistory();
            if (h == null || h.getEvents() == null) return;
            for (FillEventHistory.Event e : h.getEvents()) {
                if (e.getType() == FillEventHistory.Event.TYPE_DATASET_SELECTED && GEN_ID.equals(e.getDatasetId())) AutofillGen.chosen();
            }
        } catch (Exception ignored) {}
    }

    /** Uma sugestão, na lista por baixo do campo e (se o teclado aceitar) na barra dele. */
    private final class Chip {
        final RemoteViews pres;
        final InlinePresentation inl;
        final Dataset.Builder ds;

        @SuppressWarnings("deprecation")
        Chip(FillRequest request, int[] slot, String title, String sub, int icon) {
            pres = AutofillUi.chip(AuroraAutofillService.this, title, sub);
            inl = Build.VERSION.SDK_INT >= 30 ? AutofillUi.inline(AuroraAutofillService.this, request, slot[0], title, sub, icon) : null;
            if (inl != null) slot[0]++;
            ds = new Dataset.Builder(pres);
        }

        int text(List<AutofillId> ids, String v) {
            if (v == null || v.isEmpty()) return 0;
            for (AutofillId id : ids) setText(ds, id, v, pres, inl);
            return ids.size();
        }

        /** Só se sabe o que preencher depois da impressão digital. */
        Dataset locked(AutofillForm f, boolean browser, String accountId) {
            for (AutofillId id : f.user) setNull(ds, id, pres, inl);
            for (AutofillId id : f.pass) setNull(ds, id, pres, inl);
            ds.setAuthentication(AutofillPickerActivity.sender(AuroraAutofillService.this, REQ.getAndIncrement(), f, browser, accountId));
            return ds.build();
        }
    }

    private FillResponse build(FillRequest request) {
        List<FillContext> ctxs = request.getFillContexts();
        if (ctxs == null || ctxs.isEmpty()) return null;
        AssistStructure st = ctxs.get(ctxs.size() - 1).getStructure();
        BrowserCheck.init(this);
        boolean browser = BrowserCheck.trusted(this, AutofillForm.pkgOf(st));
        AutofillForm f = AutofillForm.parse(st, browser);
        if (f.pkg.isEmpty() || f.pkg.equals(getPackageName()) || SKIP.contains(f.pkg)) return null;
        if ((request.getFlags() & FillRequest.FLAG_MANUAL_REQUEST) != 0) f.useFocused(Domains.isBrowser(f.pkg));
        diag(f, (request.getFlags() & FillRequest.FLAG_COMPATIBILITY_MODE_REQUEST) != 0);
        boolean fill = f.fillable(), gen = !f.newPass.isEmpty();
        boolean save = AutofillVault.offerSave(this) && (!f.pass.isEmpty() || gen);
        if (!fill && !gen && !save) return null;

        FillResponse.Builder rb = new FillResponse.Builder();
        int[] slot = { 0 };
        long now = System.currentTimeMillis();
        String place = AutofillRecent.key(f.pkg, f.domain, browser);
        boolean clear = browser && "http".equals(f.scheme);
        // registo novo ou palavra-passe a redefinir: a sugestão forte é o que interessa, vem primeiro
        if (gen && f.pass.isEmpty()) rb.addDataset(strong(request, slot, f, browser, place, now));
        // conta escolhida há instantes neste site/app (o browser perdeu o preenchimento): já pronta, sem nova impressão digital
        // (numa página sem https não: aí pergunta-se sempre)
        Accounts.Account recent = fill && !clear ? AutofillRecent.get(place, now) : null;
        if (recent != null) {
            Chip c = new Chip(request, slot, recent.name.isEmpty() ? getString(R.string.af_unlock_title) : recent.name,
                recent.user.isEmpty() ? getString(R.string.af_recent_sub) : recent.user, R.mipmap.ic_launcher_round);
            if (c.text(f.user, recent.user) + c.text(f.pass, recent.pw) > 0) rb.addDataset(c.ds.build());
        }
        // entrar logo a seguir a redefinir: a palavra-passe forte que acabaste de usar neste sítio
        String fresh = !gen && !f.pass.isEmpty() && !clear ? AutofillGen.recent(place, now) : null;
        if (fresh != null) {
            Chip c = new Chip(request, slot, getString(R.string.af_fresh_title), getString(R.string.af_fresh_sub), R.drawable.ic_af_key);
            c.text(f.pass, fresh);
            rb.addDataset(c.ds.build());
        }
        if (fill) {
            boolean any = false;
            if (AutofillVault.ready(this)) {
                List<Accounts.Account> direct = Accounts.direct(AutofillVault.names(this), f.pkg, f.domain, browser,
                    AutofillVault.linked(this, Accounts.linkKey(f.pkg, f.domain, browser)), MAX_DIRECT);
                for (Accounts.Account a : direct) {
                    any = true;
                    if (recent != null && recent.id.equals(a.id)) continue;
                    String title = !a.name.isEmpty() ? a.name : a.hosts.length > 0 ? a.mainHost() : getString(R.string.af_unlock_title);
                    Chip c = new Chip(request, slot, title, a.user.isEmpty() ? getString(R.string.af_unlock_sub) : a.user, R.mipmap.ic_launcher_round);
                    rb.addDataset(c.locked(f, browser, a.id));
                }
            }
            if (gen && !f.pass.isEmpty()) rb.addDataset(strong(request, slot, f, browser, place, now));
            Chip c = new Chip(request, slot, getString(R.string.af_unlock_title),
                getString(any ? R.string.af_more_sub : R.string.af_unlock_sub), R.mipmap.ic_launcher_round);
            rb.addDataset(c.locked(f, browser, null));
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
     * Palavra-passe forte em «nova» e em «confirmar». O Android só pergunta se se guarda quando escreves alguma coisa à
     * mão — ao redefinir não escreves nada, e ela perdia-se. Por isso o toque passa por AutofillGenActivity, que a guarda
     * na caixa de entrada cifrada e só depois a preenche. Já guardada (o browser perdeu o preenchimento), vai direta.
     * É a mesma em todos os pedidos deste sítio (AutofillGen): os dois campos nunca ficam diferentes.
     */
    private Dataset strong(FillRequest request, int[] slot, AutofillForm f, boolean browser, String place, long now) {
        boolean keep = Inbox.ready(this), kept = AutofillGen.recent(place, now) != null;
        Chip c = new Chip(request, slot, getString(R.string.af_gen_title),
            getString(keep ? R.string.af_gen_sub_kept : R.string.af_gen_sub), R.drawable.ic_af_key);
        if (keep && !kept) {
            for (AutofillId id : f.newPass) setNull(c.ds, id, c.pres, c.inl);
            c.ds.setAuthentication(AutofillGenActivity.sender(this, REQ.getAndIncrement(), f, browser));
        } else {
            c.text(f.newPass, AutofillGen.suggest(place, now, AuroraAutofillService::strongPassword));
        }
        c.ds.setId(GEN_ID);
        return c.ds.build();
    }

    static String strongPassword() {
        return Passwords.generate(RNG, 20);
    }

    /**
     * Diagnóstico (Definições → Preenchimento automático): só o último pedido — que app, se veio pelo modo de compatibilidade e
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
