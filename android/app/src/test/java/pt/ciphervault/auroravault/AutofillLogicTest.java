package pt.ciphervault.auroravault;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.util.HashSet;
import java.util.Set;
import java.util.Arrays;
import java.util.List;
import javax.crypto.Cipher;
import org.junit.BeforeClass;
import org.junit.Test;

/** Preenchimento automático: domínios, campos, ordem das contas e envelope cifrado (sem Android). */
public class AutofillLogicTest {

    /** A mesma lista pública de sufixos que vai no APK (o Gradle corre os testes a partir de android/app). */
    @BeforeClass
    public static void sufixos() throws Exception {
        try (java.io.InputStream in = new java.io.FileInputStream("src/main/assets/public_suffix_list.dat")) {
            Domains.loadSuffixes(in);
        }
        assertTrue(Domains.suffixesLoaded());
    }

    // ── domínios ──

    @Test
    public void hostNormaliza() {
        assertEquals("login.exemplo.pt", Domains.host("https://User:x@Login.Exemplo.pt:443/a?b#c"));
        assertEquals("cgd.pt", Domains.host("cgd.pt/particulares"));
        assertEquals("cgd.pt", Domains.host("  //cgd.pt.  "));
        assertEquals("xn--cmara-3qa.pt", Domains.host("https://câmara.pt"));
        assertEquals("", Domains.host("não é um endereço"));
        assertEquals("", Domains.host(null));
        assertEquals("192.168.1.1", Domains.host("http://192.168.1.1:8080/"));
    }

    @Test
    public void dominioRegistavel() {
        assertEquals("cgd.pt", Domains.registrable("contas.cgd.pt"));
        assertEquals("loja.com.pt", Domains.registrable("www.loja.com.pt"));
        assertEquals("bbc.co.uk", Domains.registrable("news.bbc.co.uk"));
        assertEquals("eu.github.io", Domains.registrable("eu.github.io"));
        assertEquals("github.io", Domains.registrable("github.io"));
        assertEquals("10.0.0.1", Domains.registrable("10.0.0.1"));
    }

    @Test
    public void listaPublicaDeSufixos() {
        // alojamentos partilhados que a lista feita à mão não tinha: cada cliente é um site à parte
        assertEquals(Domains.NONE, Domains.webMatch("loja-a.myshopify.com", "loja-b.myshopify.com"));
        assertEquals(Domains.NONE, Domains.webMatch("eu.blogspot.com", "outro.blogspot.com"));
        assertEquals(Domains.NONE, Domains.webMatch("eu.pages.dev", "atacante.pages.dev"));
        assertEquals(Domains.SITE, Domains.webMatch("loja-a.myshopify.com", "admin.loja-a.myshopify.com"));
        // regras com «*» e exceções
        assertEquals("www.ck", Domains.registrable("www.ck"));
        assertEquals("a.b.ck", Domains.registrable("x.a.b.ck"));
        // sufixos com acentos (a lista tem-nos em Unicode; os endereços chegam em punycode)
        assertEquals(Domains.host("https://exemplo.公司.cn"), Domains.registrable(Domains.host("https://www.exemplo.公司.cn").substring(4)));
        assertEquals(Domains.SITE, Domains.webMatch("exemplo.com.pt", "login.exemplo.com.pt"));
        assertEquals(Domains.NONE, Domains.webMatch("pt", "x.pt"));
    }

    @Test
    public void camposSoDaPaginaPrincipal() {
        assertTrue(Domains.sameFrame("paypal.com", "paypal.com"));
        assertTrue(Domains.sameFrame("login.paypal.com", "www.paypal.com"));      // moldura do mesmo site
        assertFalse(Domains.sameFrame("anuncios.exemplo.net", "paypal.com"));     // iframe de outro domínio
        assertFalse(Domains.sameFrame("loja-b.myshopify.com", "loja-a.myshopify.com"));
        assertFalse(Domains.sameFrame("", "paypal.com"));                         // fora da página (barra do browser)
        assertTrue(Domains.sameFrame("", ""));                                    // app sem páginas web
    }

