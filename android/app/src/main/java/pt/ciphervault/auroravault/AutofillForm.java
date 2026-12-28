package pt.ciphervault.auroravault;

import android.app.assist.AssistStructure;
import android.app.assist.AssistStructure.ViewNode;
import android.os.Build;
import android.service.autofill.FillContext;
import android.util.Pair;
import android.view.View;
import android.view.ViewStructure;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillValue;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Os campos de um ecrã de entrada (de uma app ou de uma página num browser) e onde se está: pacote e domínio. */
final class AutofillForm {

    final List<AutofillId> user = new ArrayList<>(), pass = new ArrayList<>(), newPass = new ArrayList<>();
    private final List<ViewNode> userNodes = new ArrayList<>(), passNodes = new ArrayList<>(), newPassNodes = new ArrayList<>();
    String pkg = "", domain = "", scheme = "";
    /** Campos de texto vistos (diagnóstico: o Android entregou campos, mas nenhum parecia de entrada?). */
    int seen;
    /** O campo onde o cursor está, quando não parece de entrada (pedido à mão: manter premido → «Preencher automat.»). */
    private ViewNode focus;
    private String focusDom = "";

    /** Pedido à mão num campo que não se reconheceu: trata-o como o do utilizador. Nunca a barra de endereço. */
    void useFocused(boolean browser) {
        if (focus == null || fillable() || !newPass.isEmpty()) return;
        if (browser && (focus.getHtmlInfo() == null || (!domain.isEmpty() && !Domains.sameFrame(focusDom, domain)))) return;
        add(user, userNodes, focus);
    }

    boolean fillable() {
        return !user.isEmpty() || !pass.isEmpty();
    }

    static String pkgOf(AssistStructure st) {
        return st.getActivityComponent() != null ? st.getActivityComponent().getPackageName() : "";
    }

    /** browser: só ficam os campos da página principal (ou de molduras do mesmo site) — ver Domains.sameFrame. */
    static AutofillForm parse(AssistStructure st, boolean browser) {
        AutofillForm f = new AutofillForm();
        f.pkg = pkgOf(st);
        List<ViewNode> nodes = new ArrayList<>();
        List<Integer> kinds = new ArrayList<>();
        List<String> doms = new ArrayList<>();
        for (int i = 0; i < st.getWindowNodeCount(); i++) walk(st.getWindowNodeAt(i).getRootViewNode(), f, nodes, kinds, doms, "", 0);
        if (browser && !f.domain.isEmpty()) {
            for (int i = nodes.size() - 1; i >= 0; i--) {
                if (Domains.sameFrame(doms.get(i), f.domain)) continue;
                nodes.remove(i);
                kinds.remove(i);
                doms.remove(i);
            }
        }
        int[] k = new int[kinds.size()];
        for (int i = 0; i < k.length; i++) k[i] = kinds.get(i);
        List<List<Integer>> pick = FieldRules.pick(k);
        for (int i : pick.get(0)) f.add(f.user, f.userNodes, nodes.get(i));
        for (int i : pick.get(1)) f.add(f.pass, f.passNodes, nodes.get(i));
        for (int i : pick.get(2)) f.add(f.newPass, f.newPassNodes, nodes.get(i));
        return f;
    }

    private void add(List<AutofillId> ids, List<ViewNode> ns, ViewNode n) {
        ids.add(n.getAutofillId());
        ns.add(n);
    }

    /** dom: o domínio da página (ou moldura) a que este nó pertence — passa dos pais para os filhos. */
    private static void walk(ViewNode n, AutofillForm f, List<ViewNode> nodes, List<Integer> kinds, List<String> doms, String dom, int depth) {
        if (n == null || depth > 80) return;
        String wd = n.getWebDomain();
        if (wd != null && !wd.isEmpty()) {
            String h = Domains.host(wd);
            if (!h.isEmpty()) {
                dom = h;
                if (f.domain.isEmpty()) {
                    f.domain = h;
                    if (Build.VERSION.SDK_INT >= 28 && n.getWebScheme() != null) f.scheme = n.getWebScheme().toLowerCase(Locale.ROOT);
                }
            }
        }
        if (n.getVisibility() != View.VISIBLE) return;
        if (n.getAutofillId() != null && n.isEnabled() && textField(n)) {
            f.seen++;
            int kind = FieldRules.kind(describe(n));
            if (n.isFocused()) {
                f.focus = n;
                f.focusDom = dom;
            }
            if (kind != FieldRules.NONE) {
                nodes.add(n);
                kinds.add(kind);
                doms.add(dom);
            }
        }
        for (int i = 0; i < n.getChildCount(); i++) walk(n.getChildAt(i), f, nodes, kinds, doms, dom, depth + 1);
    }

