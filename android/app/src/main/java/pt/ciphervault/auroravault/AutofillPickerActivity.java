package pt.ciphervault.auroravault;

import android.app.PendingIntent;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentSender;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Parcelable;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.service.autofill.Dataset;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillManager;
import android.view.autofill.AutofillValue;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import javax.crypto.Cipher;

/**
 * Ecrã que aparece ao tocar em «Aurora Vault» por baixo de um campo: impressão digital → lista das contas (as do
 * site/app primeiro) → a escolhida é preenchida. Num browser, uma conta de outro site pede confirmação (site falso?).
 */
public class AutofillPickerActivity extends AppCompatActivity {

    private static final String X_USER = "u", X_PASS = "p", X_PKG = "pkg", X_DOMAIN = "dom", X_SCHEME = "sch", X_BROWSER = "brw", X_ID = "id";

    private final List<AutofillId> userIds = new ArrayList<>(), passIds = new ArrayList<>();
    private final List<Object> rows = new ArrayList<>();
    private List<Accounts.Account> accounts = new ArrayList<>();
    private String pkg = "", domain = "", scheme = "", where = "";
    /** Conta já escolhida na sugestão («Gmail · eu@…»): depois da impressão digital preenche logo, sem lista. */
    private String chosen = "";
    private boolean browser;
    private View root, sheet;
    private TextView msg, hint;
    private Button action;
    private EditText search;
    private ListView list;
    private final Adapter adapter = new Adapter();
    private int padBottom, imeExtra, topInset;
    private boolean fixedHeight;

    /** accountId: a conta da sugestão tocada, ou null para mostrar a lista. */
    static IntentSender sender(Context c, int req, AutofillForm f, boolean browser, String accountId) {
        Intent i = new Intent(c, AutofillPickerActivity.class)
            .putExtra(X_USER, f.user.toArray(new AutofillId[0]))
            .putExtra(X_PASS, f.pass.toArray(new AutofillId[0]))
            .putExtra(X_PKG, f.pkg)
            .putExtra(X_DOMAIN, f.domain)
            .putExtra(X_SCHEME, f.scheme)
            .putExtra(X_BROWSER, browser);
        if (accountId != null) i.putExtra(X_ID, accountId);
        // o Android junta dados ao pedido (os nossos extras não podem ser alterados); só o sistema recebe isto
        int flags = PendingIntent.FLAG_CANCEL_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        return PendingIntent.getActivity(c, req, i, flags).getIntentSender();
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        // janelas de outras apps por cima desta escondem-se (não podem tapar a folha e apanhar o toque)
        if (Build.VERSION.SDK_INT >= 31) getWindow().setHideOverlayWindows(true);
        setContentView(R.layout.af_picker);
        root = findViewById(R.id.af_root);
        sheet = findViewById(R.id.af_sheet);
        msg = findViewById(R.id.af_msg);
        hint = findViewById(R.id.af_hint);
        action = findViewById(R.id.af_action);
        search = findViewById(R.id.af_search);
        list = findViewById(R.id.af_list);
        padBottom = sheet.getPaddingBottom();
        setResult(RESULT_CANCELED);

        Intent in = getIntent();
        ids(in.getParcelableArrayExtra(X_USER), userIds);
        ids(in.getParcelableArrayExtra(X_PASS), passIds);
        pkg = str(in.getStringExtra(X_PKG));
        domain = str(in.getStringExtra(X_DOMAIN));
        scheme = str(in.getStringExtra(X_SCHEME));
        chosen = str(in.getStringExtra(X_ID));
        // verificado no serviço (BrowserCheck); o intent é nosso e o Android não deixa alterar os nossos extras
        browser = in.getBooleanExtra(X_BROWSER, false) && Domains.isBrowser(pkg);
        BrowserCheck.init(this);
        where = browser && !domain.isEmpty() ? domain : AutofillUi.appLabel(this, pkg);
        ((TextView) findViewById(R.id.af_where)).setText(getString(R.string.af_where, where));

        root.setOnClickListener(v -> cancel());
        sheet.setOnClickListener(v -> {});
        findViewById(R.id.af_close).setOnClickListener(v -> cancel());
        // barra de gestos e teclado: a folha fica sempre por cima deles (e cresce quando o teclado abre para procurar)
        sheet.setOnApplyWindowInsetsListener((v, insets) -> {
            int bars, ime = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                bars = insets.getInsets(WindowInsets.Type.systemBars()).bottom;
                ime = insets.getInsets(WindowInsets.Type.ime()).bottom;
                topInset = insets.getInsets(WindowInsets.Type.systemBars()).top;
            } else {
                bars = legacyBottom(insets);
            }
            v.setPadding(v.getPaddingLeft(), v.getPaddingTop(), v.getPaddingRight(), padBottom + Math.max(bars, ime));
            int extra = Math.max(0, ime - bars);
            if (extra != imeExtra) {
                imeExtra = extra;
                if (fixedHeight) sizeSheet();
            }
            return insets;
        });

