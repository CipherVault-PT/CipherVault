package pt.ciphervault.auroravault;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Contas do índice do preenchimento automático e a ordem em que aparecem (sugeridas primeiro). Testado na JVM. */
final class Accounts {

    static final class Account {
        final String id, name, user, pw;
        final String[] hosts;
        int level;

        Account(String id, String name, String user, String pw, String[] hosts) {
            this.id = id;
            this.name = name;
            this.user = user;
            this.pw = pw;
            this.hosts = hosts;
        }

        String mainHost() {
            return hosts.length > 0 ? hosts[0] : "";
        }
    }

    private Accounts() {}

    /** {"v":1,"e":[{"i":id,"n":nome,"u":utilizador,"p":password,"h":[sites]}]} */
    static List<Account> parse(String json) throws JSONException {
        JSONArray e = new JSONObject(json).optJSONArray("e");
        List<Account> out = new ArrayList<>();
        if (e == null) return out;
        for (int i = 0; i < e.length(); i++) {
            JSONObject o = e.optJSONObject(i);
            if (o == null) continue;
            JSONArray h = o.optJSONArray("h");
            List<String> hosts = new ArrayList<>();
            if (h != null) {
                for (int j = 0; j < h.length(); j++) {
                    String x = Domains.host(h.optString(j, ""));
                    if (!x.isEmpty() && !hosts.contains(x)) hosts.add(x);
                }
            }
            String user = o.optString("u", ""), pw = o.optString("p", "");
            if (user.isEmpty() && pw.isEmpty() && !o.optBoolean("s", false)) continue;
            out.add(new Account(o.optString("i", ""), o.optString("n", ""), user, pw, hosts.toArray(new String[0])));
        }
        return out;
    }

    /**
     * O mesmo índice sem as passwords ("s": tem password) — para mostrar «Gmail · eu@…» antes da impressão digital.
     * As contas só com password entram na mesma; a password nunca.
     */
    static String names(String json) throws JSONException {
        JSONArray e = new JSONObject(json).optJSONArray("e"), out = new JSONArray();
        for (int i = 0; e != null && i < e.length(); i++) {
            JSONObject o = e.optJSONObject(i);
            if (o == null) continue;
            JSONObject n = new JSONObject().put("i", o.optString("i", "")).put("n", o.optString("n", "")).put("u", o.optString("u", ""));
            if (o.optJSONArray("h") != null) n.put("h", o.optJSONArray("h"));
            if (!o.optString("p", "").isEmpty()) n.put("s", true);
            out.put(n);
        }
        return new JSONObject().put("v", 1).put("e", out).toString();
    }

    /** As contas deste site/app para mostrar logo como sugestão (no máximo max). Um site parecido não mostra nenhuma. */
    static List<Account> direct(List<Account> all, String pkg, String domain, boolean browser, String linkedId, int max) {
        rank(all, pkg, domain, browser, linkedId);
        List<Account> out = new ArrayList<>();
        for (Account a : all) {
            if (a.level == Domains.NONE || out.size() >= max) break;
            out.add(a);
        }
        return out;
    }

    static Account byId(List<Account> all, String id) {
        for (Account a : all) if (a.id.equals(id)) return a;
        return null;
    }

    /** Onde se está a preencher: num browser conta o domínio da página; numa app, o pacote (e o site, só como sugestão). */
    static void rank(List<Account> all, String pkg, String domain, boolean browser, String linkedId) {
        for (Account a : all) {
            int lv = Domains.NONE;
            // num browser só se lembra a escolha de contas sem site guardado (uma conta de outro site nunca passa a «deste»)
            if (linkedId != null && !linkedId.isEmpty() && linkedId.equals(a.id) && (!browser || a.hosts.length == 0)) lv = Domains.LINKED;
            for (String h : a.hosts) {
                if (browser) lv = Math.max(lv, Domains.webMatch(h, domain));
                else {
                    lv = Math.max(lv, Domains.appMatch(pkg, h, a.name));
                    if (Domains.webMatch(h, domain) > Domains.NONE) lv = Math.max(lv, Domains.APP);
                }
            }
            if (!browser && a.hosts.length == 0) lv = Math.max(lv, Domains.appMatch(pkg, "", a.name));
            a.level = lv;
        }
        Collator c = Collator.getInstance(Locale.forLanguageTag("pt-PT"));
        c.setStrength(Collator.PRIMARY);
        Collections.sort(all, (x, y) -> x.level != y.level ? y.level - x.level : c.compare(x.name, y.name));
    }

    /** Lembrar esta escolha? Numa app, sempre; num browser, só para contas sem site guardado. */
    static boolean remember(Account a, boolean browser) {
        return !browser || a.hosts.length == 0;
    }

    /**
     * Chave da associação «este site/esta app → esta conta», lembrada depois de escolheres uma conta. Num browser é o
     * endereço exato (sem «www.»): confirmar uma vez em loja-a.exemplo.com não passa a valer para loja-b.exemplo.com.
     */
    static String linkKey(String pkg, String domain, boolean browser) {
        if (browser) return domain == null || domain.isEmpty() ? "" : "web:" + Domains.noWww(domain);
        return pkg == null || pkg.isEmpty() ? "" : "app:" + pkg;
    }

    static final int GO = 0, ASK_SITE = 1, ASK_HTTP = 2, ASK_APP = 3;

    /**
     * Preencher já, ou perguntar antes? Browser: conta de outro site (site falso?) ou página sem https. App: a primeira
     * vez em cada app (o nome do pacote e o que a app diz ser não provam de quem é); depois fica lembrada (LINKED).
     */
    static int confirm(boolean browser, String domain, String scheme, int level) {
        if (browser) {
            if (domain != null && !domain.isEmpty() && level < Domains.SITE) return ASK_SITE;
            return "http".equals(scheme) ? ASK_HTTP : GO;
        }
        return level == Domains.LINKED ? GO : ASK_APP;
    }

    static boolean matches(Account a, String q) {
        if (q == null || q.isEmpty()) return true;
        String n = norm(q), raw = q.trim().toLowerCase(Locale.ROOT);
        if (!n.isEmpty() && (norm(a.name).contains(n) || norm(a.user).contains(n))) return true;
        if (a.user.toLowerCase(Locale.ROOT).contains(raw)) return true;
        for (String h : a.hosts) if (h.contains(raw)) return true;
        return false;
    }

    private static String norm(String s) {
        return String.join(" ", Domains.words(s == null ? "" : s));
    }
}
