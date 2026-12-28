package pt.ciphervault.auroravault;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.IntentSender;
import android.os.Build;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.autofill.Dataset;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillManager;
import android.view.autofill.AutofillValue;
import android.widget.Toast;

/**
 * Tocaste em «Palavra-passe forte»: guarda-a na caixa de entrada cifrada e só depois a preenche (sem ecrã nenhum). Se o
 * site a aceitou ou não, só tu sabes: quando o cofre abrir, pergunta-te em que conta a pôr (30-app-android.js).
 * Se não a conseguir guardar, não preenche — uma palavra-passe que ninguém sabe deixava-te fora da conta.
 */
public class AutofillGenActivity extends Activity {

    private static final String X_IDS = "ids", X_PKG = "pkg", X_DOMAIN = "dom", X_BROWSER = "brw";

    static IntentSender sender(Context c, int req, AutofillForm f, boolean browser) {
        Intent i = new Intent(c, AutofillGenActivity.class)
            .putExtra(X_IDS, f.newPass.toArray(new AutofillId[0]))
            .putExtra(X_PKG, f.pkg)
            .putExtra(X_DOMAIN, f.domain)
            .putExtra(X_BROWSER, browser);
        int flags = PendingIntent.FLAG_CANCEL_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        return PendingIntent.getActivity(c, req, i, flags).getIntentSender();
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setResult(RESULT_CANCELED);
        int say = 0;
        try {
            if (b == null) say = keepAndFill(getIntent());
        } catch (Exception e) {
            say = R.string.af_gen_failed;
        }
        if (say != 0) Toast.makeText(getApplicationContext(), say, Toast.LENGTH_LONG).show();
        finish();
    }

    private int keepAndFill(Intent in) throws Exception {
        String pkg = str(in.getStringExtra(X_PKG)), domain = str(in.getStringExtra(X_DOMAIN));
        Parcelable[] ids = in.getParcelableArrayExtra(X_IDS);
        if (pkg.isEmpty() || ids == null || ids.length == 0) return 0;
        AutofillForm.Saved s = new AutofillForm.Saved();
        s.pkg = pkg;
        s.domain = domain;
        // verificado no serviço (BrowserCheck); o intent é nosso e o Android não deixa alterar os nossos extras
        boolean browser = in.getBooleanExtra(X_BROWSER, false) && Domains.isBrowser(pkg);
        s.browser = browser && !domain.isEmpty();
        s.label = s.browser ? domain : AutofillUi.appLabel(this, pkg);
        s.gen = true;
        s.password = AutofillGen.use(AutofillRecent.key(pkg, domain, browser), System.currentTimeMillis(), AuroraAutofillService::strongPassword);
        try {
            Inbox.put(this, s);
        } catch (Exception e) {
            AutofillGen.clear();
            throw e;
        }
        @SuppressWarnings("deprecation")
        Dataset.Builder d = new Dataset.Builder(AutofillUi.chip(this, getString(R.string.af_gen_title), getString(R.string.af_gen_sub_kept)));
        for (Parcelable id : ids) set(d, (AutofillId) id, s.password);
        setResult(RESULT_OK, new Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, d.build()));
        return R.string.af_gen_kept;
    }

    @SuppressWarnings("deprecation")
    private static void set(Dataset.Builder d, AutofillId id, String v) {
        d.setValue(id, AutofillValue.forText(v));
    }

    private static String str(String s) {
        return s == null ? "" : s;
    }
}
