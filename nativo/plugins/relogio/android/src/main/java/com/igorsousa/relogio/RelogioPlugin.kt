package com.igorsousa.relogio

import android.content.Intent
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.request.AggregateRequest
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
 */
@CapacitorPlugin(name = "Relogio")
class RelogioPlugin : Plugin() {
    private val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val permissoes = setOf(
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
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
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, permissoes)
        startActivityForResult(call, intent, "voltouPermissao")
    }

    @ActivityCallback
    private fun voltouPermissao(call: PluginCall, resultado: ActivityResult) {
        val dadas = PermissionController.createRequestPermissionResultContract().parseResult(resultado.resultCode, resultado.data)
        call.resolve(JSObject().put("permissao", dadas.containsAll(permissoes)))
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
}
