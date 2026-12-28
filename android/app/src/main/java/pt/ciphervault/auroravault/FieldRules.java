package pt.ciphervault.auroravault;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Que tipo de campo é este (utilizador, password, password nova)? Decide com o que a app ou a página declara
 * (autofillHints, autocomplete, type="password", inputType) e, só depois, com o nome/id/dica do campo (PT, EN, ES, FR, DE).
 * Sem Android: testado na JVM.
 */
final class FieldRules {

    static final int NONE = 0, USER = 1, PASS = 2, NEW_PASS = 3, TEXT = 4;
    /** Só para pick(): a password atual (declarada) e a repetição da nova. */
    static final int CURRENT = 5, CONFIRM = 6;

    private FieldRules() {}

    /** O que se sabe de um campo, já tirado do AssistStructure. */
    static final class In {
        String[] hints;
        int inputType;
        /** Máximo de caracteres do campo (0 ou menos: não diz). */
        int maxLen;
        String tag, type, autocomplete, name, id;
        String hint, idEntry;
    }

    private static final Pattern PASS_RX = Pattern.compile(
        "pass(word|wd|phrase)?|senha|palavra[ _-]?(chave|passe)|contrase|passwort|mot[ _-]?de[ _-]?passe|\\bpwd\\b|\\bpin\\b|c[oó]digo[ _-]?(de[ _-]?)?acesso");
    private static final Pattern NEW_RX = Pattern.compile(
        "new|nov[ao]|confirm|repeat|repet|retype|again|nuev|neue|nouveau|change|alterar|mudar|verify|verificar"
            + "|(?<![a-z])re[ _-]?(enter|pass|pwd|senha)|(pass(word|wd)?|pwd|senha)[ _-]?2(?!fa)");
    private static final Pattern CONFIRM_RX = Pattern.compile(
        "confirm|repeat|repet|retype|again|verify|verificar|wiederhol|(?<![a-z])re[ _-]?(enter|pass|pwd|senha)|(pass(word|wd)?|pwd|senha)[ _-]?2(?!fa)");
    private static final Pattern CURRENT_RX = Pattern.compile(
        "current|existing|\\bold|old[ _-]?pass|a[c]?tual|antig[ao]|anterior|vieja|altes|ancien");
    private static final Pattern USER_RX = Pattern.compile(
        "user|login|logon|sign[ _-]?in|e-?mail|\\bmail\\b|utilizador|usu[aá]rio|ades[aã]o|contribuinte|\\bnif\\b|identifica|account[ _-]?(id|name)|benutzer|identifiant|courriel");
    private static final Pattern SKIP_RX = Pattern.compile(
        "url_bar|location_bar|omnibox|address_bar|search_box|search|pesquis|procur|query|\\bq\\b|otp|one[ _-]?time|2fa|totp|token|captcha|coupon|cup[aã]o|promo|cvv|cvc|card|cart[aã]o|iban|"
            + "zip|postal|morada|address|city|cidade|first[ _-]?name|last[ _-]?name|apelido|birth|nascimento|c[oó]digo|\\bcode\\b|amount|valor|quantia");

    static int classify(In f) {
        // 1) o que a app declara (android:autofillHints)
        if (f.hints != null) {
            for (String h0 : f.hints) {
                if (h0 == null) continue;
                String h = h0.toLowerCase(Locale.ROOT);
                if (h.contains("newpassword") || h.contains("new-password")) return NEW_PASS;
                if (h.contains("one-time") || h.contains("otp") || h.contains("smscode")) return NONE;
                if (h.contains("password")) return PASS;
                if (h.equals("username") || h.contains("emailaddress") || h.equals("email")) return USER;
            }
        }
        String text = lower(f.name) + " " + lower(f.id) + " " + lower(f.hint) + " " + lower(f.idEntry);
        // 2) páginas web (Chrome, Samsung Internet, Firefox…)
        if (f.tag != null) {
            if (!"input".equalsIgnoreCase(f.tag)) return NONE;
            String type = f.type == null || f.type.isEmpty() ? "text" : f.type.toLowerCase(Locale.ROOT);
            String ac = lower(f.autocomplete);
            if (type.equals("password")) return ac.contains("new-password") || NEW_RX.matcher(text).find() ? NEW_PASS : PASS;
            if (!(type.equals("text") || type.equals("email") || type.equals("tel"))) return NONE;
            if (ac.contains("one-time-code") || ac.contains("cc-")) return NONE;
            if (ac.contains("current-password")) return PASS; // «mostrar password» trocou o tipo para texto
            if (ac.contains("new-password")) return NEW_PASS;
            if (ac.contains("username") || ac.contains("email") || type.equals("email")) return USER;
            if (SKIP_RX.matcher(text).find()) return NONE;
            if (USER_RX.matcher(text).find()) return USER;
            return TEXT;
        }
        // 3) apps (inputType)
        int cls = f.inputType & 0x0f, var = f.inputType & 0xff0;
        if (cls == 1) {
            if (var == 0x10) return NONE; // endereço (barra do browser, no modo de compatibilidade): nunca é o utilizador
            if (var == 0x80 || var == 0xe0) return NEW_RX.matcher(text).find() ? NEW_PASS : PASS;
            if (var == 0x90) return PASS_RX.matcher(text).find() ? (NEW_RX.matcher(text).find() ? NEW_PASS : PASS) : TEXT;
            if (var == 0x20 || var == 0xd0) return USER;
            if (PASS_RX.matcher(text).find() && !SKIP_RX.matcher(text).find()) return PASS;
        } else if (cls == 2) {
            if (var == 0x10) return NEW_RX.matcher(text).find() ? NEW_PASS : PASS;
            return NONE;
        } else if (cls == 0) {
            // modo de compatibilidade (Samsung Internet e outros browsers lidos pela acessibilidade): o Android só marca
            // «password» (sem a classe «texto») ou não marca nada — decide a variação e, depois, o nome/dica do campo
            if (var == 0x80 || var == 0xe0 || var == 0x90) return NEW_RX.matcher(text).find() ? NEW_PASS : PASS;
            if (var == 0x10) return NONE;
            if (PASS_RX.matcher(text).find() && !SKIP_RX.matcher(text).find()) return NEW_RX.matcher(text).find() ? NEW_PASS : PASS;
        } else if (cls != 3) {
            return NONE;
        }
        if (SKIP_RX.matcher(text).find()) return NONE;
        if (USER_RX.matcher(text).find()) return USER;
        return TEXT;
    }

