package pt.ciphervault.auroravault;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Contas novas à espera de entrar no cofre («Guardar no Aurora Vault?» → Guardar) e palavras-passe fortes acabadas de
 * escolher (gen: o cofre pergunta antes de as juntar). Cada uma fica num ficheiro
 * cifrado com a chave pública do cofre (InboxCrypto); quando o cofre abre, a app lê-as, junta-as e apaga-as.
 * Máximo 20, e as que ficarem esquecidas mais de 30 dias apagam-se.
 */
final class Inbox {

    private static final String DIR = "af_inbox", PUB = "af_inbox_pub";
    private static final int MAX = 20;
    private static final long TTL = 30L * 24 * 3600_000L;
    private static final SecureRandom RNG = new SecureRandom();

    private Inbox() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(AuroraNativePlugin.PREFS, Context.MODE_PRIVATE);
    }

    static boolean ready(Context c) {
        return prefs(c).getString(PUB, null) != null;
    }

    /** A app entrega a chave pública do cofre aberto (vazia: esquece-a). */
    static void setPub(Context c, String b64) throws GeneralSecurityException {
        if (b64 == null || b64.isEmpty()) {
            prefs(c).edit().remove(PUB).apply();
            return;
        }
        InboxCrypto.publicKey(b64);
        prefs(c).edit().putString(PUB, b64.trim()).apply();
    }

    static synchronized void put(Context c, AutofillForm.Saved s) throws Exception {
        long now = System.currentTimeMillis();
        JSONObject o = new JSONObject()
            .put("user", s.user).put("password", s.password).put("domain", s.domain)
            .put("pkg", s.pkg).put("label", s.label).put("browser", s.browser).put("site", s.site()).put("at", now);
        if (s.gen) o.put("gen", true);
        String env = InboxCrypto.seal(InboxCrypto.publicKey(prefs(c).getString(PUB, "")), o.toString().getBytes(StandardCharsets.UTF_8));
        File d = dir(c);
        if (!d.isDirectory() && !d.mkdirs()) throw new IllegalStateException("pasta");
        prune(d, now, MAX - 1);
        String name = now + "-" + String.format(Locale.ROOT, "%08x", RNG.nextInt()) + ".json";
        AutofillVault.atomicWrite(new File(d, name), env.getBytes(StandardCharsets.UTF_8));
    }

    static synchronized int count(Context c) {
        File[] fs = files(c);
        return fs == null ? 0 : fs.length;
    }

    /** [{name, data}] por ordem de chegada (sem apagar: só depois de a app as ter juntado ao cofre). */
    static synchronized JSONArray take(Context c) {
        JSONArray out = new JSONArray();
        File d = dir(c);
        prune(d, System.currentTimeMillis(), MAX);
        File[] fs = files(c);
        if (fs == null) return out;
        Arrays.sort(fs, (a, b) -> a.getName().compareTo(b.getName()));
        for (File f : fs) {
            try {
                out.put(new JSONObject().put("name", f.getName()).put("data", new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8)));
            } catch (Exception ignored) {}
        }
        return out;
    }

    static synchronized void done(Context c, List<String> names) {
        for (String n : names) {
            if (n != null && n.matches("\\d{10,16}-[0-9a-f]{8}\\.json")) {
                //noinspection ResultOfMethodCallIgnored
                new File(dir(c), n).delete();
            }
        }
    }

    static synchronized void clear(Context c) {
        File[] fs = files(c);
        if (fs != null) for (File f : fs) //noinspection ResultOfMethodCallIgnored
            f.delete();
        prefs(c).edit().remove(PUB).apply();
    }

    private static File dir(Context c) {
        return new File(c.getNoBackupFilesDir(), DIR);
    }

    private static File[] files(Context c) {
        return dir(c).listFiles((dd, n) -> n.endsWith(".json"));
    }

    /** Apaga as que passaram o prazo e, se forem demais, as mais antigas (fica no máximo «keep»). */
    private static void prune(File d, long now, int keep) {
        File[] fs = d.listFiles((dd, n) -> n.endsWith(".json"));
        if (fs == null) return;
        Arrays.sort(fs, (a, b) -> a.getName().compareTo(b.getName()));
        int left = fs.length;
        for (File f : fs) {
            long at;
            try {
                at = Long.parseLong(f.getName().substring(0, f.getName().indexOf('-')));
            } catch (Exception e) {
                at = 0;
            }
            if (now - at > TTL || left > keep) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                left--;
            }
        }
    }
}
