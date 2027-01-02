package pt.ciphervault.auroravault;

import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.Key;
import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.cert.Certificate;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import javax.crypto.Cipher;
import org.json.JSONObject;

/**
 * O que o preenchimento automático guarda no telemóvel:
 * · af_index.bin — as contas (nome, utilizador, password, sites), num envelope que só abre com a impressão digital
 *   (chave RSA no chip, invalidada se registares uma impressão digital nova);
 * · af_names.bin — só nomes, utilizadores e sites (sem passwords), selado com a chave do chip: para as sugestões já
 *   trazerem o nome da conta antes da impressão digital. Desliga-se em Definições → Preenchimento automático;
 * · af_links.bin — «esta app / este site → esta conta», selado com a chave do chip (sem passwords).
 * Tudo em noBackupFilesDir: fica fora de cópias de segurança e transferências para outro telemóvel.
 */
final class AutofillVault {

    static final String ALIAS = "av_af_v1";
    private static final String INDEX = "af_index.bin", LINKS = "af_links.bin", NAMES = "af_names.bin";
    /** Nomes já abertos (o ficheiro só muda quando o cofre muda): a sugestão aparece sem esperar pelo chip. */
    private static List<Accounts.Account> namesCache;
    private static long namesAt;

    private AutofillVault() {}

    private static KeyStore ks() throws Exception {
        KeyStore k = KeyStore.getInstance("AndroidKeyStore");
        k.load(null);
        return k;
    }

    static boolean hasKey() {
        try {
            return ks().containsAlias(ALIAS);
        } catch (Exception e) {
            return false;
        }
    }

    /** «Oferecer para guardar contas novas» (Definições → Preenchimento automático no Aurora Vault). */
    static boolean offerSave(Context c) {
        return c.getSharedPreferences(AuroraNativePlugin.PREFS, Context.MODE_PRIVATE).getBoolean("af_save", true);
    }

    static boolean ready(Context c) {
        return hasKey() && file(c, INDEX).isFile();
    }

