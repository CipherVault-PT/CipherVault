package pt.ciphervault.auroravault;

import java.security.SecureRandom;

/** Password forte sugerida nos registos novos (campo «password nova»). Sem letras que se confundem (l/I/1, O/0). Testado na JVM. */
final class Passwords {

    static final String LOWER = "abcdefghijkmnopqrstuvwxyz", UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ", DIGITS = "23456789", SYMBOLS = "!#$%&*+-=?@_";
    private static final String ALL = LOWER + UPPER + DIGITS + SYMBOLS;

    private Passwords() {}

    static String generate(SecureRandom rng, int len) {
        if (len < 8) len = 8;
        char[] out = new char[len];
        out[0] = pick(rng, LOWER);
        out[1] = pick(rng, UPPER);
        out[2] = pick(rng, DIGITS);
        out[3] = pick(rng, SYMBOLS);
        for (int i = 4; i < len; i++) out[i] = pick(rng, ALL);
        for (int i = len - 1; i > 0; i--) {
            int j = rng.nextInt(i + 1);
            char t = out[i];
            out[i] = out[j];
            out[j] = t;
        }
        return new String(out);
    }

    private static char pick(SecureRandom rng, String set) {
        return set.charAt(rng.nextInt(set.length()));
    }
}
