import Foundation
import Capacitor
import HealthKit
#if canImport(WorkoutKit)
import WorkoutKit
#endif

/// Ponte do app Igor Sousa Team com o Apple Watch.
/// - agendarCorrida: monta a corrida do plano (blocos por tempo, com faixa de ritmo) e agenda no app Exercício do relógio (WorkoutKit, iOS 17+).
/// - lerCorridas: lê as corridas feitas no app Saúde (HealthKit) pra comparar com o plano.
/// Nada é gravado no Saúde; o app só lê corridas e agenda treinos.
@objc(RelogioPlugin)
public class RelogioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RelogioPlugin"
    public let jsName = "Relogio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "disponivel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "agendarCorrida", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "agendadas", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lerCorridas", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lerTreino", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lerTreinosDoDia", returnType: CAPPluginReturnPromise)
    ]

    private let saude = HKHealthStore()

    // MARK: - O que o aparelho suporta

    @objc func disponivel(_ call: CAPPluginCall) {
        var relogio = false
        #if canImport(WorkoutKit)
        if #available(iOS 17.0, *) { relogio = WorkoutScheduler.isSupported }
        #endif
        call.resolve([
            "relogio": relogio,
            "saude": HKHealthStore.isHealthDataAvailable()
        ])
    }

    // MARK: - Mandar a corrida pro relógio

    /// call: { titulo, data (yyyy-MM-dd ou ISO, opcional = hoje), blocos: [{ nome, seg, zona, paceRapido?, paceLento? }] }
    /// paceRapido/paceLento em segundos por km. Sem pace, o bloco vai só por tempo.
    @objc func agendarCorrida(_ call: CAPPluginCall) {
        #if canImport(WorkoutKit)
        guard #available(iOS 17.0, *) else { return call.reject("iOS 17 ou mais novo é necessário", "VERSAO") }
        guard WorkoutScheduler.isSupported else { return call.reject("Este iPhone não agenda treinos no relógio", "SEM_SUPORTE") }
        guard let blocos = call.getArray("blocos", JSObject.self), !blocos.isEmpty else { return call.reject("Treino sem blocos", "DADOS") }
        let titulo = call.getString("titulo") ?? "Corrida"
        let quando = RelogioPlugin.componentes(call.getString("data"))
        Task {
            let estado = await WorkoutScheduler.shared.requestAuthorization()
            guard estado == .authorized else { return call.reject("Permissão negada pra agendar no relógio", "NEGADO") }
            let treino = RelogioPlugin.montar(titulo: titulo, blocos: blocos)
            let plano = WorkoutPlan(.custom(treino))
            await WorkoutScheduler.shared.schedule(plano, at: quando)
            call.resolve(["ok": true, "id": plano.id.uuidString])
        }
        #else
        call.reject("WorkoutKit indisponível", "SEM_SUPORTE")
        #endif
    }

    /// Quantos treinos do app estão agendados no relógio (a Apple limita a 15 por app).
    @objc func agendadas(_ call: CAPPluginCall) {
        #if canImport(WorkoutKit)
        guard #available(iOS 17.0, *), WorkoutScheduler.isSupported else { return call.resolve(["total": 0]) }
        Task {
            let lista = await WorkoutScheduler.shared.scheduledWorkouts
            call.resolve(["total": lista.count])
        }
        #else
        call.resolve(["total": 0])
        #endif
    }

    #if canImport(WorkoutKit)
    @available(iOS 17.0, *)
    static func montar(titulo: String, blocos: [JSObject]) -> CustomWorkout {
        var lista = blocos
        // Aquecimento e desaquecimento viram as etapas próprias do relógio
        var aquece: WorkoutStep? = nil
        var desaquece: WorkoutStep? = nil
        if let p = lista.first, RelogioPlugin.ehAquecimento(p), lista.count > 1 {
            aquece = WorkoutStep(goal: .time(numero(p["seg"]) ?? 0, .seconds), alert: alerta(p))
            lista.removeFirst()
        }
        if let u = lista.last, RelogioPlugin.ehDesaquecimento(u), lista.count > 1 {
            desaquece = WorkoutStep(goal: .time(numero(u["seg"]) ?? 0, .seconds), alert: alerta(u))
            lista.removeLast()
        }
        let passos: [IntervalStep] = lista.map { b in
            let zona = b["zona"] as? String ?? ""
            let recupera = ["trote", "caminhada"].contains(zona)
            return IntervalStep(recupera ? .recovery : .work,
                                goal: .time(numero(b["seg"]) ?? 0, .seconds),
                                alert: alerta(b))
        }
        return CustomWorkout(activity: .running, location: .outdoor, displayName: String(titulo.prefix(60)),
                             warmup: aquece, blocks: [IntervalBlock(steps: passos, iterations: 1)], cooldown: desaquece)
    }

    @available(iOS 17.0, *)
    static func alerta(_ b: JSObject) -> (any WorkoutAlert)? {
        guard let rapido = numero(b["paceRapido"]), let lento = numero(b["paceLento"]), rapido > 0, lento >= rapido else { return nil }
        // pace (s/km) → velocidade (m/s): o pace mais lento é a menor velocidade
        let minV = Measurement(value: 1000.0 / lento, unit: UnitSpeed.metersPerSecond)
        let maxV = Measurement(value: 1000.0 / rapido, unit: UnitSpeed.metersPerSecond)
        return SpeedRangeAlert(target: minV...maxV, metric: .current)
    }
    #endif

    static func numero(_ v: Any?) -> Double? {
        if let d = v as? Double { return d }
        if let i = v as? Int { return Double(i) }
        if let n = v as? NSNumber { return n.doubleValue }
        return nil
    }
    static func ehAquecimento(_ b: JSObject) -> Bool { (b["nome"] as? String ?? "").lowercased().contains("aquec") }
    static func ehDesaquecimento(_ b: JSObject) -> Bool {
        let n = (b["nome"] as? String ?? "").lowercased()
        return n.contains("desaquec") || n.contains("caminhada final")
    }

    /// "2026-12-01" (ou ISO completo) → dia às 7h. Sem data: hoje, daqui a 1 minuto.
    static func componentes(_ txt: String?) -> DateComponents {
        let cal = Calendar.current
        if let s = txt, s.count >= 10 {
            let f = DateFormatter(); f.calendar = cal; f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
            if let d = f.date(from: String(s.prefix(10))) {
                var c = cal.dateComponents([.year, .month, .day], from: d)
                if cal.isDateInToday(d) {
                    let agora = Date().addingTimeInterval(60)
                    c.hour = cal.component(.hour, from: agora); c.minute = cal.component(.minute, from: agora)
                } else { c.hour = 7; c.minute = 0 }
                return c
            }
        }
        return cal.dateComponents([.year, .month, .day, .hour, .minute], from: Date().addingTimeInterval(60))
    }

    // MARK: - Puxar as corridas feitas (app Saúde)

    /// call: { desde: ISO (opcional, padrão 30 dias atrás) } → { corridas: [{ id, inicio, fim, seg, km, kcal, fc, origem }] }
    @objc func lerCorridas(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.reject("App Saúde indisponível", "SEM_SUPORTE") }
        let distancia = HKQuantityType.quantityType(forIdentifier: .distanceWalkingRunning)!
        let batimento = HKQuantityType.quantityType(forIdentifier: .heartRate)!
        let energia = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!
        let ler: Set<HKObjectType> = [HKObjectType.workoutType(), distancia, batimento, energia]
        let iso = ISO8601DateFormatter()
        let desde = call.getString("desde").flatMap { iso.date(from: $0) } ?? Date().addingTimeInterval(-30 * 86400)
        saude.requestAuthorization(toShare: nil, read: ler) { [weak self] _, erro in
            guard let self = self else { return }
            if let erro = erro { return call.reject(erro.localizedDescription, "NEGADO") }
            let filtro = NSCompoundPredicate(andPredicateWithSubpredicates: [
                HKQuery.predicateForSamples(withStart: desde, end: nil, options: .strictStartDate),
                HKQuery.predicateForWorkouts(with: .running)
            ])
            let ordem = [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]
            let q = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: filtro, limit: 60, sortDescriptors: ordem) { _, amostras, erro in
                if let erro = erro { return call.reject(erro.localizedDescription, "ERRO") }
                let lista: [JSObject] = (amostras as? [HKWorkout] ?? []).map { w in
                    var km = 0.0, kcal = 0.0, fc = 0.0
                    if #available(iOS 16.0, *) {
                        km = (w.statistics(for: distancia)?.sumQuantity()?.doubleValue(for: .meter()) ?? 0) / 1000
                        kcal = w.statistics(for: energia)?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0
                        fc = w.statistics(for: batimento)?.averageQuantity()?.doubleValue(for: HKUnit.count().unitDivided(by: .minute())) ?? 0
                    } else {
                        km = (w.totalDistance?.doubleValue(for: .meter()) ?? 0) / 1000
                        kcal = w.totalEnergyBurned?.doubleValue(for: .kilocalorie()) ?? 0
                    }
                    return [
                        "id": w.uuid.uuidString,
                        "inicio": iso.string(from: w.startDate),
                        "fim": iso.string(from: w.endDate),
                        "seg": Int(w.duration.rounded()),
                        "km": (km * 100).rounded() / 100,
                        "kcal": Int(kcal.rounded()),
                        "fc": Int(fc.rounded()),
                        "origem": w.sourceRevision.source.name
                    ]
                }
                call.resolve(["corridas": lista])
            }
            self.saude.execute(q)
        }
    }

    // MARK: - Batimento e gasto de um treino (musculação ou qualquer outro)

    /// call: { inicio: ISO, fim: ISO } → { fc, fc_max, kcal } medidos pelo relógio nesse horário (0 quando não tem dado)
    /// Usa as amostras do Saúde no intervalo: vale com ou sem "Exercício" aberto no relógio (aberto mede mais vezes).
    @objc func lerTreino(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.reject("App Saúde indisponível", "SEM_SUPORTE") }
        let iso = ISO8601DateFormatter(); iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let iso2 = ISO8601DateFormatter()
        let lerData: (String) -> Date? = { k in call.getString(k).flatMap { iso.date(from: $0) ?? iso2.date(from: $0) } }
        guard let ini = lerData("inicio"), let fim = lerData("fim"), fim > ini else { return call.reject("Horário inválido", "ARGUMENTO") }
        let batimento = HKQuantityType.quantityType(forIdentifier: .heartRate)!
        let energia = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!
        saude.requestAuthorization(toShare: nil, read: [batimento, energia, HKObjectType.workoutType()]) { [weak self] _, erro in
            guard let self = self else { return }
            if let erro = erro { return call.reject(erro.localizedDescription, "NEGADO") }
            let filtro = HKQuery.predicateForSamples(withStart: ini, end: fim, options: [])
            let bpm = HKUnit.count().unitDivided(by: .minute())
            let grupo = DispatchGroup(); var fc = 0.0, fcMax = 0.0, kcal = 0.0
            grupo.enter()
            self.saude.execute(HKStatisticsQuery(quantityType: batimento, quantitySamplePredicate: filtro, options: [.discreteAverage, .discreteMax]) { _, st, _ in
                fc = st?.averageQuantity()?.doubleValue(for: bpm) ?? 0; fcMax = st?.maximumQuantity()?.doubleValue(for: bpm) ?? 0; grupo.leave()
            })
            grupo.enter()
            self.saude.execute(HKStatisticsQuery(quantityType: energia, quantitySamplePredicate: filtro, options: .cumulativeSum) { _, st, _ in
                kcal = st?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0; grupo.leave()
            })
            grupo.notify(queue: .main) { call.resolve(["fc": Int(fc.rounded()), "fc_max": Int(fcMax.rounded()), "kcal": Int(kcal.rounded())]) }
        }
    }

    // MARK: - Treinos de qualquer tipo (Puxar do relógio, 10/12)

    /// call: { desde: ISO } → { treinos: [{ id, tipo, inicio, fim, seg, km, kcal, fc, aparelho }] }
    /// tipo já vem no idioma do app: corrida, caminhada, bike, hiit, eliptico, escada, natacao, danca, remo, musculacao, outro.
    @objc func lerTreinosDoDia(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { return call.reject("App Saúde indisponível", "SEM_SUPORTE") }
        let batimento = HKQuantityType.quantityType(forIdentifier: .heartRate)!
        let energia = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!
        let distancias: [HKQuantityType] = [.distanceWalkingRunning, .distanceCycling, .distanceSwimming].compactMap { HKQuantityType.quantityType(forIdentifier: $0) }
        var ler: Set<HKObjectType> = [HKObjectType.workoutType(), batimento, energia]
        distancias.forEach { ler.insert($0) }
        let iso = ISO8601DateFormatter()
        let desde = call.getString("desde").flatMap { iso.date(from: $0) } ?? Calendar.current.startOfDay(for: Date().addingTimeInterval(-2 * 86400))
        saude.requestAuthorization(toShare: nil, read: ler) { [weak self] _, erro in
            guard let self = self else { return }
            if let erro = erro { return call.reject(erro.localizedDescription, "NEGADO") }
            let filtro = HKQuery.predicateForSamples(withStart: desde, end: nil, options: .strictStartDate)
            let ordem = [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]
            let q = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: filtro, limit: 40, sortDescriptors: ordem) { _, amostras, erro in
                if let erro = erro { return call.reject(erro.localizedDescription, "ERRO") }
                let lista: [JSObject] = (amostras as? [HKWorkout] ?? []).map { w in
                    var km = 0.0, kcal = 0.0, fc = 0.0
                    if #available(iOS 16.0, *) {
                        for d in distancias { km += (w.statistics(for: d)?.sumQuantity()?.doubleValue(for: .meter()) ?? 0) / 1000 }
                        kcal = w.statistics(for: energia)?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0
                        fc = w.statistics(for: batimento)?.averageQuantity()?.doubleValue(for: HKUnit.count().unitDivided(by: .minute())) ?? 0
                    } else {
                        km = (w.totalDistance?.doubleValue(for: .meter()) ?? 0) / 1000
                        kcal = w.totalEnergyBurned?.doubleValue(for: .kilocalorie()) ?? 0
                    }
                    return [
                        "id": w.uuid.uuidString,
                        "tipo": self.nomeTipo(w.workoutActivityType),
                        "inicio": iso.string(from: w.startDate),
                        "fim": iso.string(from: w.endDate),
                        "seg": Int(w.duration.rounded()),
                        "km": (km * 100).rounded() / 100,
                        "kcal": Int(kcal.rounded()),
                        "fc": Int(fc.rounded()),
                        "aparelho": w.sourceRevision.source.name
                    ]
                }
                call.resolve(["treinos": lista])
            }
            self.saude.execute(q)
        }
    }

    private func nomeTipo(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .running: return "corrida"
        case .walking, .hiking: return "caminhada"
        case .cycling, .handCycling: return "bike"
        case .highIntensityIntervalTraining, .crossTraining, .mixedCardio, .functionalStrengthTraining, .jumpRope, .kickboxing, .boxing: return "hiit"
        case .elliptical: return "eliptico"
        case .stairClimbing, .stairs, .stepTraining: return "escada"
        case .swimming: return "natacao"
        case .dance, .cardioDance, .socialDance: return "danca"
        case .rowing: return "remo"
        case .traditionalStrengthTraining, .coreTraining, .yoga, .pilates, .flexibility, .cooldown, .mindAndBody: return "musculacao"
        default: return "outro"
        }
    }
}