    @Test
    public void browserVerdadeiro() {
        assertTrue(Domains.trustedSource(true, null));                            // veio com o telemóvel
        assertTrue(Domains.trustedSource(false, "com.android.vending"));          // Play Store
        assertTrue(Domains.trustedSource(false, "com.sec.android.app.samsungapps"));
        assertFalse(Domains.trustedSource(false, "com.google.android.packageinstaller")); // APK instalado à mão
        assertFalse(Domains.trustedSource(false, null));
        assertFalse(Domains.trustedSource(false, "com.app.qualquer"));
    }

    @Test
    public void quandoPerguntarAntesDePreencher() {
        assertEquals(Accounts.GO, Accounts.confirm(true, "paypal.com", "https", Domains.EXACT));
        assertEquals(Accounts.GO, Accounts.confirm(true, "login.paypal.com", "https", Domains.SITE));
        assertEquals(Accounts.ASK_SITE, Accounts.confirm(true, "paypal.com.evil.io", "https", Domains.NONE));
        assertEquals(Accounts.GO, Accounts.confirm(true, "x.pt", "https", Domains.LINKED));      // conta sem site já confirmada neste endereço
        assertEquals(Accounts.ASK_HTTP, Accounts.confirm(true, "paypal.com", "http", Domains.EXACT));
        assertEquals(Accounts.ASK_APP, Accounts.confirm(false, "", "", Domains.APP));    // sugestão pelo nome do pacote
        assertEquals(Accounts.ASK_APP, Accounts.confirm(false, "paypal.com", "https", Domains.APP)); // a app diz ser do site
        assertEquals(Accounts.GO, Accounts.confirm(false, "", "", Domains.LINKED));     // já confirmada nesta app
    }


    @Test
    public void sitesFalsosNaoCorrespondem() {
        assertEquals(Domains.EXACT, Domains.webMatch("paypal.com", "www.paypal.com"));
        assertEquals(Domains.SITE, Domains.webMatch("paypal.com", "login.paypal.com"));
        assertEquals(Domains.NONE, Domains.webMatch("paypal.com", "paypal.com.evil.io"));
        assertEquals(Domains.NONE, Domains.webMatch("paypal.com", "paypa1.com"));
        assertEquals(Domains.NONE, Domains.webMatch("eu.github.io", "atacante.github.io"));
        assertEquals(Domains.NONE, Domains.webMatch("loja.com.pt", "outra.com.pt"));
        assertEquals(Domains.NONE, Domains.webMatch("192.168.1.1", "192.168.1.2"));
        assertEquals(Domains.NONE, Domains.webMatch("", "x.pt"));
    }

    @Test
    public void appsPorPacote() {
        assertEquals(Domains.APP, Domains.appMatch("pt.cgd.caixadirecta", "cgd.pt", "CGD"));
        assertEquals(Domains.APP, Domains.appMatch("com.facebook.katana", "", "Facebook"));
        assertEquals(Domains.APP, Domains.appMatch("com.netflix.mediaclient", "www.netflix.com", "Filmes"));
        assertEquals(Domains.NONE, Domains.appMatch("com.android.chrome", "google.com", "Google"));
        assertEquals(Domains.NONE, Domains.appMatch("com.app.mobile", "app.com", "App"));
        assertEquals(Domains.NONE, Domains.appMatch("", "cgd.pt", "CGD"));
        assertTrue(Domains.isBrowser("com.android.chrome"));
        assertTrue(Domains.isBrowser("com.sec.android.app.sbrowser"));
        assertFalse(Domains.isBrowser("com.facebook.katana"));
    }

    // ── campos ──

    private static FieldRules.In web(String type, String name, String ac) {
        FieldRules.In f = new FieldRules.In();
        f.tag = "input";
        f.type = type;
        f.name = name;
        f.autocomplete = ac;
        return f;
    }

    private static FieldRules.In app(int inputType, String idEntry, String hint, String... hints) {
        FieldRules.In f = new FieldRules.In();
        f.inputType = inputType;
        f.idEntry = idEntry;
        f.hint = hint;
        f.hints = hints.length > 0 ? hints : null;
        return f;
    }

