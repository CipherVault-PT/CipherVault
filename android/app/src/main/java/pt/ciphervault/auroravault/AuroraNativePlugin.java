package pt.ciphervault.auroravault;

import android.Manifest;
import android.accounts.Account;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.PendingIntent;
import android.app.StatusBarManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.autofill.AutofillManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Ponte entre a app web (window.Capacitor.nativePromise('AuroraNative', …)) e o Android.
 * Nada aqui guarda dados do cofre: só chaves no chip do telemóvel (Android Keystore) e ficheiros temporários.
 */
@CapacitorPlugin(
    name = "AuroraNative",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class AuroraNativePlugin extends Plugin {

    static final String PREFS = "aurora_native";
    private static final String KS = "AndroidKeyStore";
    private static final String BIO_PREFIX = "av_bio_";
    private static final String DRIVE_FILE = "https://www.googleapis.com/auth/drive.file";
    private static final String RELEASES = "https://api.github.com/repos/CipherVault-PT/CipherVault/releases/latest";
    private static final String DL_PREFIX = "https://github.com/CipherVault-PT/CipherVault/releases/download/";
    private static final String DOWNLOADS_SUB = "Aurora Vault";
    private static final SecureRandom RNG = new SecureRandom();

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    // as descargas têm fila própria: 22 MB numa rede lenta não podem prender o resto (Drive, ficheiros)
    private final ExecutorService dl = Executors.newSingleThreadExecutor();
    private volatile long updDone = 0;
    private volatile long updTotal = 0;
    private volatile boolean updCancel = false;
    private volatile boolean updBusy = false;
    private ActivityResultLauncher<IntentSenderRequest> driveLauncher;
    private PluginCall driveCall;
    private WebView printView;

    @Override
    public void load() {
        driveLauncher = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::onDriveResult);
        Reminders.channel(getContext());
        io.execute(() -> clearDir(new File(getContext().getCacheDir(), "view")));
    }

    // ───────────────────────── app ─────────────────────────

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("versionName", currentVersion());
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("secure", prefs().getBoolean("secure", true));
        call.resolve(r);
    }

    @PluginMethod
    public void setSecure(PluginCall call) {
        boolean on = !Boolean.FALSE.equals(call.getBoolean("on", true));
        prefs().edit().putBoolean("secure", on).apply();
        getActivity().runOnUiThread(() -> {
            MainActivity.applySecure(getActivity(), on);
            call.resolve();
        });
    }

    // ───────────────────────── impressão digital ─────────────────────────
    // Faz o mesmo que o WebAuthn PRF da versão web: uma chave HMAC que nunca sai do chip e só trabalha depois de
    // a impressão digital ser confirmada. Se alguém registar uma impressão digital nova, a chave deixa de funcionar.

    @PluginMethod
    public void bioAvailable(PluginCall call) {
        int s = BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        JSObject r = new JSObject();
        r.put("available", s == BiometricManager.BIOMETRIC_SUCCESS);
        r.put("status", s);
        call.resolve(r);
    }

    @PluginMethod
    public void bioCreate(PluginCall call) {
        byte[] id = new byte[16];
        RNG.nextBytes(id);
        String alias = BIO_PREFIX + hex(id);
        try {
            try {
                genBioKey(alias, true);
            } catch (Exception strongBoxMissing) {
                genBioKey(alias, false);
            }
        } catch (Exception e) {
            call.reject("Não foi possível criar a chave da impressão digital", "create", e);
            return;
        }
        JSObject r = new JSObject();
        r.put("id", b64(id));
        call.resolve(r);
    }

    private void genBioKey(String alias, boolean strongBox) throws Exception {
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true);
        if (Build.VERSION.SDK_INT >= 30) b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        else b.setUserAuthenticationValidityDurationSeconds(-1);
        if (strongBox) b.setIsStrongBoxBacked(true);
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, KS);
        kg.init(b.build());
        kg.generateKey();
    }

    @PluginMethod
    public void bioPrf(PluginCall call) {
        final String alias;
        final byte[] salt;
        try {
            alias = bioAlias(call.getString("id", ""));
            salt = Base64.decode(call.getString("salt", ""), Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Pedido inválido", "bad");
            return;
        }
        final Mac mac;
        try {
            KeyStore ks = keyStore();
            Key key = ks.getKey(alias, null);
            if (key == null) {
                call.reject("A chave da impressão digital já não existe", "gone");
                return;
            }
            mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
        } catch (KeyPermanentlyInvalidatedException e) {
            deleteAlias(alias);
            call.reject("As impressões digitais do telemóvel mudaram", "invalidated");
            return;
        } catch (Exception e) {
            call.reject("Biometria indisponível", "failed", e);
            return;
        }
        final String title = call.getString("title", "Aurora Vault");
        final String subtitle = call.getString("subtitle", "");
        final String cancel = call.getString("cancel", "Cancelar");
        getActivity().runOnUiThread(() -> {
            // app a ir para segundo plano: o BiometricPrompt ignorava o pedido sem responder e o ecrã de entrada ficava à espera para sempre
            if (getActivity().getSupportFragmentManager().isStateSaved()) {
                call.reject("App em segundo plano", "cancelled");
                return;
            }
            BiometricPrompt.PromptInfo.Builder info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setNegativeButtonText(cancel)
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .setConfirmationRequired(false);
            if (subtitle != null && !subtitle.isEmpty()) info.setSubtitle(subtitle);
            BiometricPrompt prompt = new BiometricPrompt(
                getActivity(),
                ContextCompat.getMainExecutor(getContext()),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        try {
                            BiometricPrompt.CryptoObject co = result.getCryptoObject();
                            Mac m = co != null ? co.getMac() : null;
                            if (m == null) {
                                call.reject("Biometria sem chave", "failed");
                                return;
                            }
                            JSObject r = new JSObject();
                            r.put("out", b64(m.doFinal(salt)));
                            call.resolve(r);
                        } catch (Exception e) {
                            call.reject("Biometria falhou", "failed", e);
                        }
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence msg) {
                        String c;
                        if (code == BiometricPrompt.ERROR_NEGATIVE_BUTTON || code == BiometricPrompt.ERROR_USER_CANCELED || code == BiometricPrompt.ERROR_CANCELED) c = "cancelled";
                        else if (code == BiometricPrompt.ERROR_LOCKOUT || code == BiometricPrompt.ERROR_LOCKOUT_PERMANENT) c = "lockout";
                        else c = "failed";
                        call.reject(String.valueOf(msg), c);
                    }
                }
            );
            prompt.authenticate(info.build(), new BiometricPrompt.CryptoObject(mac));
        });
    }

    @PluginMethod
    public void bioDelete(PluginCall call) {
        try {
            deleteAlias(bioAlias(call.getString("id", "")));
        } catch (Exception ignored) {}
        call.resolve();
    }

    private static String bioAlias(String idB64) {
        byte[] id = Base64.decode(idB64, Base64.DEFAULT);
        if (id.length != 16) throw new IllegalArgumentException("id");
        return BIO_PREFIX + hex(id);
    }

    // ───────────────────────── PIN selado no chip ─────────────────────────
    // O registo do PIN (já encriptado pela app) é encriptado outra vez com uma chave que só existe neste telemóvel:
    // quem copiar os dados da app não consegue tentar PINs noutro computador.

    @PluginMethod
    public void ksSeal(PluginCall call) {
        try {
            JSObject r = new JSObject();
            r.put("sealed", b64(Seal.seal(call.getString("data", "").getBytes(StandardCharsets.UTF_8))));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Não foi possível proteger o PIN", "seal", e);
        }
    }

    @PluginMethod
    public void ksOpen(PluginCall call) {
        try {
            JSObject r = new JSObject();
            r.put("data", new String(Seal.open(Base64.decode(call.getString("sealed", ""), Base64.DEFAULT)), StandardCharsets.UTF_8));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Registo do PIN indisponível", "gone");
        }
    }

    // ───────────────────────── área de transferência ─────────────────────────

    @PluginMethod
    public void copy(PluginCall call) {
        final String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            if (text == null || text.isEmpty()) {
                // vazio = apagar, mas só o que a app copiou (ver Clip: em segundo plano fica para quando a app voltar)
                Clip.expire(getContext(), getActivity().hasWindowFocus());
                call.resolve();
            } else if (Clip.put(getContext(), text, 30_000)) {
                call.resolve();
            } else {
                call.reject("Sem área de transferência", "failed");
            }
        });
    }

    // ───────────────────────── ficheiros ─────────────────────────

    /** Guarda em Transferências/Aurora Vault, sem janelas (o mesmo que um download no browser). */
    @PluginMethod
    public void saveDownload(PluginCall call) {
        final String name = safeName(call.getString("name", "ficheiro"));
        final String mime = mimeOr(call.getString("mime", null));
        final byte[] data;
        try {
            data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Ficheiro inválido", "bad");
            return;
        }
        io.execute(() -> {
            ContentResolver cr = getContext().getContentResolver();
            Uri uri = null;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOADS_SUB);
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new IOException("insert");
                try (OutputStream os = cr.openOutputStream(uri)) {
                    if (os == null) throw new IOException("stream");
                    os.write(data);
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(uri, done, null, null);
                JSObject r = new JSObject();
                r.put("folder", Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOADS_SUB);
                r.put("name", name);
                call.resolve(r);
            } catch (Exception e) {
                if (uri != null) {
                    try {
                        cr.delete(uri, null, null);
                    } catch (Exception ignored) {}
                }
                call.reject("Não foi possível guardar o ficheiro", "save", e);
            }
        });
    }

    /** Abre um anexo noutra app (PDF, imagem…). A cópia temporária apaga-se ao bloquear e ao abrir a app. */
    @PluginMethod
    public void openFile(PluginCall call) {
        final String name = safeName(call.getString("name", "anexo"));
        final String mime = mimeOr(call.getString("mime", null));
        final byte[] data;
        try {
            data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Ficheiro inválido", "bad");
            return;
        }
        io.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "view");
                clearDir(dir);
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("dir");
                File f = new File(dir, name);
                try (FileOutputStream os = new FileOutputStream(f)) {
                    os.write(data);
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(i);
                        call.resolve();
                    } catch (ActivityNotFoundException e) {
                        call.reject("Nenhuma app consegue abrir este ficheiro", "noapp");
                    }
                });
            } catch (Exception e) {
                call.reject("Não foi possível abrir o ficheiro", "failed", e);
            }
        });
    }

    @PluginMethod
    public void clearTemp(PluginCall call) {
        io.execute(() -> {
            clearDir(new File(getContext().getCacheDir(), "view"));
            call.resolve();
        });
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        Uri u = Uri.parse(call.getString("url", ""));
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) {
            call.reject("Endereço inválido", "bad");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
                call.resolve();
            } catch (ActivityNotFoundException e) {
                call.reject("Sem browser", "noapp");
            }
        });
    }

    /** Imprimir ou guardar em PDF (folha de recuperação 2FA, folha de herança). */
    @PluginMethod
    public void printHtml(PluginCall call) {
        final String html = call.getString("html", "");
        final String job = call.getString("name", "Aurora Vault");
        getActivity().runOnUiThread(() -> {
            WebView wv = new WebView(getActivity());
            wv.getSettings().setJavaScriptEnabled(false);
            wv.getSettings().setAllowFileAccess(false);
            wv.getSettings().setAllowContentAccess(false);
            wv.getSettings().setBlockNetworkLoads(true); // a folha é toda local: nada sai para a internet
            final boolean[] started = { false };
            wv.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageFinished(WebView view, String url) {
                    if (started[0]) return;
                    started[0] = true;
                    PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                    if (pm == null) {
                        call.reject("Impressão indisponível", "failed");
                        return;
                    }
                    pm.print(job, view.createPrintDocumentAdapter(job), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                    call.resolve();
                }
            });
            printView = wv; // a impressão precisa que a página continue viva até acabar
            wv.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
        });
    }

    // ───────────────────────── notificações ─────────────────────────

    @PluginMethod
    public void notifyState(PluginCall call) {
        JSObject r = new JSObject();
        r.put("permission", notifPermission());
        call.resolve(r);
    }

    @PluginMethod
    public void notifyPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notifPermCallback");
            return;
        }
        notifyState(call);
    }

    @PermissionCallback
    private void notifPermCallback(PluginCall call) {
        notifyState(call);
    }

    private String notifPermission() {
        if (NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) return "granted";
        if (Build.VERSION.SDK_INT >= 33) {
            PermissionState s = getPermissionState("notifications");
            if (s == PermissionState.PROMPT || s == PermissionState.PROMPT_WITH_RATIONALE) return "default";
        }
        return "denied";
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void notification(PluginCall call) {
        if (!"granted".equals(notifPermission())) {
            call.reject("Notificações desligadas", "denied");
            return;
        }
        Context ctx = getContext();
        String title = call.getString("title", "Aurora Vault");
        String body = call.getString("body", "");
        String tag = call.getString("tag", "aviso");
        PendingIntent pi = PendingIntent.getActivity(ctx, 4, MainActivity.goIntent(ctx, "cal"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            NotificationManagerCompat.from(ctx).notify(tag, 1, Reminders.build(ctx, title, body, pi));
            call.resolve();
        } catch (SecurityException e) {
            call.reject("Notificações desligadas", "denied");
        }
    }

    /** Avisos de validades com a app fechada: a lista toda (calculada pela app), selada no telemóvel. */
    @PluginMethod
    public void remindSet(PluginCall call) {
        final JSArray items = call.getArray("items", new JSArray());
        io.execute(() -> {
            try {
                Reminders.set(getContext(), items);
                JSObject r = new JSObject();
                r.put("count", Reminders.count(getContext()));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Não foi possível marcar os avisos", "failed", e);
            }
        });
    }

    /** Definições de notificações do Android para esta app (quando foram recusadas de vez). */
    @PluginMethod
    public void notifySettings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
            call.resolve();
        } catch (Exception e) {
            call.reject("Definições indisponíveis", "noapp");
        }
    }

    // ───────────────────────── IA do telemóvel (Gemini Nano) ─────────────────────────
    // Só um teste: o NanoProbe faz uma pergunta fixa ao modelo do próprio aparelho — nada do cofre sai daqui.

    @PluginMethod
    public void aiProbe(PluginCall call) {
        boolean ask = Boolean.TRUE.equals(call.getBoolean("ask", false));
        try {
            NanoProbe.probe(ask, r -> resolveJson(call, r));
        } catch (Throwable t) {
            JSObject o = new JSObject();
            o.put("status", "unavailable");
            o.put("err", t.getClass().getSimpleName());
            call.resolve(o);
        }
    }

    /** Pede ao Android (AICore) que descarregue o modelo; quem descarrega é o sistema, não a app. No fim avisa,
     *  com uma notificação, se a app não estiver à frente (o download pode demorar muitos minutos). */
    @PluginMethod
    public void aiDownload(PluginCall call) {
        Context c = getContext().getApplicationContext();
        try {
            NanoProbe.download(r -> {
                if (r.optBoolean("ok") && !inForeground()) aiReadyNotice(c);
                resolveJson(call, r);
            });
        } catch (Throwable t) {
            call.reject("IA do telemóvel indisponível", "unavailable");
        }
    }

    /** Progresso do download do modelo, em bytes. */
    @PluginMethod
    public void aiDlState(PluginCall call) {
        resolveJson(call, NanoProbe.dlState());
    }

    /** A Aurora não percebeu um pedido: o modelo do telemóvel escolhe uma ação. Só vai a frase escrita pela pessoa. */
    @PluginMethod
    public void aiTranslate(PluginCall call) {
        String text = call.getString("text", "");
        try {
            NanoProbe.translate(text == null ? "" : text, r -> resolveJson(call, r));
        } catch (Throwable t) {
            JSObject o = new JSObject();
            o.put("err", t.getClass().getSimpleName());
            call.resolve(o);
        }
    }

    /** Conversa simples com a IA do telemóvel («olá, tudo bem?»). Só vai a frase; o modelo não vê o cofre. */
    @PluginMethod
    public void aiChat(PluginCall call) {
        String text = call.getString("text", "");
        try {
            NanoProbe.chat(text == null ? "" : text, r -> resolveJson(call, r));
        } catch (Throwable t) {
            JSObject o = new JSObject();
            o.put("err", t.getClass().getSimpleName());
            call.resolve(o);
        }
    }

    private static boolean inForeground() {
        ActivityManager.RunningAppProcessInfo info = new ActivityManager.RunningAppProcessInfo();
        ActivityManager.getMyMemoryState(info);
        return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
    }

    private static void aiReadyNotice(Context c) {
        try {
            Reminders.channel(c);
            PendingIntent open = PendingIntent.getActivity(c, 7, MainActivity.goIntent(c, "ai"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            NotificationManagerCompat.from(c).notify("ia", 3, Reminders.build(c, c.getString(R.string.ai_ready_title), c.getString(R.string.ai_ready_text), open));
        } catch (Exception e) {
            // sem autorização para notificações: a app mostra o resultado quando for aberta
        }
    }

    private static void resolveJson(PluginCall call, JSONObject r) {
        try {
            call.resolve(JSObject.fromJSONObject(r));
        } catch (Exception e) {
            call.reject("Resposta inválida", "failed");
        }
    }

    // ───────────────────────── preenchimento automático ─────────────────────────
    // As contas vão para um índice que só abre com a impressão digital (AutofillVault); o serviço (AuroraAutofillService)
    // mostra «Aurora Vault» por baixo dos campos das outras apps e o ecrã de escolha (AutofillPickerActivity) preenche.

    @PluginMethod
    public void afStatus(PluginCall call) {
        Context c = getContext();
        AutofillManager am = c.getSystemService(AutofillManager.class);
        JSObject r = new JSObject();
        r.put("supported", am != null && am.isAutofillSupported());
        r.put("selected", AuroraAutofillService.isSelected(c));
        r.put("key", AutofillVault.hasKey());
        r.put("ready", AutofillVault.ready(c));
        r.put("bio", BiometricManager.from(c).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS);
        r.put("save", AutofillVault.offerSave(c));
        r.put("names", AutofillVault.showNames(c));
        try {
            String d = prefs().getString("af_diag", null);
            if (d != null) {
                JSONObject o = new JSONObject(d);
                JSObject diag = new JSObject();
                diag.put("app", AutofillUi.appLabel(c, o.optString("pkg", "")));
                diag.put("at", o.optLong("at", 0));
                diag.put("compat", o.optBoolean("compat", false));
                diag.put("seen", o.optInt("seen", 0));
                diag.put("user", o.optInt("user", 0));
                diag.put("pass", o.optInt("pass", 0));
                diag.put("neu", o.optInt("neu", 0));
                r.put("diag", diag);
            }
        } catch (Exception ignored) {}
        call.resolve(r);
    }

    @PluginMethod
    public void afEnable(PluginCall call) {
        io.execute(() -> {
            try {
                AutofillVault.createKey();
                call.resolve();
            } catch (Exception e) {
                call.reject("Sem impressão digital registada no telemóvel", "nobio", e);
            }
        });
    }

    /** data: {"v":1,"e":[{"i","n","u","p","h":[…]}]} — cifrado aqui, sem passar pelo disco em claro. */
    @PluginMethod
    public void afUpdate(PluginCall call) {
        final String data = call.getString("data", "");
        io.execute(() -> {
            try {
                if (!AutofillVault.hasKey()) {
                    call.reject("Preenchimento automático desligado", "nokey");
                    return;
                }
                AutofillVault.write(getContext(), data);
                call.resolve();
            } catch (Exception e) {
                call.reject("Não foi possível atualizar o preenchimento automático", "failed", e);
            }
        });
    }

    /** Na mesma fila que afUpdate: uma atualização a meio nunca volta a escrever o índice depois de desligar. */
    @PluginMethod
    public void afDisable(PluginCall call) {
        io.execute(() -> {
            AutofillVault.clear(getContext());
            prefs().edit().remove("af_diag").apply();
            Inbox.clear(getContext());
            try {
                AutofillManager am = getContext().getSystemService(AutofillManager.class);
                if (am != null && am.hasEnabledAutofillServices()) am.disableAutofillServices();
            } catch (Exception ignored) {}
            call.resolve();
        });
    }

    @PluginMethod
    public void afSetSave(PluginCall call) {
        prefs().edit().putBoolean("af_save", !Boolean.FALSE.equals(call.getBoolean("on", true))).apply();
        call.resolve();
    }

    /** Mostrar o nome das contas nas sugestões, antes da impressão digital. Ao desligar, os nomes apagam-se logo. */
    @PluginMethod
    public void afSetNames(PluginCall call) {
        final boolean on = !Boolean.FALSE.equals(call.getBoolean("on", true));
        io.execute(() -> {
            AutofillVault.setShowNames(getContext(), on);
            call.resolve();
        });
    }

    /** Escolher o Aurora Vault como serviço de preenchimento (janela do próprio Android). */
    @PluginMethod
    public void afSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE, Uri.parse("package:" + getContext().getPackageName()));
        try {
            startActivityForResult(call, i, "afSettingsResult");
        } catch (Exception e) {
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_SETTINGS));
            } catch (Exception ignored) {}
            JSObject r = new JSObject();
            r.put("selected", AuroraAutofillService.isSelected(getContext()));
            r.put("fallback", true);
            call.resolve(r);
        }
    }

    @ActivityCallback
    private void afSettingsResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        r.put("selected", AuroraAutofillService.isSelected(getContext()));
        call.resolve(r);
    }

    /** Chave pública da caixa de entrada (a privada está dentro do cofre). Vazia: esquece-a. */
    @PluginMethod
    public void afInbox(PluginCall call) {
        try {
            Inbox.setPub(getContext(), call.getString("pub", ""));
            call.resolve();
        } catch (Exception e) {
            call.reject("Chave inválida", "bad");
        }
    }

    /** Contas novas à espera ({items:[{name,data}]}); só se apagam com afInboxDone, depois de entrarem no cofre. */
    @PluginMethod
    public void afInboxTake(PluginCall call) {
        io.execute(() -> {
            JSONArray a = Inbox.take(getContext());
            JSArray items = new JSArray();
            for (int i = 0; i < a.length(); i++) items.put(a.optJSONObject(i));
            JSObject r = new JSObject();
            r.put("items", items);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void afInboxDone(PluginCall call) {
        JSArray names = call.getArray("names", new JSArray());
        java.util.List<String> l = new java.util.ArrayList<>();
        for (int i = 0; i < names.length(); i++) l.add(names.optString(i, ""));
        io.execute(() -> {
            Inbox.done(getContext(), l);
            call.resolve();
        });
    }

    /** «Esta app/este site → esta conta» (depois de guardares uma conta vinda do preenchimento automático). */
    @PluginMethod
    public void afLink(PluginCall call) {
        String key = call.getString("key", ""), id = call.getString("id", "");
        if (key == null || !(key.startsWith("app:") || key.startsWith("web:")) || key.length() > 300 || id == null || id.isEmpty() || id.length() > 100) {
            call.reject("Pedido inválido", "bad");
            return;
        }
        AutofillVault.link(getContext(), key, id);
        call.resolve();
    }

    /** Conta nova escrita noutra app (o Android perguntou «Guardar no Aurora Vault?»). Só uma vez. */
    @PluginMethod
    public void afTakeSave(PluginCall call) {
        AutofillForm.Saved s = Launch.takeSave();
        BrowserCheck.init(getContext());
        JSObject r = new JSObject();
        if (s != null) {
            r.put("user", s.user);
            r.put("password", s.password);
            r.put("domain", s.domain);
            r.put("pkg", s.pkg);
            r.put("label", s.label);
            r.put("browser", s.browser);
            r.put("site", s.site());
        }
        call.resolve(r);
    }

    /** Conta associada a esta app («app:pacote»), para o cofre só atualizar a conta que já é dessa app. */
    @PluginMethod
    public void afLinked(PluginCall call) {
        String key = call.getString("key", "");
        JSObject r = new JSObject();
        if (key != null && key.startsWith("app:") && key.length() <= 300) {
            String id = AutofillVault.linked(getContext(), key);
            if (id != null) r.put("id", id);
        }
        call.resolve(r);
    }

    // ───────────────────────── atalhos, partilhas, definições rápidas ─────────────────────────

    /** O que está à espera desde que a app abriu: {go, save, share}. */
    @PluginMethod
    public void takeLaunch(PluginCall call) {
        JSONObject t = Launch.take();
        JSObject r = new JSObject();
        r.put("go", t.optString("go", ""));
        r.put("save", t.optBoolean("save", false));
        r.put("share", t.optBoolean("share", false));
        r.put("inbox", Inbox.count(getContext()));
        call.resolve(r);
    }

    private ShareIn.Payload sharing;

    @PluginMethod
    public void takeShare(PluginCall call) {
        ShareIn.Payload p = Launch.takeShare();
        sharing = p;
        JSObject r = new JSObject();
        if (p != null) {
            r.put("title", p.title);
            r.put("text", p.text);
            r.put("skipped", p.skipped);
            JSArray files = new JSArray();
            for (int i = 0; i < p.data.size(); i++) {
                JSObject f = new JSObject();
                f.put("name", p.names.get(i));
                f.put("type", p.types.get(i));
                f.put("size", p.data.get(i).length);
                files.put(f);
            }
            r.put("files", files);
        }
        call.resolve(r);
    }

    /** Um ficheiro partilhado de cada vez (não passa tudo pela ponte de uma só vez). */
    @PluginMethod
    public void shareFile(PluginCall call) {
        int i = call.getInt("i", -1);
        ShareIn.Payload p = sharing;
        if (p == null || i < 0 || i >= p.data.size()) {
            call.reject("Ficheiro indisponível", "gone");
            return;
        }
        JSObject r = new JSObject();
        r.put("data", b64(p.data.get(i)));
        call.resolve(r);
    }

    @PluginMethod
    public void shareDone(PluginCall call) {
        sharing = null;
        call.resolve();
    }

    /** A app avisa quando o cofre abre/fecha (botão das definições rápidas). */
    @PluginMethod
    public void appState(PluginCall call) {
        MainActivity.unlocked = Boolean.TRUE.equals(call.getBoolean("unlocked", false));
        if (!MainActivity.unlocked) AutofillRecent.clear(); // cofre bloqueado: esquece também a conta escolhida há instantes
        LockTileService.refresh(getContext());
        call.resolve();
    }

    /** Android 13+: pede para pôr o botão «Aurora Vault» nas definições rápidas (janela do próprio Android). */
    @PluginMethod
    public void tileAdd(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33) {
            call.reject("Só no Android 13 ou mais recente", "unsupported");
            return;
        }
        StatusBarManager sbm = getContext().getSystemService(StatusBarManager.class);
        if (sbm == null) {
            call.reject("Indisponível", "unsupported");
            return;
        }
        sbm.requestAddTileService(
            new ComponentName(getContext(), LockTileService.class),
            getContext().getString(R.string.tile_label),
            Icon.createWithResource(getContext(), R.drawable.ic_tile_lock),
            ContextCompat.getMainExecutor(getContext()),
            code -> {
                JSObject r = new JSObject();
                r.put("result", code);
                r.put("added", code == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED || code == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED);
                call.resolve(r);
            }
        );
    }

    // ───────────────────────── Google Drive ─────────────────────────
    // A Google não deixa entrar com a conta dentro de uma app «web»: aqui pede-se a autorização pelo Android
    // (só acesso aos ficheiros que a própria app cria — drive.file). Precisa de uma credencial «Android» na Google Cloud.

    @PluginMethod
    public void driveToken(PluginCall call) {
        final boolean interactive = !Boolean.FALSE.equals(call.getBoolean("interactive", true));
        final String stale = call.getString("invalidate", null);
        final String account = call.getString("account", null);
        io.execute(() -> {
            if (stale != null && !stale.isEmpty()) {
                try {
                    GoogleAuthUtil.clearToken(getContext(), stale);
                } catch (Exception ignored) {}
            }
            AuthorizationRequest.Builder rb = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(DRIVE_FILE)));
            if (account != null && account.contains("@")) rb.setAccount(new Account(account, "com.google"));
            AuthorizationRequest req = rb.build();
            getActivity().runOnUiThread(() ->
                Identity.getAuthorizationClient(getActivity())
                    .authorize(req)
                    .addOnSuccessListener(res -> {
                        if (!res.hasResolution()) {
                            resolveDrive(call, res);
                            return;
                        }
                        if (!interactive || res.getPendingIntent() == null) {
                            call.reject("É preciso autorizar a Google Drive", "interaction");
                            return;
                        }
                        if (driveCall != null) driveCall.reject("Pedido substituído", "cancelled");
                        driveCall = call;
                        try {
                            driveLauncher.launch(new IntentSenderRequest.Builder(res.getPendingIntent().getIntentSender()).build());
                        } catch (Exception e) {
                            driveCall = null;
                            call.reject("Não foi possível pedir a autorização", "failed", e);
                        }
                    })
                    .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage()), driveCode(e), e))
            );
        });
    }

    private void onDriveResult(ActivityResult ar) {
        PluginCall call = driveCall;
        driveCall = null;
        if (call == null) return;
        if (ar.getResultCode() != Activity.RESULT_OK || ar.getData() == null) {
            call.reject("Autorização cancelada", "cancelled");
            return;
        }
        try {
            resolveDrive(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(ar.getData()));
        } catch (ApiException e) {
            call.reject(String.valueOf(e.getMessage()), driveCode(e), e);
        }
    }

    private void resolveDrive(PluginCall call, AuthorizationResult res) {
        String token = res.getAccessToken();
        if (token == null || token.isEmpty()) {
            call.reject("A Google não devolveu acesso", "failed");
            return;
        }
        JSObject r = new JSObject();
        r.put("token", token);
        r.put("expiresIn", 3300);
        call.resolve(r);
    }

    private static String driveCode(Exception e) {
        if (e instanceof ApiException) {
            int s = ((ApiException) e).getStatusCode();
            if (s == 10) return "config"; // falta a credencial «Android» (nome do pacote + SHA-1) na Google Cloud
            if (s == 7) return "network";
            if (s == 16) return "cancelled";
        }
        return "failed";
    }

    // ───────────────────────── atualizações ─────────────────────────

    @PluginMethod
    public void checkUpdate(PluginCall call) {
        io.execute(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(RELEASES).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                c.setRequestProperty("User-Agent", "AuroraVault-Android");
                int code = c.getResponseCode();
                JSObject r = new JSObject();
                r.put("current", currentVersion());
                if (code == 404) {
                    r.put("available", false);
                    call.resolve(r);
                    return;
                }
                if (code != 200) throw new IOException("HTTP " + code);
                JSONObject j = new JSONObject(new String(readAll(c.getInputStream(), 2_000_000), StandardCharsets.UTF_8));
                String ver = j.optString("tag_name", "").replaceFirst("^[vV]", "");
                String url = null;
                JSONArray assets = j.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject a = assets.getJSONObject(i);
                        String u = a.optString("browser_download_url", "");
                        if (a.optString("name", "").endsWith(".apk") && u.startsWith(DL_PREFIX)) url = u;
                    }
                }
                String notes = j.optString("body", "");
                r.put("version", ver);
                r.put("url", url);
                r.put("notes", notes.length() > 1500 ? notes.substring(0, 1500) : notes);
                r.put("available", url != null && cmpVer(ver, currentVersion()) > 0);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Sem ligação ao GitHub", "network", e);
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || !url.startsWith(DL_PREFIX) || !url.endsWith(".apk")) {
            call.reject("Endereço da atualização inválido", "bad");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        if (!pm.canRequestPackageInstalls()) {
            // 1.ª vez: o Android pede autorização para esta app instalar atualizações
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())));
            JSObject r = new JSObject();
            r.put("needsPermission", true);
            call.resolve(r);
            return;
        }
        if (updBusy) {
            call.reject("Já está a descarregar", "busy");
            return;
        }
        updBusy = true;
        updCancel = false;
        updDone = 0;
        updTotal = 0;
        dl.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "updates");
                clearDir(dir);
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("dir");
                File apk = new File(dir, "AuroraVault.apk");
                downloadUpdate(url, apk);
                // confirma antes de abrir o instalador: é mesmo o Aurora Vault, mais recente e assinado pela mesma chave
                String pkg = getContext().getPackageName();
                PackageInfo nw = pm.getPackageArchiveInfo(apk.getPath(), PackageManager.GET_SIGNING_CERTIFICATES);
                PackageInfo cur = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (nw == null || !pkg.equals(nw.packageName)) throw new SecurityException("pacote");
                if (nw.getLongVersionCode() <= cur.getLongVersionCode()) throw new IllegalStateException("antiga");
                if (!sameSigners(cur.signingInfo, nw.signingInfo)) throw new SecurityException("assinatura");
                Uri uri = FileProvider.getUriForFile(getContext(), pkg + ".fileprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().runOnUiThread(() -> {
                    getActivity().startActivity(i);
                    JSObject r = new JSObject();
                    r.put("started", true);
                    call.resolve(r);
                });
            } catch (SecurityException e) {
                call.reject("O ficheiro descarregado não é uma versão oficial do Aurora Vault", "invalid", e);
            } catch (IllegalStateException e) {
                call.reject("Já tens esta versão", "old", e);
            } catch (InterruptedIOException e) {
                if (updCancel) call.reject("Cancelado", "cancelled", e);
                else call.reject("Não foi possível descarregar a atualização", "network", e);
            } catch (Exception e) {
                call.reject("Não foi possível descarregar a atualização", "network", e);
            } finally {
                updBusy = false;
            }
        });
    }

    /** Quanto já foi descarregado da atualização, em bytes (total 0: o servidor não disse o tamanho). */
    @PluginMethod
    public void updState(PluginCall call) {
        JSObject r = new JSObject();
        r.put("active", updBusy);
        r.put("done", updDone);
        r.put("total", updTotal);
        call.resolve(r);
    }

    @PluginMethod
    public void updCancel(PluginCall call) {
        updCancel = true;
        call.resolve();
    }

    private static boolean sameSigners(SigningInfo a, SigningInfo b) {
        if (a == null || b == null) return true; // sem informação: o próprio instalador do Android recusa assinaturas diferentes
        Set<String> x = certs(a.getApkContentsSigners()), y = certs(b.getApkContentsSigners());
        return !x.isEmpty() && x.equals(y);
    }

    private static Set<String> certs(Signature[] sigs) {
        Set<String> s = new HashSet<>();
        if (sigs != null) for (Signature g : sigs) s.add(g.toCharsString());
        return s;
    }

    private void downloadUpdate(String url, File to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("User-Agent", "AuroraVault-Android");
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            updTotal = Math.max(0, c.getContentLengthLong());
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[64 * 1024];
                long total = 0;
                int n;
                while ((n = in.read(buf)) > 0) {
                    if (updCancel) throw new InterruptedIOException("cancelado");
                    total += n;
                    updDone = total;
                    if (total > 300L * 1024 * 1024) throw new IOException("grande demais");
                    out.write(buf, 0, n);
                }
            }
        } finally {
            c.disconnect();
        }
    }

    // ───────────────────────── utilitários ─────────────────────────

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private String currentVersion() {
        try {
            return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    private static KeyStore keyStore() throws Exception {
        KeyStore ks = KeyStore.getInstance(KS);
        ks.load(null);
        return ks;
    }

    private static void deleteAlias(String alias) {
        try {
            keyStore().deleteEntry(alias);
        } catch (Exception ignored) {}
    }

    static int cmpVer(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? parseIntOr0(x[i]) : 0, q = i < y.length ? parseIntOr0(y[i]) : 0;
            if (p != q) return p > q ? 1 : -1;
        }
        return 0;
    }

    private static int parseIntOr0(String s) {
        try {
            return Integer.parseInt(s.replaceAll("\\D", ""));
        } catch (Exception e) {
            return 0;
        }
    }

    private static String safeName(String n) {
        String s = (n == null ? "" : n).replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        if (s.isEmpty() || s.equals(".") || s.equals("..")) s = "ficheiro";
        return s.length() > 120 ? s.substring(s.length() - 120) : s;
    }

    private static String mimeOr(String m) {
        return m == null || m.isEmpty() || !m.matches("[\\w.+-]+/[\\w.+-]+") ? "application/octet-stream" : m;
    }

    private static void clearDir(File dir) {
        File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) //noinspection ResultOfMethodCallIgnored
            f.delete();
    }

    private static byte[] readAll(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16 * 1024];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > max) throw new IOException("resposta grande demais");
        }
        return out.toByteArray();
    }

    private static String b64(byte[] b) {
        return Base64.encodeToString(b, Base64.NO_WRAP);
    }

    private static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }
}
