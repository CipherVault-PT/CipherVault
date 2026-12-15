package pt.ciphervault.auroravault;

import java.net.IDN;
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

    /** Sufixos com mais de uma etiqueta (o domínio registável fica com mais uma) e alojamentos em que cada cliente tem o seu subdomínio. */
    private static final Set<String> SUFFIXES = new HashSet<>(Arrays.asList(
        "com.pt", "org.pt", "gov.pt", "edu.pt", "net.pt", "int.pt", "publ.pt", "nome.pt",
        "co.uk", "org.uk", "ac.uk", "gov.uk", "ltd.uk", "plc.uk", "me.uk", "net.uk", "nhs.uk",
        "com.br", "net.br", "org.br", "gov.br", "edu.br", "co.ao", "it.ao", "gov.ao", "co.mz", "gov.mz", "gov.cv",
        "com.au", "net.au", "org.au", "gov.au", "edu.au", "co.nz", "org.nz", "co.za", "org.za", "gov.za",
        "co.jp", "ne.jp", "or.jp", "ac.jp", "go.jp", "co.kr", "or.kr", "co.in", "net.in", "org.in", "gov.in", "co.il", "co.id",
        "com.mx", "com.ar", "com.co", "com.es", "nom.es", "org.es", "gob.es", "com.tr", "com.cn", "com.hk", "com.sg", "com.tw",
        "com.my", "com.ph", "com.ua", "com.pl", "com.ve", "com.pe", "com.ec", "com.uy", "com.py", "com.bo", "com.gt", "com.do",
        "github.io", "gitlab.io", "blogspot.com", "herokuapp.com", "netlify.app", "vercel.app", "pages.dev", "workers.dev",
        "web.app", "firebaseapp.com", "appspot.com", "azurewebsites.net", "cloudfront.net", "s3.amazonaws.com",
        "wordpress.com", "wixsite.com", "weebly.com", "glitch.me", "onrender.com", "fly.dev", "repl.co", "ngrok.io",
        "ngrok-free.app", "sharepoint.com", "myshopify.com", "translate.goog", "duckdns.org", "no-ip.org", "ddns.net"
    ));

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

    /** O domínio que alguém registou: «contas.cgd.pt» → «cgd.pt»; «a.b.com.pt» → «b.com.pt»; «eu.github.io» → «eu.github.io». */
    static String registrable(String h) {
        if (h == null || h.isEmpty() || isIp(h)) return h == null ? "" : h;
        String[] p = h.split("\\.");
        int n = p.length;
        if (n < 2) return h;
        for (int k = Math.min(3, n); k >= 2; k--) {
            if (SUFFIXES.contains(join(p, n - k))) return n > k ? join(p, n - k - 1) : h;
        }
        return join(p, n - 2);
    }

    private static String join(String[] p, int from) {
        StringBuilder b = new StringBuilder();
        for (int i = from; i < p.length; i++) {
            if (b.length() > 0) b.append('.');
            b.append(p[i]);
        }
        return b.toString();
    }

    private static String noWww(String h) {
        return h.startsWith("www.") ? h.substring(4) : h;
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