    @Test
    public void camposWeb() {
        assertEquals(FieldRules.PASS, FieldRules.classify(web("password", "pw", "current-password")));
        assertEquals(FieldRules.NEW_PASS, FieldRules.classify(web("password", "pw", "new-password")));
        assertEquals(FieldRules.NEW_PASS, FieldRules.classify(web("password", "confirmar_password", null)));
        assertEquals(FieldRules.USER, FieldRules.classify(web("email", "x", null)));
        assertEquals(FieldRules.USER, FieldRules.classify(web("text", "x", "username")));
        assertEquals(FieldRules.USER, FieldRules.classify(web("text", "utilizador", null)));
        assertEquals(FieldRules.NONE, FieldRules.classify(web("text", "q", null)));
        assertEquals(FieldRules.NONE, FieldRules.classify(web("text", "codigo_sms", "one-time-code")));
        assertEquals(FieldRules.NONE, FieldRules.classify(web("hidden", "user", null)));
        assertEquals(FieldRules.NONE, FieldRules.classify(web("checkbox", "lembrar", null)));
        assertEquals(FieldRules.TEXT, FieldRules.classify(web("text", "campo1", null)));
        assertEquals(FieldRules.PASS, FieldRules.classify(web("text", "pw", "current-password")));
        FieldRules.In ta = web("text", "user", null);
        ta.tag = "textarea";
        assertEquals(FieldRules.NONE, FieldRules.classify(ta));
    }

