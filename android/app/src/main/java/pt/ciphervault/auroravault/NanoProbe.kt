package pt.ciphervault.auroravault

import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerativeModel
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

/**
 * IA do próprio telemóvel: o Gemini Nano, que corre no aparelho através do AICore do Android.
 * - [probe]: teste com a frase fixa de [PROMPT].
 * - [translate]: a Aurora não percebeu um pedido → o modelo escolhe uma ação de [TRANSLATE]. Só recebe a frase que
 *   a pessoa escreveu (nunca dados do cofre) e só responde «AÇÃO|ITEM»; quem executa e valida é a Aurora.
 * - [download]: pede ao Android que descarregue o modelo, com o progresso em [dlState].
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

    /** As ações que a Aurora aceita da IA: só ver, abrir e procurar — nada que apague ou mude dados. */
    const val TRANSLATE = "Converte o pedido do utilizador numa ação da Aurora, a assistente de um cofre de passwords.\n" +
        "Responde só com uma linha no formato ACAO|ITEM, sem mais nada.\n" +
        "ITEM é o nome da conta, serviço, documento, rede ou dado pessoal, copiado do pedido; fica vazio se não houver.\n" +
        "Ações:\n" +
        "VER_PASSWORD - ver a password ou o login de uma conta\n" +
        "CODIGO_2FA - código de verificação (2FA) de uma conta\n" +
        "ABRIR - abrir um item guardado (documento, nota, cartão, conta)\n" +
        "PROCURAR - procurar um texto no cofre\n" +
        "SUBSCRICOES - lista de subscrições\n" +
        "GASTOS - quanto se gasta em subscrições\n" +
        "EXPIRA - o que expira ou caduca em breve\n" +
        "RESUMO - ponto de situação do cofre\n" +
        "SEGURANCA - passwords fracas, repetidas ou expostas\n" +
        "GERAR_PASSWORD - criar uma password nova\n" +
        "CARTOES - cartões bancários\n" +
        "DOCUMENTOS - documentos guardados\n" +
        "NOTAS - notas guardadas\n" +
        "WIFI - password de uma rede Wi-Fi\n" +
        "DADO_PESSOAL - NIF, número de utente, IBAN, cartão de cidadão ou outro dado pessoal\n" +
        "CALENDARIO - eventos e datas marcadas\n" +
        "AJUDA - o que a Aurora sabe fazer\n" +
        "CONVERSA - cumprimento, agradecimento ou conversa sem pedido ao cofre\n" +
        "NENHUMA - nenhuma das anteriores\n" +
        "Exemplos:\n" +
        "\"preciso de entrar no netflix\" -> VER_PASSWORD|netflix\n" +
        "\"what's my spotify login\" -> VER_PASSWORD|spotify\n" +
        "\"dá-me o código do google\" -> CODIGO_2FA|google\n" +
        "\"quanto me custam as mensalidades\" -> GASTOS|\n" +
        "\"o que caduca em breve\" -> EXPIRA|\n" +
        "\"qual é a net cá de casa\" -> WIFI|casa\n" +
        "\"qual o meu nif\" -> DADO_PESSOAL|nif\n" +
        "\"mostra o contrato da casa\" -> ABRIR|contrato da casa\n" +
        "\"como está o meu cofre?\" -> RESUMO|\n" +
        "\"olá, tudo bem?\" -> CONVERSA|\n" +
        "\"olá aurora\" -> CONVERSA|\n" +
        "\"que horas são\" -> NENHUMA|\n" +
        "Pedido: \"%s\"\n"

    /** Conversa simples (só quando a ação é CONVERSA): o modelo não vê o cofre e foi instruído a não inventar dados. */
    const val CHAT = "És a Aurora, a assistente simpática do Aurora Vault, um cofre de passwords que funciona sem internet.\n" +
        "Responde à mensagem com uma ou duas frases curtas e calorosas, em português de Portugal (ou em inglês, se a mensagem for em inglês).\n" +
        "Não tens acesso ao cofre: nunca inventes passwords, contas, datas, valores ou números.\n" +
        "Se a pessoa quiser algo do cofre, diz-lhe para o pedir diretamente, por exemplo «password do gmail» ou «o que expira».\n" +
        "Nunca peças passwords, códigos ou dados pessoais. Sem listas, sem links.\n" +
        "Mensagem: \"%s\"\n" +
        "Resposta:"

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    // progresso do download (lido pela app de 2 em 2 s)
    @Volatile private var dlActive = false
    @Volatile private var dlTotal = 0L
    @Volatile private var dlDone = 0L

    // um só cliente para as traduções (o modelo fica carregado entre pedidos)
    private var shared: GenerativeModel? = null
    private val sharedLock = Mutex()

    @JvmStatic
    fun probe(ask: Boolean, cb: Done) {
        scope.launch { cb.done(runProbe(ask)) }
    }

    @JvmStatic
    fun download(cb: Done) {
        scope.launch { cb.done(runDownload()) }
    }

    @JvmStatic
    fun translate(text: String, cb: Done) {
        scope.launch { cb.done(runTranslate(text)) }
    }

    @JvmStatic
    fun chat(text: String, cb: Done) {
        scope.launch { cb.done(runGenerate(CHAT, text, 0.6f, 40, 90)) }
    }

    @JvmStatic
    fun dlState(): JSONObject = JSONObject().put("active", dlActive).put("total", dlTotal).put("done", dlDone)

    /** A frase vai sozinha para o modelo: sem aspas nem mudanças de linha (não pode sair do campo «Pedido»). */
    @JvmStatic
    fun cleanRequest(text: String): String = text.replace(Regex("[\\r\\n\"\\\\]+"), " ").replace(Regex("\\s+"), " ").trim().take(300)

    private suspend fun client(): GenerativeModel = sharedLock.withLock { shared ?: Generation.getClient().also { shared = it } }

    private suspend fun runTranslate(text: String): JSONObject {
        if (cleanRequest(text).isEmpty()) return JSONObject().put("answer", "NENHUMA|")
        return runGenerate(TRANSLATE, text, 0f, 1, 40)
    }

    /** O modelo responde a [template] com a frase limpa no lugar de %s; nada mais lhe é enviado. */
    private suspend fun runGenerate(template: String, text: String, temp: Float, k: Int, maxTokens: Int): JSONObject {
        val r = JSONObject()
        val clean = cleanRequest(text)
        if (clean.isEmpty()) return r.put("err", "empty")
        try {
            val model = client()
            val prompt = template.replace("%s", clean)
            val t0 = System.nanoTime()
            val res = withTimeout(15_000L) {
                try {
                    model.generateContent(generateContentRequest(TextPart(prompt)) {
                        temperature = temp
                        topK = k
                        maxOutputTokens = maxTokens
                    })
                } catch (e: Exception) {
                    if (e is CancellationException) throw e
                    model.generateContent(prompt)
                }
            }
            r.put("ms", (System.nanoTime() - t0) / 1_000_000L)
            r.put("answer", res.candidates.firstOrNull()?.text.orEmpty().trim().take(400))
        } catch (t: Throwable) {
            r.put("err", err(t))
        }
        return r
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
        dlActive = true
        dlTotal = 0L
        dlDone = 0L
        try {
            val end = withTimeout(60 * 60_000L) {
                model.download()
                    .onEach {
                        when (it) {
                            is DownloadStatus.DownloadStarted -> dlTotal = it.bytesToDownload
                            is DownloadStatus.DownloadProgress -> dlDone = it.totalBytesDownloaded
                            else -> {}
                        }
                    }
                    .first { it is DownloadStatus.DownloadCompleted || it is DownloadStatus.DownloadFailed }
            }
            if (end is DownloadStatus.DownloadFailed) r.put("ok", false).put("err", err(end.e)) else r.put("ok", true)
            r.put("total", dlTotal)
        } catch (t: Throwable) {
            r.put("ok", false).put("err", err(t))
        } finally {
            dlActive = false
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