    /** classify, mais o que só interessa quando há várias passwords no ecrã: «atual» e «confirmar». */
    static int kind(In f) {
        int c = classify(f);
        if (c != PASS && c != NEW_PASS) return c;
        if (f.maxLen > 0 && f.maxLen < 4) return NONE; // uma posição de um código (bancos): nunca leva a password inteira
        String text = lower(f.name) + " " + lower(f.id) + " " + lower(f.hint) + " " + lower(f.idEntry);
        if (c == NEW_PASS) return CONFIRM_RX.matcher(text).find() ? CONFIRM : NEW_PASS;
        return lower(f.autocomplete).contains("current-password") || CURRENT_RX.matcher(text).find() ? CURRENT : PASS;
    }

    /**
     * Redefinir ou mudar a password: muitos sites chamam só «password» ao campo da nova. Decide pela companhia:
     * · «password» logo antes de «confirmar» é a nova; · duas seguidas, sem mais nada: a nova e a repetição;
     * · três seguidas: a atual, a nova e a repetição. Uma entrada normal (uma só password) fica como estava.
     */
    private static int[] resolve(int[] in) {
        int[] k = in.clone();
        boolean declared = false;
        int prev = -1, pws = 0, last = -1;
        for (int i = 0; i < k.length; i++) {
            if (k[i] == USER || k[i] == TEXT || k[i] == NONE) continue;
            pws++;
            last = i;
        }
        // uma só password, a «confirmar»: é a de sempre, pedida outra vez («confirma a tua password para continuar»)
        if (pws == 1 && k[last] == CONFIRM) k[last] = CURRENT;
        for (int i = 0; i < k.length; i++) {
            if (k[i] == NEW_PASS || k[i] == CONFIRM) declared = true;
            if (k[i] == CONFIRM && prev >= 0 && k[prev] == PASS) k[prev] = NEW_PASS;
            if (k[i] == PASS || k[i] == CURRENT || k[i] == NEW_PASS || k[i] == CONFIRM) prev = i;
        }
        if (declared) return k;
        for (int i = 0; i < k.length; i++) {
            if (k[i] != PASS && k[i] != CURRENT) continue;
            int end = i;
            while (end + 1 < k.length && k[end + 1] == PASS) end++;
            int n = end - i + 1;
            if (n == 2 || n == 3) {
                int from = k[i] == CURRENT || n == 3 ? i + 1 : i;
                for (int j = from; j <= end; j++) k[j] = NEW_PASS;
            }
            i = end;
        }
        return k;
    }

    /**
     * Escolhe os campos a preencher: {utilizadores, passwords, passwords novas} (índices).
     * Sem campo de utilizador declarado, usa o campo de texto mais perto antes da primeira password.
     */
    static List<List<Integer>> pick(int[] raw) {
        int[] kinds = resolve(raw);
        List<Integer> user = new ArrayList<>(), pass = new ArrayList<>(), neu = new ArrayList<>();
        int firstPw = -1;
        for (int i = 0; i < kinds.length; i++) {
            if (kinds[i] == USER) user.add(i);
            else if (kinds[i] == PASS || kinds[i] == CURRENT) pass.add(i);
            else if (kinds[i] == NEW_PASS || kinds[i] == CONFIRM) neu.add(i);
            if (firstPw < 0 && (kinds[i] != USER && kinds[i] != TEXT && kinds[i] != NONE)) firstPw = i;
        }
        if (user.isEmpty() && firstPw > 0) {
            for (int j = firstPw - 1; j >= 0; j--) {
                if (kinds[j] == TEXT) {
                    user.add(j);
                    break;
                }
            }
        }
        List<List<Integer>> r = new ArrayList<>();
        r.add(user);
        r.add(pass);
        r.add(neu);
        return r;
    }

    private static String lower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT);
    }
}
