package pt.ciphervault.auroravault;

import android.Manifest;
import android.accounts.Account;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.PersistableBundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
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
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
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
    private static final String SEAL_ALIAS = "av_seal_v1";
    private static final String BIO_PREFIX = "av_bio_";
    private static final String CHANNEL = "avisos";
    private static final String DRIVE_FILE = "https://www.googleapis.com/auth/drive.file";
    private static final String RELEASES = "https://api.github.com/repos/CipherVault-PT/CipherVault/releases/latest";
    private static final String DL_PREFIX = "https://github.com/CipherVault-PT/CipherVault/releases/download/";
    private static final String DOWNLOADS_SUB = "Aurora Vault";
    private static final SecureRandom RNG = new SecureRandom();

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private ActivityResultLauncher<IntentSenderRequest> driveLauncher;
    private PluginCall driveCall;
    private WebView printView;

    @Override
    public void load() {
        driveLauncher = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::onDriveResult);
        NotificationChannel ch = new NotificationChannel(CHANNEL, getContext().getString(R.string.notif_channel), NotificationManager.IMPORTANCE_DEFAULT);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        NotificationManager nm = getContext().getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(ch);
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
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, sealKey(true));
            byte[] ct = c.doFinal(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
            byte[] iv = c.getIV();
            byte[] out = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(ct, 0, out, iv.length, ct.length);
            JSObject r = new JSObject();
            r.put("sealed", b64(out));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Não foi possível proteger o PIN", "seal", e);
        }
    }

    @PluginMethod
    public void ksOpen(PluginCall call) {
        try {
            byte[] in = Base64.decode(call.getString("sealed", ""), Base64.DEFAULT);
            SecretKey key = sealKey(false);
            if (key == null || in.length < 13) {
                call.reject("Registo do PIN indisponível", "gone");
                return;
            }
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, in, 0, 12));
            JSObject r = new JSObject();
            r.put("data", new String(c.doFinal(in, 12, in.length - 12), StandardCharsets.UTF_8));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Registo do PIN indisponível", "gone");
        }
    }

    private synchronized SecretKey sealKey(boolean create) throws Exception {
        Key k = keyStore().getKey(SEAL_ALIAS, null);
        if (k != null || !create) return (SecretKey) k;
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS);
        kg.init(
            new KeyGenParameterSpec.Builder(SEAL_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return kg.generateKey();
    }

    // ───────────────────────── área de transferência ─────────────────────────

    @PluginMethod
    public void copy(PluginCall call) {
        final String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> {
            ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null) {
                call.reject("Sem área de transferência", "failed");
                return;
            }
            if (text == null || text.isEmpty()) {
                // só apaga se ainda lá estiver o que a app copiou (não estraga o que copiaste noutra app entretanto)
                ClipDescription d = cm.getPrimaryClipDescription();
                if (d == null || "Aurora Vault".contentEquals(d.getLabel() == null ? "" : d.getLabel())) cm.clearPrimaryClip();
                call.resolve();
                return;
            }
            ClipData clip = ClipData.newPlainText("Aurora Vault", text);
            // marcado como sensível: o Android não mostra o conteúdo na pré-visualização nem no teclado
            PersistableBundle extras = new PersistableBundle();
            extras.putBoolean(Build.VERSION.SDK_INT >= 33 ? ClipDescription.EXTRA_IS_SENSITIVE : "android.content.extra.IS_SENSITIVE", true);
            clip.getDescription().setExtras(extras);
            cm.setPrimaryClip(clip);
            call.resolve();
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
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent pi = open == null ? null : PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        // no ecrã bloqueado aparece só «Tens um aviso novo» — o nome do documento/cartão fica escondido
        Notification pub = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_aurora)
            .setContentTitle(ctx.getString(R.string.notif_public_title))
            .setContentText(ctx.getString(R.string.notif_public_text))
            .build();
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_aurora)
            .setColor(0xFFC9A84C)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(pub)
            .setAutoCancel(true);
        if (pi != null) b.setContentIntent(pi);
        try {
            NotificationManagerCompat.from(ctx).notify(tag, 1, b.build());
            call.resolve();
        } catch (SecurityException e) {
            call.reject("Notificações desligadas", "denied");
        }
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
        io.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "updates");
                clearDir(dir);
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("dir");
                File apk = new File(dir, "AuroraVault.apk");
                download(url, apk);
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
            } catch (Exception e) {
                call.reject("Não foi possível descarregar a atualização", "network", e);
            }
        });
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

    private static void download(String url, File to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("User-Agent", "AuroraVault-Android");
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[64 * 1024];
                long total = 0;
                int n;
                while ((n = in.read(buf)) > 0) {
                    total += n;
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
