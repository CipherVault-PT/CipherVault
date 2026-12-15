package pt.ciphervault.auroravault;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import javax.crypto.spec.SecretKeySpec;

/**
 * Caixa de entrada das contas novas: o Android cifra cada conta com a chave pública do cofre; a chave privada está
 * dentro do cofre (encriptada com a palavra-passe mestra), por isso só o cofre aberto as consegue ler.
 * Formato igual ao do WebCrypto (RSA-OAEP SHA-256 + AES-256-GCM):
 * {"v":1,"k":wrapped,"iv":iv,"d":dados} (base64). Sem Android: testado na JVM.
 */
final class InboxCrypto {

    static final String RSA = "RSA/ECB/OAEPWithSHA-256AndMGF1Padding";
    /** O WebCrypto usa MGF1 com o mesmo hash (SHA-256). */
    static final OAEPParameterSpec OAEP = new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT);
    static final byte[] AAD = "AuroraVault/inbox/v1".getBytes(StandardCharsets.UTF_8);
    private static final SecureRandom RNG = new SecureRandom();

    private InboxCrypto() {}

    /** Chave pública (SPKI em base64) aceite: RSA com pelo menos 2048 bits. */
    static PublicKey publicKey(String spkiB64) throws GeneralSecurityException {
        byte[] spki;
        try {
            spki = Base64.getDecoder().decode(spkiB64 == null ? "" : spkiB64.trim());
        } catch (IllegalArgumentException e) {
            throw new GeneralSecurityException("chave inválida");
        }
        PublicKey k = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(spki));
        BigInteger n = ((RSAPublicKey) k).getModulus();
        if (n.bitLength() < 2048) throw new GeneralSecurityException("chave curta");
        return k;
    }

    static String seal(PublicKey pub, byte[] plain) throws GeneralSecurityException {
        byte[] k = new byte[32], iv = new byte[12];
        RNG.nextBytes(k);
        RNG.nextBytes(iv);
        try {
            Cipher rsa = Cipher.getInstance(RSA);
            rsa.init(Cipher.ENCRYPT_MODE, pub, OAEP);
            byte[] wrapped = rsa.doFinal(k);
            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(k, "AES"), new GCMParameterSpec(128, iv));
            aes.updateAAD(AAD);
            byte[] ct = aes.doFinal(plain);
            Base64.Encoder b = Base64.getEncoder();
            return "{\"v\":1,\"k\":\"" + b.encodeToString(wrapped) + "\",\"iv\":\"" + b.encodeToString(iv) + "\",\"d\":\"" + b.encodeToString(ct) + "\"}";
        } finally {
            Arrays.fill(k, (byte) 0);
        }
    }
}