    /** Lança exceção se o telemóvel não tiver nenhuma impressão digital registada. */
    static void createKey() throws Exception {
        if (hasKey()) return;
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(2048)
            .setDigests(KeyProperties.DIGEST_SHA256)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true);
        if (Build.VERSION.SDK_INT >= 30) b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        else b.setUserAuthenticationValidityDurationSeconds(-1);
        KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, "AndroidKeyStore");
        g.initialize(b.build());
        g.generateKeyPair();
    }

    /** Reescreve o índice (a app chama isto ao desbloquear e quando o cofre muda). Não precisa da impressão digital. */
    static void write(Context c, String json) throws Exception {
        Certificate cert = ks().getCertificate(ALIAS);
        if (cert == null) throw new IllegalStateException("sem chave");
        // cópia da chave pública fora do chip: cifrar com ela é feito em software, sem pedir autenticação
        PublicKey pub = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(cert.getPublicKey().getEncoded()));
        atomicWrite(file(c, INDEX), Envelope.seal(pub, json.getBytes(StandardCharsets.UTF_8)));
        writeNames(c, json);
        pruneLinks(c, json);
    }

    // ── nomes das contas nas sugestões ──

    /** «Mostrar as contas nas sugestões» (Definições → Preenchimento automático no Aurora Vault). */
    static boolean showNames(Context c) {
        return c.getSharedPreferences(AuroraNativePlugin.PREFS, Context.MODE_PRIVATE).getBoolean("af_names", true);
    }

    static synchronized void setShowNames(Context c, boolean on) {
        c.getSharedPreferences(AuroraNativePlugin.PREFS, Context.MODE_PRIVATE).edit().putBoolean("af_names", on).commit();
        if (!on) {
            forgetNames(c);
            AutofillRecent.clear(); // a conta escolhida há instantes também mostra o nome
        }
    }

    private static synchronized void writeNames(Context c, String json) {
        if (!showNames(c)) {
            forgetNames(c);
            return;
        }
        try {
            atomicWrite(file(c, NAMES), Seal.seal(Accounts.names(json).getBytes(StandardCharsets.UTF_8)));
            namesCache = null;
        } catch (Exception e) {
            forgetNames(c); // sem nomes, a sugestão «Aurora Vault» continua a funcionar como sempre
        }
    }

    private static synchronized void forgetNames(Context c) {
        namesCache = null;
        //noinspection ResultOfMethodCallIgnored
        file(c, NAMES).delete();
    }

    /** Contas sem password, sem ordem (Accounts.direct escolhe). Vazia se estiver desligado ou por preparar. */
    static synchronized List<Accounts.Account> names(Context c) {
        File f = file(c, NAMES);
        if (!f.isFile() || !showNames(c)) return new ArrayList<>();
        if (namesCache == null || namesAt != f.lastModified()) {
            try {
                namesAt = f.lastModified();
                namesCache = Accounts.parse(new String(Seal.open(Files.readAllBytes(f.toPath())), StandardCharsets.UTF_8));
            } catch (Exception e) {
                namesCache = null;
                return new ArrayList<>();
            }
        }
        return new ArrayList<>(namesCache);
    }

    /** Cifra RSA pronta a decifrar — só funciona depois da impressão digital (BiometricPrompt.CryptoObject). */
    static Cipher cipher() throws Exception {
        Key k = ks().getKey(ALIAS, null);
        if (!(k instanceof PrivateKey)) throw new IllegalStateException("sem chave");
        Cipher ci = Cipher.getInstance(Envelope.RSA);
        ci.init(Cipher.DECRYPT_MODE, k, Envelope.OAEP);
        return ci;
    }

    static String read(Context c, Cipher authed) throws Exception {
        return new String(Envelope.open(authed, Files.readAllBytes(file(c, INDEX).toPath())), StandardCharsets.UTF_8);
    }

    static void clear(Context c) {
        AutofillRecent.clear();
        AutofillGen.clear();
        forgetNames(c);
        try {
            ks().deleteEntry(ALIAS);
        } catch (Exception ignored) {}
        //noinspection ResultOfMethodCallIgnored
        file(c, INDEX).delete();
        //noinspection ResultOfMethodCallIgnored
        file(c, LINKS).delete();
    }

    // ── «esta app / este site → esta conta» ──

    static String linked(Context c, String key) {
        if (key == null || key.isEmpty()) return null;
        String id = links(c).optString(key, "");
        return id.isEmpty() ? null : id;
    }

    static void link(Context c, String key, String id) {
        if (key == null || key.isEmpty() || id == null || id.isEmpty()) return;
        try {
            JSONObject o = links(c);
            o.put(key, id);
            saveLinks(c, o);
        } catch (Exception ignored) {}
    }

    private static JSONObject links(Context c) {
        File f = file(c, LINKS);
        if (!f.isFile()) return new JSONObject();
        try {
            return new JSONObject(new String(Seal.open(Files.readAllBytes(f.toPath())), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static void saveLinks(Context c, JSONObject o) throws Exception {
        atomicWrite(file(c, LINKS), Seal.seal(o.toString().getBytes(StandardCharsets.UTF_8)));
    }

    /** Esquece associações a contas que já não existem no cofre. */
    private static void pruneLinks(Context c, String json) {
        try {
            JSONObject o = links(c);
            if (o.length() == 0) return;
            Set<String> ids = new HashSet<>();
            List<Accounts.Account> all = Accounts.parse(json);
            for (Accounts.Account a : all) ids.add(a.id);
            List<String> gone = new ArrayList<>();
            for (Iterator<String> it = o.keys(); it.hasNext();) {
                String k = it.next();
                if (!ids.contains(o.optString(k, ""))) gone.add(k);
            }
            for (String k : gone) o.remove(k);
            if (!gone.isEmpty()) saveLinks(c, o);
        } catch (Exception ignored) {}
    }

    // ── ficheiros ──

    private static File file(Context c, String name) {
        return new File(c.getNoBackupFilesDir(), name);
    }

    static void atomicWrite(File f, byte[] data) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream os = new FileOutputStream(tmp)) {
            os.write(data);
            os.getFD().sync();
        }
        if (!tmp.renameTo(f)) {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
            throw new IOException("rename");
        }
    }
}
