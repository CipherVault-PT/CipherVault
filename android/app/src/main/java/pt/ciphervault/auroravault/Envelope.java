package pt.ciphervault.auroravault;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.spec.MGF1ParameterSpec;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import javax.crypto.spec.SecretKeySpec;

/**
 * Envelope do índice do preenchimento automático: os dados vão cifrados com AES-256-GCM e a chave AES vai cifrada com
 * a chave pública RSA do chip. Escrever não precisa da impressão digital; ler precisa (a chave privada só trabalha
 * depois dela). Formato: [1][tamanho da chave cifrada, 2 bytes][chave cifrada][iv, 12 bytes][dados cifrados + etiqueta].
 * Sem Android: testado na JVM.
 */
final class Envelope {

    static final String RSA = "RSA/ECB/OAEPWithSHA-256AndMGF1Padding";
    /** O chip do Android só faz OAEP com MGF1-SHA-1; os dois lados têm de o dizer explicitamente. */
    static final OAEPParameterSpec OAEP = new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA1, PSource.PSpecified.DEFAULT);
    private static final byte V1 = 1;
    private static final byte[] AAD = "AuroraVault/autofill/v1".getBytes(StandardCharsets.UTF_8);
    private static final SecureRandom RNG = new SecureRandom();

    private Envelope() {}

    static byte[] seal(PublicKey pub, byte[] plain) throws GeneralSecurityException {
        byte[] k = new byte[32];
        RNG.nextBytes(k);
        try {
            Cipher rsa = Cipher.getInstance(RSA);
            rsa.init(Cipher.ENCRYPT_MODE, pub, OAEP);
            byte[] wrapped = rsa.doFinal(k);
            byte[] iv = new byte[12];
            RNG.nextBytes(iv);
            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(k, "AES"), new GCMParameterSpec(128, iv));
            aes.updateAAD(AAD);
            byte[] ct = aes.doFinal(plain);
            return ByteBuffer.allocate(1 + 2 + wrapped.length + iv.length + ct.length)
                .put(V1).putShort((short) wrapped.length).put(wrapped).put(iv).put(ct).array();
        } finally {
            Arrays.fill(k, (byte) 0);
        }
    }

    /** A chave cifrada que vai à impressão digital (a decifrar com a chave privada RSA). */
    static byte[] wrappedKey(byte[] env) throws GeneralSecurityException {
        ByteBuffer b = header(env);
        byte[] w = new byte[b.getShort() & 0xffff];
        b.get(w);
        return w;
    }

    /** rsa: já iniciado para decifrar (depois da impressão digital). */
    static byte[] open(Cipher rsa, byte[] env) throws GeneralSecurityException {
        ByteBuffer b = header(env);
        int wl = b.getShort() & 0xffff;
        if (wl == 0 || b.remaining() < wl + 12 + 16) throw new GeneralSecurityException("envelope inválido");
        byte[] w = new byte[wl];
        b.get(w);
        byte[] iv = new byte[12];
        b.get(iv);
        byte[] ct = new byte[b.remaining()];
        b.get(ct);
        byte[] k = rsa.doFinal(w);
        try {
            if (k.length != 32) throw new GeneralSecurityException("chave inválida");
            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(k, "AES"), new GCMParameterSpec(128, iv));
            aes.updateAAD(AAD);
            return aes.doFinal(ct);
        } finally {
            Arrays.fill(k, (byte) 0);
        }
    }

    private static ByteBuffer header(byte[] env) throws GeneralSecurityException {
        if (env == null || env.length < 3 || env[0] != V1) throw new GeneralSecurityException("envelope inválido");
        ByteBuffer b = ByteBuffer.wrap(env);
        b.get();
        return b;
    }
}