    /**
     * Campo de texto preenchível. No modo de compatibilidade (browsers lidos pela acessibilidade) um campo vazio pode
     * chegar sem a marca «texto»: conta também quem é um EditText ou declara um tipo de teclado.
     */
    private static boolean textField(ViewNode n) {
        if (n.getAutofillType() == View.AUTOFILL_TYPE_TEXT) return true;
        if (n.getAutofillType() != View.AUTOFILL_TYPE_NONE) return false;
        String cls = n.getClassName();
        return (cls != null && cls.endsWith("EditText")) || n.getInputType() != 0;
    }

    private static FieldRules.In describe(ViewNode n) {
        FieldRules.In in = new FieldRules.In();
        in.hints = n.getAutofillHints();
        in.inputType = n.getInputType();
        in.maxLen = n.getMaxTextLength();
        in.hint = n.getHint();
        in.idEntry = n.getIdEntry();
        ViewStructure.HtmlInfo h = n.getHtmlInfo();
        if (h != null) {
            in.tag = h.getTag();
            List<Pair<String, String>> attrs = h.getAttributes();
            if (attrs != null) {
                for (Pair<String, String> a : attrs) {
                    if (a == null || a.first == null) continue;
                    String k = a.first.toLowerCase(Locale.ROOT), v = a.second;
                    switch (k) {
                        case "type":
                            in.type = v;
                            break;
                        case "name":
                            in.name = v;
                            break;
                        case "id":
                            in.id = v;
                            break;
                        case "autocomplete":
                            in.autocomplete = v;
                            break;
                        case "placeholder":
                        case "aria-label":
                        case "label":
                            if (v != null) in.hint = in.hint == null ? v : in.hint + " " + v;
                            break;
                        default:
                            break;
                    }
                }
            }
        }
        return in;
    }

    // ── guardar uma conta nova (pedido de gravação do Android) ──

    static final class Saved {
        String user = "", password = "", pkg = "", domain = "", label = "";
        /** Gravado por um browser verificado (BrowserCheck): só então o domínio da página conta. */
        boolean browser;
        /** Palavra-passe forte acabada de escolher: ainda não se sabe se o site a aceitou, o cofre pergunta. */
        boolean gen;

        /** Site da conta (domínio registável, pela lista pública de sufixos): o cofre só atualiza contas deste site. */
        String site() {
            return browser ? Domains.registrable(domain) : "";
        }
    }

    /** Junta o que se escreveu em todos os ecrãs do mesmo início de sessão (utilizador num, password noutro). */
    static Saved collect(List<FillContext> contexts, java.util.function.Predicate<String> browser) {
        Saved s = new Saved();
        for (FillContext fc : contexts) {
            AssistStructure st = fc.getStructure();
            AutofillForm f = parse(st, browser.test(pkgOf(st)));
            if (!f.pkg.isEmpty()) s.pkg = f.pkg;
            if (!f.domain.isEmpty()) s.domain = f.domain;
            String u = first(f.userNodes);
            if (!u.isEmpty()) s.user = u;
            String np = first(f.newPassNodes), p = first(f.passNodes);
            if (!np.isEmpty()) s.password = np;
            else if (!p.isEmpty()) s.password = p;
        }
        return s;
    }

    private static String first(List<ViewNode> ns) {
        for (ViewNode n : ns) {
            AutofillValue v = n.getAutofillValue();
            CharSequence t = v != null && v.isText() ? v.getTextValue() : null;
            if (t != null && t.length() > 0) return t.toString().trim();
        }
        return "";
    }
}
