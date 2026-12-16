package pt.ciphervault.auroravault

import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

/**
 * Teste da IA do próprio telemóvel: o Gemini Nano, que corre no aparelho através do AICore do Android.
 * Só recebe a frase fixa de [PROMPT] — nunca dados do cofre. Serve para saber se este telemóvel deixa
 * o Aurora Vault usar a IA, quanto demora e se percebe um pedido em português.
 */
object NanoProbe {
    fun interface Done {
        fun done(r: JSONObject)
    }

    /** Um pedido que a Aurora antiga percebia mal («assinatura» lida como subscrição). */
    const val PROMPT = "Classifica o pedido numa destas ações e responde só com o nome da ação, sem mais nada.\n" +
        "Ações: ver_password, listar_subscricoes, codigo_2fa, abrir_documento, outra\n" +
        "Pedido: «password de Assinatura APK (GitHub)»"
    const val EXPECTED = "ver_password"

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    @JvmStatic
    fun probe(ask: Boolean, cb: Done) {
        scope.launch { cb.done(runProbe(ask)) }
    }

    @JvmStatic
    fun download(cb: Done) {
        scope.launch { cb.done(runDownload()) }
    }

    private suspend fun runProbe(ask: Boolean): JSONObject {
        val r = JSONObject()
        val model = try {
            Generation.getClient()
        } catch (t: Throwable) {
            return r.put("status", "unavailable").put("err", err(t))
        }
        try {
            val st = withTimeout(20_000L) { model.checkStatus() }
            r.put("status", statusName(st))
            if (st == FeatureStatus.AVAILABLE) {
                try {
                    r.put("model", withTimeout(10_000L) { model.getBaseModelName() })
                } catch (t: Throwable) {
                    r.put("modelErr", err(t))
                }
                if (ask) {
                    val t0 = System.nanoTime()
                    val res = withTimeout(90_000L) { model.generateContent(PROMPT) }
                    r.put("ms", (System.nanoTime() - t0) / 1_000_000L)
                    val text = res.candidates.firstOrNull()?.text.orEmpty().trim()
                    r.put("answer", text.take(300))
                    r.put("right", text.lowercase().contains(EXPECTED))
                }
            }
        } catch (t: Throwable) {
            if (!r.has("status")) r.put("status", "error")
            r.put("err", err(t))
        } finally {
            try { model.close() } catch (t: Throwable) { }
        }
        return r
    }

    private suspend fun runDownload(): JSONObject {
        val r = JSONObject()
        val model = try {
            Generation.getClient()
        } catch (t: Throwable) {
            return r.put("ok", false).put("err", err(t))
        }
        try {
            val end = withTimeout(30 * 60_000L) {
                model.download().first { it is DownloadStatus.DownloadCompleted || it is DownloadStatus.DownloadFailed }
            }
            if (end is DownloadStatus.DownloadFailed) r.put("ok", false).put("err", err(end.e)) else r.put("ok", true)
        } catch (t: Throwable) {
            r.put("ok", false).put("err", err(t))
        } finally {
            try { model.close() } catch (t: Throwable) { }
        }
        return r
    }

    private fun statusName(st: Int): String = when (st) {
        FeatureStatus.AVAILABLE -> "available"
        FeatureStatus.DOWNLOADABLE -> "downloadable"
        FeatureStatus.DOWNLOADING -> "downloading"
        FeatureStatus.UNAVAILABLE -> "unavailable"
        else -> "unknown:$st"
    }

    private fun err(t: Throwable): String = (t.javaClass.simpleName + ": " + (t.message ?: "")).take(240)
}