    @Test
    public void camposApps() {
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0x81, "password", null)));
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0xe1, "pw", null)));
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0x12, "pin", null)));
        assertEquals(FieldRules.NEW_PASS, FieldRules.classify(app(0x81, "new_password", null)));
        assertEquals(FieldRules.USER, FieldRules.classify(app(0x21, "x", null)));
        assertEquals(FieldRules.USER, FieldRules.classify(app(0x01, "login_input", "Nome de utilizador")));
        assertEquals(FieldRules.TEXT, FieldRules.classify(app(0x01, "campo", null)));
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x01, "search_src_text", "Pesquisar")));
        assertEquals(FieldRules.TEXT, FieldRules.classify(app(0x91, "codigo", "Código")));
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0x91, "senha", null)));
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x02, "valor", null)));
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0x01, "x", null, "password")));
        assertEquals(FieldRules.USER, FieldRules.classify(app(0x01, "x", null, "emailAddress")));
        assertEquals(FieldRules.NEW_PASS, FieldRules.classify(app(0x81, "x", null, "newPassword")));
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x01, "x", null, "smsOTPCode")));
        // modo de compatibilidade (Samsung Internet): o Android marca só «password» (sem a classe) ou nada
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0x80, null, "Palavra-passe")));
        assertEquals(FieldRules.PASS, FieldRules.classify(app(0x00, null, "Palavra-passe")));
        assertEquals(FieldRules.USER, FieldRules.classify(app(0x00, null, "Nome de utilizador")));
        assertEquals(FieldRules.TEXT, FieldRules.classify(app(0x00, null, null)));
        assertEquals(FieldRules.NEW_PASS, FieldRules.classify(app(0x80, null, "Confirmar palavra-passe")));
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x10, "location_bar_edit_text", null)));
        // modo de compatibilidade (Samsung Internet): a barra de endereço nunca é escolhida como «utilizador»
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x11, "location_bar_edit_text", "Pesquisar ou escrever URL")));
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x01, "url_bar", null)));
        assertEquals(FieldRules.NONE, FieldRules.classify(app(0x01, "omnibox_text", null)));
    }

    @Test
    public void escolheUtilizadorAntesDaPassword() {
        int T = FieldRules.TEXT, P = FieldRules.PASS, N = FieldRules.NONE, U = FieldRules.USER, NP = FieldRules.NEW_PASS;
        List<List<Integer>> r = FieldRules.pick(new int[] { T, T, N, P });
        assertEquals(Arrays.asList(1), r.get(0));
        assertEquals(Arrays.asList(3), r.get(1));
        r = FieldRules.pick(new int[] { U, T, P });
        assertEquals(Arrays.asList(0), r.get(0));
        r = FieldRules.pick(new int[] { T, NP, NP });
        assertEquals(Arrays.asList(0), r.get(0));
        assertEquals(Arrays.asList(1, 2), r.get(2));
        // barra de endereço (NONE) antes de uma página só com password: não há utilizador
        r = FieldRules.pick(new int[] { N, P });
        assertTrue(r.get(0).isEmpty());
        r = FieldRules.pick(new int[] { P });
        assertTrue(r.get(0).isEmpty());
        r = FieldRules.pick(new int[] { T, T });
        assertTrue(r.get(0).isEmpty() && r.get(1).isEmpty());
    }

    /** Campos de password de uma página, por nome (null no autocomplete: o site não diz nada, que é o costume). */
    private static List<List<Integer>> page(String... names) {
        int[] k = new int[names.length];
        for (int i = 0; i < k.length; i++) {
            boolean user = names[i].startsWith("@");
            String n = user ? names[i].substring(1) : names[i];
            k[i] = FieldRules.kind(web(user ? "text" : "password", n, null));
        }
        return FieldRules.pick(k);
    }

    private static void fields(List<List<Integer>> r, List<Integer> user, List<Integer> pass, List<Integer> neu) {
        assertEquals(user, r.get(0));
        assertEquals(pass, r.get(1));
        assertEquals(neu, r.get(2));
    }

    private static List<Integer> l(Integer... x) {
        return Arrays.asList(x);
    }

    @Test
    public void redefinirAPassword() {
        // «password» + «confirmar»: as duas são a nova (até à v13.21 a sugestão só enchia a segunda)
        fields(page("password", "password_confirmation"), l(), l(), l(0, 1));
        fields(page("password", "confirm_password"), l(), l(), l(0, 1));
        fields(page("password1", "password2"), l(), l(), l(0, 1));
        fields(page("pwd", "repassword"), l(), l(), l(0, 1));
        fields(page("palavra_passe", "repetir_palavra_passe"), l(), l(), l(0, 1));
        // o site não dá pista nenhuma: duas seguidas são a nova e a repetição
        fields(page("campo_a", "campo_b"), l(), l(), l(0, 1));
        // registo: utilizador, nova e repetição
        fields(page("@email", "password", "password_again"), l(0), l(), l(1, 2));
    }

    @Test
    public void mudarAPasswordComAAtual() {
        fields(page("password", "new_password", "confirm_password"), l(), l(0), l(1, 2));
        fields(page("current_password", "password", "password_confirmation"), l(), l(0), l(1, 2));
        fields(page("password_atual", "campo_b", "campo_c"), l(), l(0), l(1, 2));
        fields(page("campo_a", "campo_b", "campo_c"), l(), l(0), l(1, 2));
        fields(page("password_atual", "campo_b"), l(), l(0), l(1));
        fields(page("password", "new_password"), l(), l(0), l(1));
    }

    @Test
    public void entradaNormalFicaIgual() {
        fields(page("@username", "password"), l(0), l(1), l());
        fields(page("password"), l(), l(0), l());
        fields(page("secure password"), l(), l(0), l());
        // «confirma a tua password para continuar»: é a de sempre
        fields(page("confirm_password"), l(), l(0), l());
        // entrada e registo na mesma página: a entrada continua a preencher
        fields(page("@username", "password", "@email", "reg_password"), l(0, 2), l(1, 3), l());
        fields(page("@username", "password", "@email", "password", "confirm"), l(0, 2), l(1), l(3, 4));
        // teclado de código, uma casa por algarismo (bancos): não se enche com a password inteira
        FieldRules.In box = web("password", "pos3", null);
        box.maxLen = 1;
        assertEquals(FieldRules.NONE, FieldRules.kind(box));
        box.maxLen = 20;
        assertEquals(FieldRules.PASS, FieldRules.kind(box));
        fields(FieldRules.pick(new int[] { FieldRules.PASS, FieldRules.PASS, FieldRules.PASS, FieldRules.PASS }), l(), l(0, 1, 2, 3), l());
    }

    // ── palavra-passe forte sugerida ──

    @Test
    public void sugestaoForteNaoMudaAMeio() {
        AutofillGen.clear();
        int[] n = { 0 };
        java.util.function.Supplier<String> make = () -> "forte-" + (++n[0]);
        String k = "com.android.chrome|loja.pt", outro = "com.android.chrome|outra.pt";
        assertEquals("forte-1", AutofillGen.suggest(k, 1000, make));
        assertEquals("forte-1", AutofillGen.suggest(k, 5000, make)); // o campo «confirmar» apareceu depois: a mesma
        assertEquals(null, AutofillGen.recent(k, 6000));             // ainda não foi escolhida: não aparece na entrada
        AutofillGen.chosen();
        assertEquals("forte-1", AutofillGen.recent(k, 6000));
        assertEquals(null, AutofillGen.recent(outro, 6000));
        assertEquals(null, AutofillGen.recent(k, 5000 + AutofillGen.TTL + 1));
        assertEquals("forte-2", AutofillGen.suggest(k, 9_000_000, make));
        assertEquals("forte-3", AutofillGen.suggest(outro, 9_000_001, make));
        assertEquals("forte-4", AutofillGen.suggest("", 9_000_002, make)); // sem saber onde: nunca repete
        assertEquals("forte-5", AutofillGen.suggest("com.android.chrome|", 9_000_003, make));
        AutofillGen.clear();
    }

    @Test
    public void escolherAPalavraPasseForteEASugerida() {
        AutofillGen.clear();
        int[] n = { 0 };
        java.util.function.Supplier<String> make = () -> "forte-" + (++n[0]);
        String k = "pt.seguroteste|", app = "pt.seguroteste";
        AutofillGen.suggest(app, 1000, make);
        assertEquals("forte-1", AutofillGen.use(app, 2000, make));   // a que estava no ecrã, não outra
        assertEquals("forte-1", AutofillGen.recent(app, 3000));      // já guardada: preenche logo e aparece ao entrar
        // passou o prazo entre a sugestão e o toque: é uma nova, e fica marcada como escolhida
        assertEquals("forte-2", AutofillGen.use(app, 2001 + AutofillGen.TTL, make));
        assertEquals("forte-2", AutofillGen.recent(app, 2002 + AutofillGen.TTL));
        // sem saber o sítio não se marca nada (senão aparecia noutro site)
        assertEquals("forte-3", AutofillGen.use(k, 2003 + AutofillGen.TTL, make));
        assertEquals(null, AutofillGen.recent(k, 2004 + AutofillGen.TTL));
        AutofillGen.clear();
    }

    // ── área de transferência ──

    @Test
    public void soApagaOQueEDoAuroraVault() {
        assertEquals(Clip.CLEAR, Clip.decide(true, true, "Aurora Vault"));
        assertEquals(Clip.CLEAR, Clip.decide(false, true, "Aurora Vault"));
        assertEquals(Clip.KEEP, Clip.decide(true, true, "texto"));
        assertEquals(Clip.KEEP, Clip.decide(true, true, null));
        assertEquals(Clip.KEEP, Clip.decide(true, false, null)); // à frente e vazia
        // em segundo plano o Android não diz o que lá está: pode ser o que copiaste noutra app — nunca apaga às cegas
        assertEquals(Clip.WAIT, Clip.decide(false, false, null));
    }

    // ── contas nas sugestões, antes da impressão digital ──

    @Test
    public void nomesSemPasswords() throws Exception {
        String idx = "{\"v\":1,\"e\":[{\"i\":\"a\",\"n\":\"PayPal\",\"u\":\"eu@x.pt\",\"p\":\"SEGREDO-1\",\"h\":[\"paypal.com\"]},"
            + "{\"i\":\"b\",\"n\":\"PayPal loja\",\"u\":\"\",\"p\":\"SEGREDO-2\",\"h\":[\"paypal.com\"]},"
            + "{\"i\":\"c\",\"n\":\"Vazia\",\"u\":\"\",\"p\":\"\",\"h\":[]},"
            + "{\"i\":\"d\",\"n\":\"Caixa\",\"u\":\"123\",\"p\":\"SEGREDO-3\",\"h\":[\"cgd.pt\"]}]}";
        String names = Accounts.names(idx);
        assertFalse(names.contains("SEGREDO"));
        List<Accounts.Account> all = Accounts.parse(names);
        assertEquals(3, all.size()); // a que só tem password também aparece; a vazia não
        for (Accounts.Account a : all) assertEquals("", a.pw);
        List<Accounts.Account> d = Accounts.direct(all, "com.android.chrome", "www.paypal.com", true, null, 3);
        assertEquals(2, d.size());
        assertEquals("a", d.get(0).id);
        assertEquals(1, Accounts.direct(all, "com.android.chrome", "www.paypal.com", true, null, 1).size());
        // site falso: nenhuma conta aparece
        assertTrue(Accounts.direct(all, "com.android.chrome", "paypal.com.evil.io", true, null, 3).isEmpty());
        assertTrue(Accounts.direct(all, "com.android.chrome", "", true, null, 3).isEmpty());
        // app: a associada primeiro
        assertEquals("d", Accounts.direct(all, "com.exemplo.app", "", false, "d", 3).get(0).id);
        assertEquals("d", Accounts.byId(all, "d").id);
        assertEquals(null, Accounts.byId(all, "nao-existe"));
    }

    // ── contas ──

    private static final String IDX = "{\"v\":1,\"e\":["
        + "{\"i\":\"a\",\"n\":\"PayPal\",\"u\":\"eu@x.pt\",\"p\":\"1\",\"h\":[\"https://www.paypal.com/signin\"]},"
        + "{\"i\":\"b\",\"n\":\"Caixa\",\"u\":\"123\",\"p\":\"2\",\"h\":[\"cgd.pt\"]},"
        + "{\"i\":\"c\",\"n\":\"Facebook\",\"u\":\"eu\",\"p\":\"3\",\"h\":[]},"
        + "{\"i\":\"d\",\"n\":\"Vazia\",\"u\":\"\",\"p\":\"\",\"h\":[]},"
        + "{\"i\":\"e\",\"n\":\"Ábaco\",\"u\":\"z\",\"p\":\"4\",\"h\":[\"abaco.pt\"]}]}";

    @Test
    public void ordemDasContas() throws Exception {
        List<Accounts.Account> l = Accounts.parse(IDX);
        assertEquals(4, l.size());
        Accounts.rank(l, "com.android.chrome", "www.paypal.com", true, null);
        assertEquals("a", l.get(0).id);
        assertEquals(Domains.EXACT, l.get(0).level);
        assertEquals("e", l.get(1).id); // «Ábaco» antes de «Caixa», sem contar com o acento
        Accounts.rank(l, "com.android.chrome", "paypal.com.evil.io", true, null);
        for (Accounts.Account a : l) assertEquals(Domains.NONE, a.level);
        Accounts.rank(l, "pt.cgd.caixadirecta", "", false, null);
        assertEquals("b", l.get(0).id);
        Accounts.rank(l, "com.facebook.katana", "", false, null);
        assertEquals("c", l.get(0).id);
        Accounts.rank(l, "com.exemplo.app", "", false, "e");
        assertEquals("e", l.get(0).id);
        assertEquals(Domains.LINKED, l.get(0).level);
        // num browser, uma escolha lembrada de uma conta com site (outro) não a torna «deste site» (site falso confirmado uma vez)
        Accounts.rank(l, "com.android.chrome", "paypa1.com", true, "a");
        for (Accounts.Account a : l) assertEquals(Domains.NONE, a.level);
        Accounts.rank(l, "com.android.chrome", "outro.pt", true, "c"); // «Facebook» não tem site guardado: lembra
        assertEquals("c", l.get(0).id);
        assertEquals(Domains.LINKED, l.get(0).level);
        assertFalse(Accounts.remember(Accounts.parse(IDX).get(0), true));
        assertTrue(Accounts.remember(Accounts.parse(IDX).get(0), false));
        // numa app (não browser) o site de uma WebView é só uma sugestão, nunca «o site certo»
        Accounts.rank(l, "com.exemplo.app", "paypal.com", false, null);
        assertEquals(Domains.APP, l.get(0).level);
    }

    @Test
    public void associacoesEPesquisa() throws Exception {
        // endereço exato: confirmar em login.paypal.com não vale para outro subdomínio
        assertEquals("web:login.paypal.com", Accounts.linkKey("com.android.chrome", "login.paypal.com", true));
        assertEquals("web:paypal.com", Accounts.linkKey("com.android.chrome", "www.paypal.com", true));
        assertEquals("app:pt.cgd.caixadirecta", Accounts.linkKey("pt.cgd.caixadirecta", "x.pt", false));
        assertEquals("", Accounts.linkKey("com.android.chrome", "", true));
        List<Accounts.Account> l = Accounts.parse(IDX);
        Accounts.Account pp = l.get(0);
        assertTrue(Accounts.matches(pp, "payp"));
        assertTrue(Accounts.matches(pp, "eu@x"));
        assertTrue(Accounts.matches(pp, "paypal.com"));
        assertFalse(Accounts.matches(pp, "caixa"));
        assertTrue(Accounts.matches(l.get(3), "abaco"));
    }

    // ── envelope ──

    private static Cipher rsaDecrypt(KeyPair kp) throws Exception {
        Cipher c = Cipher.getInstance(Envelope.RSA);
        c.init(Cipher.DECRYPT_MODE, kp.getPrivate(), Envelope.OAEP);
        return c;
    }

    @Test
    public void envelopeIdaEVolta() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        KeyPair kp = g.generateKeyPair();
        byte[] msg = "{\"v\":1,\"e\":[]} — çãõ".getBytes(StandardCharsets.UTF_8);
        byte[] env = Envelope.seal(kp.getPublic(), msg);
        assertEquals(1, env[0]);
        assertEquals(256, Envelope.wrappedKey(env).length);
        assertArrayEquals(msg, Envelope.open(rsaDecrypt(kp), env));
        // cada envelope tem chave e iv novos
        assertFalse(Arrays.equals(env, Envelope.seal(kp.getPublic(), msg)));
        // alterado → recusado
        byte[] bad = env.clone();
        bad[bad.length - 1] ^= 1;
        assertThrows(Exception.class, () -> Envelope.open(rsaDecrypt(kp), bad));
        byte[] v2 = env.clone();
        v2[0] = 2;
        assertThrows(Exception.class, () -> Envelope.open(rsaDecrypt(kp), v2));
        // outra chave → recusado
        KeyPair outra = g.generateKeyPair();
        assertThrows(Exception.class, () -> Envelope.open(rsaDecrypt(outra), env));
    }

    // ── password forte ──

    @Test
    public void passwordForte() {
        SecureRandom r = new SecureRandom();
        Set<String> vistas = new HashSet<>();
        for (int n = 0; n < 200; n++) {
            String p = Passwords.generate(r, 20);
            assertEquals(20, p.length());
            assertTrue(p.chars().anyMatch(c -> Passwords.LOWER.indexOf(c) >= 0));
            assertTrue(p.chars().anyMatch(c -> Passwords.UPPER.indexOf(c) >= 0));
            assertTrue(p.chars().anyMatch(c -> Passwords.DIGITS.indexOf(c) >= 0));
            assertTrue(p.chars().anyMatch(c -> Passwords.SYMBOLS.indexOf(c) >= 0));
            assertFalse(p.matches(".*[lI1O0].*"));
            vistas.add(p);
        }
        assertEquals(200, vistas.size());
        assertEquals(8, Passwords.generate(r, 3).length());
    }

    // ── conta escolhida há instantes (o browser perdeu o preenchimento) ──

    @Test
    public void contaEscolhidaHaInstantes() throws Exception {
        AutofillRecent.clear();
        Accounts.Account a = Accounts.parse(IDX).get(0);
        String k = AutofillRecent.key("com.android.chrome", "login.paypal.com", true);
        assertEquals("com.android.chrome|login.paypal.com", k);
        AutofillRecent.put(k, a, 1000);
        assertEquals(a, AutofillRecent.get(AutofillRecent.key("com.android.chrome", "login.paypal.com", true), 1000 + 60_000));
        // v13.9: só o mesmo endereço (sem «www.»): outro subdomínio, outro site, outro browser ou outra app — nada
        assertEquals("com.android.chrome|paypal.com", AutofillRecent.key("com.android.chrome", "www.paypal.com", true));
        assertEquals(null, AutofillRecent.get(AutofillRecent.key("com.android.chrome", "www.paypal.com", true), 2000));
        assertEquals(null, AutofillRecent.get(AutofillRecent.key("com.android.chrome", "paypal.com.evil.io", true), 2000));
        assertEquals(null, AutofillRecent.get(AutofillRecent.key("com.sec.android.app.sbrowser", "login.paypal.com", true), 2000));
        // um «browser» que não passou a verificação conta como app: a chave é só o pacote
        assertEquals("com.android.chrome", AutofillRecent.key("com.android.chrome", "login.paypal.com", false));
        // passado o prazo, esquece
        assertEquals(null, AutofillRecent.get(k, 1000 + AutofillRecent.TTL + 1));
        assertEquals(null, AutofillRecent.get(k, 1000));
        // numa app conta o pacote; num browser sem domínio não se guarda
        AutofillRecent.put(AutofillRecent.key("pt.cgd.caixadirecta", "", false), a, 5000);
        assertEquals(a, AutofillRecent.get("pt.cgd.caixadirecta", 5001));
        AutofillRecent.clear();
        assertEquals(null, AutofillRecent.get("pt.cgd.caixadirecta", 5002));
        AutofillRecent.put(AutofillRecent.key("com.android.chrome", "", true), a, 6000);
        assertEquals(null, AutofillRecent.get("com.android.chrome|", 6001));
    }

    // ── caixa de entrada (contas novas cifradas para o cofre) ──

    @Test
    public void caixaDeEntrada() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        KeyPair kp = g.generateKeyPair();
        String spki = java.util.Base64.getEncoder().encodeToString(kp.getPublic().getEncoded());
        String env = InboxCrypto.seal(InboxCrypto.publicKey(spki), "{\"user\":\"eu\"}".getBytes(StandardCharsets.UTF_8));
        org.json.JSONObject o = new org.json.JSONObject(env);
        assertEquals(1, o.getInt("v"));
        java.util.Base64.Decoder d = java.util.Base64.getDecoder();
        Cipher rsa = Cipher.getInstance(InboxCrypto.RSA);
        rsa.init(Cipher.DECRYPT_MODE, kp.getPrivate(), InboxCrypto.OAEP);
        byte[] k = rsa.doFinal(d.decode(o.getString("k")));
        assertEquals(32, k.length);
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new javax.crypto.spec.SecretKeySpec(k, "AES"), new javax.crypto.spec.GCMParameterSpec(128, d.decode(o.getString("iv"))));
        aes.updateAAD(InboxCrypto.AAD);
        assertEquals("{\"user\":\"eu\"}", new String(aes.doFinal(d.decode(o.getString("d"))), StandardCharsets.UTF_8));
        // chaves que não servem
        KeyPairGenerator small = KeyPairGenerator.getInstance("RSA");
        small.initialize(1024);
        String curta = java.util.Base64.getEncoder().encodeToString(small.generateKeyPair().getPublic().getEncoded());
        assertThrows(Exception.class, () -> InboxCrypto.publicKey(curta));
        assertThrows(Exception.class, () -> InboxCrypto.publicKey("não é base64!"));
        assertThrows(Exception.class, () -> InboxCrypto.publicKey(""));
    }
}
