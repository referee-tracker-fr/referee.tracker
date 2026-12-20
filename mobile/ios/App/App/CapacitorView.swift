import SwiftUI
import Capacitor
import StoreKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        RTBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Enregistre les modules écrits pour Referee Tracker (pas d'extension npm pour eux).
class RTBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(RTAchatsPlugin())
    }
}

/// Achat Apple (StoreKit 2) : abonnements à la saison, non renouvelables. Le reçu signé par Apple (JWS) est rendu
/// au JavaScript, qui le fait vérifier par notre serveur (fonction achat-apple) avant d'ouvrir la formule.
@objc(RTAchatsPlugin)
public class RTAchatsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RTAchatsPlugin"
    public let jsName = "RTAchats"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "produits", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "acheter", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "recus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "terminer", returnType: CAPPluginReturnPromise)
    ]
    private var ecoute: Task<Void, Never>?

    override public func load() {
        // Achat validé plus tard (contrôle parental, paiement en attente) : le reçu arrive ici.
        ecoute = Task.detached { [weak self] in
            for await r in Transaction.updates { self?.notifyListeners("recu", data: ["jws": r.jwsRepresentation], retainUntilConsumed: true) }
        }
    }

    @objc func produits(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let liste = try await Product.products(for: ids)
                call.resolve(["produits": liste.map { ["id": $0.id, "titre": $0.displayName, "description": $0.description, "prix": $0.displayPrice] }])
            } catch { call.reject("Formules indisponibles : \(error.localizedDescription)") }
        }
    }

    @objc func acheter(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let compte = call.getString("compte").flatMap(UUID.init(uuidString:)) else {
            call.reject("Paramètres manquants"); return
        }
        Task {
            do {
                guard let produit = try await Product.products(for: [id]).first else { call.reject("Formule introuvable"); return }
                switch try await produit.purchase(options: [.appAccountToken(compte)]) {
                case .success(let r):
                    var tid = ""
                    if case .verified(let t) = r { tid = String(t.id) }
                    call.resolve(["etat": "achete", "jws": r.jwsRepresentation, "transaction": tid])
                case .pending: call.resolve(["etat": "en_attente"])
                case .userCancelled: call.resolve(["etat": "annule"])
                @unknown default: call.resolve(["etat": "inconnu"])
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }

    /// Reçus encore valables sur ce compte Apple (« Restaurer mes achats »).
    @objc func recus(_ call: CAPPluginCall) {
        Task {
            var l: [String] = []
            for await r in Transaction.currentEntitlements { l.append(r.jwsRepresentation) }
            call.resolve(["jws": l])
        }
    }

    /// À appeler quand notre serveur a enregistré l'achat : Apple ne le représente plus.
    @objc func terminer(_ call: CAPPluginCall) {
        let id = call.getString("transaction") ?? ""
        Task {
            for await r in Transaction.unfinished {
                if case .verified(let t) = r, String(t.id) == id { await t.finish() }
            }
            call.resolve()
        }
    }
}
