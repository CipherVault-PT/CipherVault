package pt.ciphervault.auroravault;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.IDN;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * A que conta do cofre corresponde o site ou a app onde se está a preencher. Sem Android: testado na JVM.
 * Proteção contra sites falsos: num browser só conta o domínio verdadeiro da página (paypal.com ≠ paypal.com.evil.io).
 */
final class Domains {

    static final int NONE = 0, APP = 1, SITE = 2, EXACT = 3, LINKED = 4;

    private Domains() {}

    /**
     * Lista pública de sufixos (publicsuffix.org, com a secção de alojamentos partilhados: github.io, myshopify.com…),
     * no APK em assets/public_suffix_list.dat. Sem ela carregada, cada endereço só corresponde a si próprio.
     */
    private static final class Psl {
        final Set<String> rules = new HashSet<>(), wild = new HashSet<>(), except = new HashSet<>();
    }

    private static volatile Psl psl;

    static boolean suffixesLoaded() {
        return psl != null;
    }

    static synchronized void loadSuffixes(InputStream in) throws IOException {
        if (psl != null) return;
        Psl p = new Psl();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty() || line.startsWith("//")) continue;
                int sp = line.indexOf(' ');
                if (sp > 0) line = line.substring(0, sp);
                boolean ex = line.startsWith("!"), wc = line.startsWith("*.");
                if (ex) line = line.substring(1);
                else if (wc) line = line.substring(2);
                try {
                    line = IDN.toASCII(line, IDN.ALLOW_UNASSIGNED).toLowerCase(Locale.ROOT);
                } catch (IllegalArgumentException e) {
                    continue;
                }
                (ex ? p.except : wc ? p.wild : p.rules).add(line);
            }
        }
        if (p.rules.size() < 1000) throw new IOException("lista de sufixos incompleta");
        psl = p;
    }

    /** O sufixo público de um endereço (regra mais longa; exceções e «*.» como na especificação). */
    private static String publicSuffix(Psl p, String[] l) {
        int n = l.length;
        for (int i = 0; i < n; i++) {
            String s = join(l, i);
            if (p.except.contains(s)) return join(l, i + 1);
            if (p.rules.contains(s)) return s;
            if (i + 1 < n && p.wild.contains(join(l, i + 1))) return s;
        }
        return l[n - 1];
    }

    /** Palavras que aparecem em nomes de pacotes de quase todas as apps e não dizem de quem é a app. */
    private static final Set<String> GENERIC = new HashSet<>(Arrays.asList(
        "com", "org", "net", "edu", "gov", "int", "io", "co", "app", "apps", "android", "mobile", "mobi", "client", "prod",
        "release", "beta", "debug", "www", "free", "lite", "pro", "official", "main", "online", "web", "my", "the", "and",
        "pt", "br", "uk", "us", "de", "fr", "es", "it", "nl", "eu", "ao", "mz", "cv", "in", "au", "ca", "jp", "cn", "ru",
        "inc", "ltd", "sa", "ag", "gmbh", "group", "global", "international", "login", "account", "accounts", "conta", "contas"
    ));

    /** Browsers: só nestes o domínio da página é de confiança (noutras apps, uma WebView pode mostrar o site verdadeiro e ler o que se preenche). */
    private static final Set<String> BROWSERS = new HashSet<>(Arrays.asList(
        "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary", "org.chromium.chrome",
        "com.google.android.apps.chrome", "com.sec.android.app.sbrowser", "com.sec.android.app.sbrowser.beta",
        "org.mozilla.firefox", "org.mozilla.firefox_beta", "org.mozilla.fenix", "org.mozilla.fennec_aurora",
        "org.mozilla.focus", "org.mozilla.klar", "com.microsoft.emmx", "com.microsoft.emmx.beta", "com.brave.browser",
        "com.brave.browser_beta", "com.opera.browser", "com.opera.browser.beta", "com.opera.gx", "com.opera.mini.native",
        "com.duckduckgo.mobile.android", "com.vivaldi.browser", "com.kiwibrowser.browser", "app.vanadium.browser",
        "com.ecosia.android", "org.torproject.torbrowser", "com.mi.globalbrowser", "com.huawei.browser",
        "com.yandex.browser", "com.cloudmosa.puffinFree", "mark.via.gp", "org.bromite.bromite", "com.naver.whale"
    ));

    static boolean isBrowser(String pkg) {
        return pkg != null && BROWSERS.contains(pkg);
    }

    /** «https://User@Login.Exemplo.pt:443/x?y» → «login.exemplo.pt»; texto sem endereço → "". */
    static String host(String url) {
        if (url == null) return "";
        String s = url.trim();
        int i = s.indexOf("://");
        if (i >= 0) s = s.substring(i + 3);
        else if (s.startsWith("//")) s = s.substring(2);
        int end = s.length();
        for (char c : new char[] { '/', '?', '#', '\\', ' ' }) {
            int j = s.indexOf(c);
            if (j >= 0 && j < end) end = j;
        }
        s = s.substring(0, end);
        int at = s.lastIndexOf('@');
        if (at >= 0) s = s.substring(at + 1);
        if (s.startsWith("[")) {
            int k = s.indexOf(']');
            return k > 0 ? s.substring(0, k + 1).toLowerCase(Locale.ROOT) : "";
        }
        int colon = s.indexOf(':');
        if (colon >= 0) s = s.substring(0, colon);
        while (s.endsWith(".")) s = s.substring(0, s.length() - 1);
        if (s.isEmpty()) return "";
        try {
            s = IDN.toASCII(s, IDN.ALLOW_UNASSIGNED);
        } catch (IllegalArgumentException e) {
            return "";
        }
        s = s.toLowerCase(Locale.ROOT);
        return s.matches("[a-z0-9-]+(\\.[a-z0-9-]+)+") ? s : ""; // pelo menos um ponto: «localhost», «nota» não são sites
    }

    static boolean isIp(String h) {
        return h.startsWith("[") || h.matches("\\d{1,3}(\\.\\d{1,3}){3}");
    }

    /**
     * O domínio que alguém registou: «contas.cgd.pt» → «cgd.pt»; «a.b.com.pt» → «b.com.pt»; «eu.github.io» → «eu.github.io».
     * Um sufixo público sozinho («github.io», «co.uk») fica como está. Sem a lista carregada: o próprio endereço.
     */
    static String registrable(String h) {
        if (h == null || h.isEmpty() || isIp(h)) return h == null ? "" : h;
        Psl p = psl;
        if (p == null) return h;
        String[] l = h.split("\\.");
        if (l.length < 2) return h;
        String ps = publicSuffix(p, l);
        int psLabels = ps.split("\\.").length;
        return l.length > psLabels ? join(l, l.length - psLabels - 1) : h;
    }

    private static String join(String[] p, int from) {
        StringBuilder b = new StringBuilder();
        for (int i = from; i < p.length; i++) {
            if (b.length() > 0) b.append('.');
            b.append(p[i]);
        }
        return b.toString();
    }

    static String noWww(String h) {
        return h.startsWith("www.") ? h.substring(4) : h;
    }

    /**
     * Num browser, só se preenchem campos da página principal ou de molduras do mesmo site: um iframe de outro
     * domínio (anúncio, widget) não recebe a conta do site onde se está. Numa app (sem domínio), só campos da app.
     */
    static boolean sameFrame(String fieldDomain, String formDomain) {
        if (formDomain == null || formDomain.isEmpty()) return fieldDomain == null || fieldDomain.isEmpty();
        if (fieldDomain == null || fieldDomain.isEmpty()) return false;
        return webMatch(formDomain, fieldDomain) >= SITE;
    }

    /** Lojas de apps em que um nome de pacote não pode ser de outra pessoa (o browser verdadeiro, não uma cópia). */
    private static final Set<String> STORES = new HashSet<>(Arrays.asList(
        "com.android.vending", "com.sec.android.app.samsungapps", "com.huawei.appmarket"
    ));

    /** Um pacote da lista de browsers só conta como browser se veio com o telemóvel ou de uma destas lojas. */
    static boolean trustedSource(boolean systemApp, String installer) {
        return systemApp || (installer != null && STORES.contains(installer));
    }

    /** Conta com o site entryHost numa página de pageHost. */
    static int webMatch(String entryHost, String pageHost) {
        if (entryHost == null || pageHost == null || entryHost.isEmpty() || pageHost.isEmpty()) return NONE;
        if (noWww(entryHost).equals(noWww(pageHost))) return EXACT;
        if (isIp(entryHost) || isIp(pageHost)) return NONE;
        String a = registrable(entryHost);
        return a.contains(".") && a.equals(registrable(pageHost)) ? SITE : NONE;
    }

    /** Sugestão para uma app: «pt.cgd.caixadirecta» ↔ cgd.pt, «com.facebook.katana» ↔ facebook.com ou uma conta chamada «Facebook». */
    static int appMatch(String pkg, String entryHost, String entryName) {
        if (pkg == null || pkg.isEmpty()) return NONE;
        Set<String> toks = new HashSet<>(Arrays.asList(pkg.toLowerCase(Locale.ROOT).split("[._]+")));
        if (entryHost != null && !entryHost.isEmpty() && !isIp(entryHost)) {
            String reg = registrable(entryHost);
            int dot = reg.indexOf('.');
            String label = dot > 0 ? reg.substring(0, dot) : reg;
            if (label.length() >= 3 && !GENERIC.contains(label) && toks.contains(label)) return APP;
        }
        if (entryName != null) {
            for (String w : words(entryName)) {
                if (w.length() >= 4 && !GENERIC.contains(w) && toks.contains(w)) return APP;
            }
        }
        return NONE;
    }

    /** «Caixa Geral — App» → [caixa, geral, app] (sem acentos). */
    static String[] words(String s) {
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
        String[] w = n.split("[^a-z0-9]+");
        return Arrays.stream(w).filter(x -> !x.isEmpty()).toArray(String[]::new);
    }
}