        if (b != null) {
            // a janela foi recriada (ex.: o Android fechou-a por falta de memória): pede outra vez
            cancel();
            return;
        }
        if (userIds.isEmpty() && passIds.isEmpty()) {
            cancel();
            return;
        }
        if (!AutofillVault.ready(this)) {
            info(getString(R.string.af_not_ready), true);
            return;
        }
        Cipher c;
        try {
            c = AutofillVault.cipher();
        } catch (KeyPermanentlyInvalidatedException e) {
            AutofillVault.clear(this);
            info(getString(R.string.af_changed), true);
            return;
        } catch (Exception e) {
            info(getString(R.string.af_error), true);
            return;
        }
        final Cipher ready = c;
        root.post(() -> authenticate(ready)); // depois de a janela estar pronta (o pedido da impressão digital é um fragmento)
    }

    @SuppressWarnings("deprecation")
    private static int legacyBottom(WindowInsets insets) {
        return insets.getSystemWindowInsetBottom();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (sheet.getVisibility() == View.VISIBLE && list.getVisibility() == View.VISIBLE) sizeSheet();
    }

    private void authenticate(Cipher c) {
        BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
            .setTitle(getString(R.string.af_bio_title))
            .setSubtitle(getString(R.string.af_bio_sub, where))
            .setNegativeButtonText(getString(R.string.af_cancel))
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .setConfirmationRequired(false)
            .build();
        BiometricPrompt prompt = new BiometricPrompt(this, ContextCompat.getMainExecutor(this), new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                BiometricPrompt.CryptoObject co = r.getCryptoObject();
                Cipher ci = co != null ? co.getCipher() : null;
                try {
                    if (ci == null) throw new IllegalStateException("sem cifra");
                    show(Accounts.parse(AutofillVault.read(AutofillPickerActivity.this, ci)));
                } catch (Exception e) {
                    info(getString(R.string.af_error), true);
                }
            }

            @Override
            public void onAuthenticationError(int code, CharSequence err) {
                if (code == BiometricPrompt.ERROR_LOCKOUT || code == BiometricPrompt.ERROR_LOCKOUT_PERMANENT) info(getString(R.string.af_lockout), false);
                else if (code == BiometricPrompt.ERROR_NO_BIOMETRICS || code == BiometricPrompt.ERROR_HW_NOT_PRESENT || code == BiometricPrompt.ERROR_HW_UNAVAILABLE) info(String.valueOf(err), false);
                else cancel();
            }
        });
        prompt.authenticate(info, new BiometricPrompt.CryptoObject(c));
    }

    private void show(List<Accounts.Account> all) {
        Accounts.rank(all, pkg, domain, browser, AutofillVault.linked(this, Accounts.linkKey(pkg, domain, browser)));
        accounts = all;
        // a conta tocada na sugestão, com os dados verdadeiros do cofre (se já não existir, mostra a lista)
        Accounts.Account one = chosen.isEmpty() ? null : Accounts.byId(all, chosen);
        chosen = "";
        if (one != null) {
            pick(one, true);
            return;
        }
        if (all.isEmpty()) {
            info(getString(R.string.af_none), true);
            return;
        }
        search.setVisibility(View.VISIBLE);
        hint.setVisibility(View.VISIBLE);
        list.setVisibility(View.VISIBLE);
        msg.setVisibility(View.GONE);
        action.setVisibility(View.GONE);
        list.setAdapter(adapter);
        list.setOnItemClickListener((p, v, pos, id) -> {
            Object o = rows.get(pos);
            if (o instanceof Accounts.Account) pick((Accounts.Account) o, false);
        });
        // bancos com teclado próprio no ecrã (não deixam preencher): manter premido copia a password
        list.setOnItemLongClickListener((p, v, pos, id) -> {
            Object o = rows.get(pos);
            if (!(o instanceof Accounts.Account)) return false;
            copy((Accounts.Account) o);
            return true;
        });
        search.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {}

            @Override
            public void afterTextChanged(Editable s) {
                filter(s.toString());
            }
        });
        filter("");
        sizeSheet();
        reveal();
    }

    private void filter(String q) {
        rows.clear();
        q = q.trim();
        if (!q.isEmpty()) {
            for (Accounts.Account a : accounts) if (Accounts.matches(a, q)) rows.add(a);
            if (rows.isEmpty()) rows.add(getString(R.string.af_no_results));
        } else {
            boolean sug = false, rest = false;
            for (Accounts.Account a : accounts) {
                if (a.level > Domains.NONE && !sug) {
                    rows.add(getString(R.string.af_suggested));
                    sug = true;
                } else if (a.level == Domains.NONE && !rest) {
                    rows.add(getString(R.string.af_all));
                    rest = true;
                }
                rows.add(a);
            }
        }
        adapter.notifyDataSetChanged();
        list.setSelection(0);
    }

    /** direct: veio da sugestão, sem lista por trás — desistir da pergunta fecha o ecrã. */
    private void pick(Accounts.Account a, boolean direct) {
        int ask = Accounts.confirm(browser, domain, scheme, a.level);
        if (ask == Accounts.GO) {
            fill(a);
            return;
        }
        String title, text;
        if (ask == Accounts.ASK_SITE) {
            String other = a.hosts.length > 0 ? a.mainHost() : null;
            title = getString(R.string.af_mismatch_title);
            text = other != null ? getString(R.string.af_mismatch, other, domain) : getString(R.string.af_mismatch_nosite, a.name, domain);
        } else if (ask == Accounts.ASK_HTTP) {
            title = getString(R.string.af_http_title);
            text = getString(R.string.af_http, domain);
        } else {
            title = getString(R.string.af_app_title);
            text = Domains.isBrowser(pkg) ? getString(R.string.af_app_fake_browser, where, pkg)
                : getString(R.string.af_app_confirm, a.name, where, pkg);
        }
        AlertDialog d = new AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(text)
            .setPositiveButton(R.string.af_mismatch_go, (x, w) -> fill(a))
            .setNegativeButton(R.string.af_cancel, direct ? (x, w) -> cancel() : null)
            .setOnCancelListener(direct ? x -> cancel() : null)
            .show();
        // por cima de outra janela (tapjacking) o toque não conta
        View go = d.getButton(DialogInterface.BUTTON_POSITIVE);
        if (go != null) go.setFilterTouchesWhenObscured(true);
    }

    private void fill(Accounts.Account a) {
        @SuppressWarnings("deprecation")
        Dataset.Builder b = new Dataset.Builder(AutofillUi.chip(this, a.name, a.user));
        int n = 0;
        if (!a.user.isEmpty()) {
            for (AutofillId id : userIds) {
                setValue(b, id, a.user);
                n++;
            }
        }
        if (!a.pw.isEmpty()) {
            for (AutofillId id : passIds) {
                setValue(b, id, a.pw);
                n++;
            }
        }
        if (n == 0) {
            Toast.makeText(this, R.string.af_empty_account, Toast.LENGTH_SHORT).show();
            if (list.getVisibility() != View.VISIBLE) cancel(); // veio da sugestão: não fica um ecrã vazio
            return;
        }
        if (Accounts.remember(a, browser)) AutofillVault.link(this, Accounts.linkKey(pkg, domain, browser), a.id);
        AutofillRecent.put(AutofillRecent.key(pkg, domain, browser), a, System.currentTimeMillis());
        // o Chrome às vezes perde o preenchimento enquanto este ecrã está aberto; no 2.º toque a conta já está pronta
        if (pkg.startsWith("com.android.chrome") || pkg.startsWith("com.chrome.") || pkg.equals("org.chromium.chrome")) {
            Toast.makeText(getApplicationContext(), R.string.af_chrome_retap, Toast.LENGTH_LONG).show();
        }
        setResult(RESULT_OK, new Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, b.build()));
        finish();
    }

    /** Copia a password (marcada como sensível); apaga-se passados 45 segundos, sem estragar o que copiares depois. */
    private void copy(Accounts.Account a) {
        if (a.pw.isEmpty()) {
            Toast.makeText(this, R.string.af_empty_account, Toast.LENGTH_SHORT).show();
            return;
        }
        if (!Clip.put(this, a.pw, 45_000)) return;
        final Context app = getApplicationContext();
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                Clip.expireIfDue(app);
            } catch (Exception ignored) {}
        }, 45_500);
        Toast.makeText(this, R.string.af_copied, Toast.LENGTH_LONG).show();
        cancel();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) Clip.onFocus(this);
    }

    @SuppressWarnings("deprecation")
    private static void setValue(Dataset.Builder b, AutofillId id, String v) {
        b.setValue(id, AutofillValue.forText(v));
    }

    private void info(String text, boolean openApp) {
        search.setVisibility(View.GONE);
        hint.setVisibility(View.GONE);
        list.setVisibility(View.GONE);
        msg.setVisibility(View.VISIBLE);
        msg.setText(text);
        fixedHeight = false;
        ViewGroup.LayoutParams lp = sheet.getLayoutParams();
        lp.height = ViewGroup.LayoutParams.WRAP_CONTENT;
        sheet.setLayoutParams(lp);
        if (openApp) {
            action.setVisibility(View.VISIBLE);
            action.setOnClickListener(v -> {
                Intent i = getPackageManager().getLaunchIntentForPackage(getPackageName());
                if (i != null) startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                cancel();
            });
        } else {
            action.setVisibility(View.GONE);
        }
        reveal();
    }

    private void sizeSheet() {
        fixedHeight = true;
        float dp = getResources().getDisplayMetrics().density;
        int screen = getResources().getDisplayMetrics().heightPixels;
        ViewGroup.LayoutParams lp = sheet.getLayoutParams();
        lp.height = Math.min((int) (screen * 0.68f) + imeExtra, screen - topInset - (int) (24 * dp));
        sheet.setLayoutParams(lp);
    }

    private void reveal() {
        root.setBackgroundColor(0x99000000);
        if (sheet.getVisibility() == View.VISIBLE) return;
        sheet.setVisibility(View.VISIBLE);
        sheet.setTranslationY(getResources().getDisplayMetrics().heightPixels * 0.25f);
        sheet.setAlpha(0f);
        sheet.animate().translationY(0).alpha(1f).setDuration(220).start();
    }

    private void cancel() {
        setResult(RESULT_CANCELED);
        finish();
    }

    private static void ids(Parcelable[] in, List<AutofillId> out) {
        if (in == null) return;
        for (Parcelable p : in) if (p instanceof AutofillId) out.add((AutofillId) p);
    }

    private static String str(String s) {
        return s == null ? "" : s;
    }

    /** Linhas: títulos de secção (String) e contas. */
    private final class Adapter extends BaseAdapter {
        @Override
        public int getCount() {
            return rows.size();
        }

        @Override
        public Object getItem(int i) {
            return rows.get(i);
        }

        @Override
        public long getItemId(int i) {
            return i;
        }

        @Override
        public int getViewTypeCount() {
            return 2;
        }

        @Override
        public int getItemViewType(int i) {
            return rows.get(i) instanceof Accounts.Account ? 0 : 1;
        }

        @Override
        public boolean isEnabled(int i) {
            return rows.get(i) instanceof Accounts.Account;
        }

        @Override
        public boolean areAllItemsEnabled() {
            return false;
        }

        @Override
        public View getView(int i, View v, ViewGroup parent) {
            Object o = rows.get(i);
            LayoutInflater inf = LayoutInflater.from(parent.getContext());
            if (!(o instanceof Accounts.Account)) {
                TextView h = v instanceof TextView ? (TextView) v : (TextView) inf.inflate(R.layout.af_header, parent, false);
                h.setText(String.valueOf(o));
                return h;
            }
            Accounts.Account a = (Accounts.Account) o;
            if (v == null) v = inf.inflate(R.layout.af_row, parent, false);
            String name = a.name.isEmpty() ? (a.hosts.length > 0 ? a.mainHost() : "—") : a.name;
            ((TextView) v.findViewById(R.id.af_row_avatar)).setText(initial(name));
            ((TextView) v.findViewById(R.id.af_row_title)).setText(name);
            String sub = a.user.isEmpty() ? "" : a.user;
            if (a.hosts.length > 0) sub = sub.isEmpty() ? a.mainHost() : sub + "  ·  " + a.mainHost();
            ((TextView) v.findViewById(R.id.af_row_sub)).setText(sub);
            v.setContentDescription(name + (a.user.isEmpty() ? "" : ", " + a.user));
            return v;
        }
    }

    private static String initial(String s) {
        int cp = s.isEmpty() ? '•' : s.codePointAt(0);
        return new String(Character.toChars(cp)).toUpperCase(Locale.ROOT);
    }
}
