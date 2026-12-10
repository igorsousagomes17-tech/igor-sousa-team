package com.igorsousa.relogio

import android.content.Intent
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.time.Instant

/**
 * Relógio no Android (Samsung, Xiaomi, Amazfit, Garmin com app de saúde…): tudo que o relógio mede chega no
 * Health Connect. O app só LÊ a FC média, a FC máxima e as kcal ativas do horário do treino.
 * JS: Relogio.disponivel() → { android: true, healthConnect: 'ok'|'instalar'|'sem_suporte', permissao }
 *     Relogio.permitir()   → { permissao } (abre a tela do Health Connect)
 *     Relogio.lerTreino({ inicio, fim }) → { fc, fc_max, kcal }
 *     Relogio.permitir({ dia: true }) → pede também os treinos e a distância (Puxar do relógio)
 *     Relogio.lerTreinosDoDia({ desde }) → { treinos: [{ id, tipo, inicio, fim, seg, km, kcal, fc, aparelho }] }
 */
@CapacitorPlugin(name = "Relogio")
class RelogioPlugin : Plugin() {
    private val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val permissoes = setOf(
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
    )
    // Puxar do relógio (10/12): só pede quando ela usa o botão; quem já deu a permissão antiga continua funcionando igual
    private val permissoesDia = setOf(
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class)
    )

    private fun status(): Int = HealthConnectClient.getSdkStatus(context, "com.google.android.apps.healthdata")
    private fun cliente(): HealthConnectClient? = if (status() == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(context) else null

    @PluginMethod
    fun disponivel(call: PluginCall) {
        val st = status()
        val hc = when (st) { HealthConnectClient.SDK_AVAILABLE -> "ok"; HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "instalar"; else -> "sem_suporte" }
        val c = cliente()
        if (c == null) { call.resolve(JSObject().put("android", true).put("healthConnect", hc).put("permissao", false)); return }
        escopo.launch {
            val ok = try { c.permissionController.getGrantedPermissions().containsAll(permissoes) } catch (e: Exception) { false }
            call.resolve(JSObject().put("android", true).put("healthConnect", hc).put("permissao", ok))
        }
    }

    @PluginMethod
    fun permitir(call: PluginCall) {
        if (cliente() == null) {
            if (status() == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
                try { context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("market://details?id=com.google.android.apps.healthdata")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
                call.reject("Instala o Health Connect", "INSTALAR"); return
            }
            call.reject("Health Connect indisponível", "SEM_SUPORTE"); return
        }
        val pedir = if (call.getBoolean("dia", false) == true) permissoes + permissoesDia else permissoes
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, pedir)
        startActivityForResult(call, intent, "voltouPermissao")
    }

    @ActivityCallback
    private fun voltouPermissao(call: PluginCall, resultado: ActivityResult) {
        val dadas = PermissionController.createRequestPermissionResultContract().parseResult(resultado.resultCode, resultado.data)
        call.resolve(JSObject().put("permissao", dadas.containsAll(permissoes)).put("treinos", dadas.containsAll(permissoesDia)))
    }

    @PluginMethod
    fun lerTreino(call: PluginCall) {
        val c = cliente() ?: return call.reject("Health Connect indisponível", "SEM_SUPORTE")
        val ini = try { Instant.parse(call.getString("inicio")) } catch (e: Exception) { null }
        val fim = try { Instant.parse(call.getString("fim")) } catch (e: Exception) { null }
        if (ini == null || fim == null || !fim.isAfter(ini)) return call.reject("Horário inválido", "ARGUMENTO")
        escopo.launch {
            try {
                if (!c.permissionController.getGrantedPermissions().containsAll(permissoes)) return@launch call.reject("Sem permissão", "NEGADO")
                val r = c.aggregate(AggregateRequest(
                    metrics = setOf(HeartRateRecord.BPM_AVG, HeartRateRecord.BPM_MAX, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(ini, fim)))
                call.resolve(JSObject()
                    .put("fc", (r[HeartRateRecord.BPM_AVG] ?: 0L).toInt())
                    .put("fc_max", (r[HeartRateRecord.BPM_MAX] ?: 0L).toInt())
                    .put("kcal", Math.round(r[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories ?: 0.0).toInt()))
            } catch (e: Exception) { call.reject(e.message ?: "erro", "ERRO") }
        }
    }

    @PluginMethod
    fun lerTreinosDoDia(call: PluginCall) {
        val c = cliente() ?: return call.reject("Health Connect indisponível", "SEM_SUPORTE")
        val desde = try { Instant.parse(call.getString("desde")) } catch (e: Exception) { Instant.now().minusSeconds(3 * 86400) }
        escopo.launch {
            try {
                if (!c.permissionController.getGrantedPermissions().containsAll(permissoesDia)) return@launch call.reject("Sem permissão", "NEGADO")
                val sessoes = c.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, TimeRangeFilter.after(desde))).records
                val lista = com.getcapacitor.JSArray()
                for (s in sessoes.sortedByDescending { it.startTime }.take(40)) {
                    val faixa = TimeRangeFilter.between(s.startTime, s.endTime)
                    val r = try { c.aggregate(AggregateRequest(
                        metrics = setOf(DistanceRecord.DISTANCE_TOTAL, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL, HeartRateRecord.BPM_AVG),
                        timeRangeFilter = faixa)) } catch (e: Exception) { null }
                    val km = (r?.get(DistanceRecord.DISTANCE_TOTAL)?.inMeters ?: 0.0) / 1000
                    lista.put(JSObject()
                        .put("id", s.metadata.id)
                        .put("tipo", nomeTipo(s.exerciseType))
                        .put("inicio", s.startTime.toString())
                        .put("fim", s.endTime.toString())
                        .put("seg", java.time.Duration.between(s.startTime, s.endTime).seconds.toInt())
                        .put("km", Math.round(km * 100) / 100.0)
                        .put("kcal", Math.round(r?.get(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)?.inKilocalories ?: 0.0).toInt())
                        .put("fc", (r?.get(HeartRateRecord.BPM_AVG) ?: 0L).toInt())
                        .put("aparelho", s.metadata.dataOrigin.packageName))
                }
                call.resolve(JSObject().put("treinos", lista))
            } catch (e: Exception) { call.reject(e.message ?: "erro", "ERRO") }
        }
    }

    private fun nomeTipo(t: Int): String = when (t) {
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING, ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL -> "corrida"
        ExerciseSessionRecord.EXERCISE_TYPE_WALKING, ExerciseSessionRecord.EXERCISE_TYPE_HIKING -> "caminhada"
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING, ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY -> "bike"
        ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING, ExerciseSessionRecord.EXERCISE_TYPE_BOOT_CAMP,
        ExerciseSessionRecord.EXERCISE_TYPE_BOXING, ExerciseSessionRecord.EXERCISE_TYPE_CALISTHENICS -> "hiit"
        ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL -> "eliptico"
        ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING, ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE -> "escada"
        ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL, ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER -> "natacao"
        ExerciseSessionRecord.EXERCISE_TYPE_DANCING -> "danca"
        ExerciseSessionRecord.EXERCISE_TYPE_ROWING, ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE -> "remo"
        ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING, ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING,
        ExerciseSessionRecord.EXERCISE_TYPE_YOGA, ExerciseSessionRecord.EXERCISE_TYPE_PILATES,
        ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING -> "musculacao"
        else -> "outro"
    }
}
