// Claude Sentinel — ilha do Mac.
//
// Uma pílula preta no topo da tela (colada no notch, quando houver). Compacta, mostra só o
// cavaleirinho e um ponto de cor com o estado das sessões do Claude Code. Ao passar o mouse,
// a ilha se expande e mostra a cena animada do cavaleiro.
//
// Dados: a cada 2 s lê os arquivos que os hooks do plugin claude-sentinel do Claude Code gravam
// em ~/.claude-sentinel/sessoes/ (um por sessão). Não usa a rede.

import AppKit
import ServiceManagement
import WebKit

// MARK: - Tamanhos

struct Medidas {
    static let compactaLargura: CGFloat = 132      // sem notch
    static let ladoDoNotch: CGFloat = 64           // com notch: quanto a pílula passa de cada lado
    static let expandidaLargura: CGFloat = 620
    static let expandidaAltura: CGFloat = 210
    static let atrasoParaRecolher: TimeInterval = 0.35
}

// MARK: - Janela

final class PainelIlha: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

final class VistaComHover: NSView {
    var aoEntrar: (() -> Void)?
    var aoSair: (() -> Void)?

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: .zero,
                                       options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
                                       owner: self, userInfo: nil))
    }
    override func mouseEntered(with event: NSEvent) { aoEntrar?() }
    override func mouseExited(with event: NSEvent) { aoSair?() }
}

final class WebDaIlha: WKWebView {
    var montarMenu: ((NSMenu) -> Void)?
    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {
        menu.removeAllItems()
        montarMenu?(menu)
    }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

// MARK: - App

final class Ilha: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    private var painel: PainelIlha!
    private var web: WebDaIlha!
    private var expandida = false
    private var recolher: DispatchWorkItem?
    private var pronto = false
    private var timer: Timer?

    private var temas: [(id: String, nome: String)] = []
    private var temaEscolhido: String {
        get { UserDefaults.standard.string(forKey: "tema") ?? "cavaleiro" }
        set { UserDefaults.standard.set(newValue, forKey: "tema") }
    }

    private var somLigado: Bool {
        get { UserDefaults.standard.object(forKey: "somLigado") as? Bool ?? true }
        set { UserDefaults.standard.set(newValue, forKey: "somLigado") }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let conteudo = VistaComHover()
        conteudo.wantsLayer = true
        conteudo.layer?.backgroundColor = .clear

        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "ilha")
        config.mediaTypesRequiringUserActionForPlayback = []
        web = WebDaIlha(frame: .zero, configuration: config)
        web.setValue(false, forKey: "drawsBackground")
        web.navigationDelegate = self
        web.autoresizingMask = [.width, .height]
        web.montarMenu = { [weak self] menu in self?.montarMenu(menu) }
        conteudo.addSubview(web)

        painel = PainelIlha(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel],
                            backing: .buffered, defer: false)
        painel.isOpaque = false
        painel.backgroundColor = .clear
        painel.hasShadow = false
        painel.level = .statusBar                       // por cima da barra de menus
        painel.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
        painel.isMovable = false
        painel.hidesOnDeactivate = false
        painel.contentView = conteudo
        web.frame = conteudo.bounds

        conteudo.aoEntrar = { [weak self] in self?.mouseEntrou() }
        conteudo.aoSair = { [weak self] in self?.mouseSaiu() }

        posicionar(animado: false)
        painel.orderFrontRegardless()

        NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification,
                                               object: nil, queue: .main) { [weak self] _ in
            self?.posicionar(animado: false)
        }

        guard let html = Bundle.main.url(forResource: "ilha", withExtension: "html") else {
            NSLog("Claude Sentinel: ilha.html não encontrado no pacote do app")
            return
        }
        web.loadFileURL(html, allowingReadAccessTo: html.deletingLastPathComponent())
    }

    // MARK: Posição e tamanho

    private var tela: NSScreen { NSScreen.screens.first ?? NSScreen.main! }

    /// Largura do notch (0 se a tela não tiver) e altura da faixa da barra de menus.
    private func medidasDaTela() -> (notch: CGFloat, altura: CGFloat) {
        let t = tela
        let barra = max(t.frame.maxY - t.visibleFrame.maxY, 24)
        if #available(macOS 12.0, *), t.safeAreaInsets.top > 0,
           let esq = t.auxiliaryTopLeftArea, let dir = t.auxiliaryTopRightArea {
            return (max(0, dir.minX - esq.maxX), t.safeAreaInsets.top)
        }
        return (0, barra)
    }

    private func posicionar(animado: Bool) {
        let t = tela.frame
        let (notch, altura) = medidasDaTela()
        let tamanho: NSSize
        if expandida {
            tamanho = NSSize(width: max(Medidas.expandidaLargura, notch + 2 * Medidas.ladoDoNotch),
                             height: Medidas.expandidaAltura)
        } else {
            tamanho = NSSize(width: notch > 0 ? notch + 2 * Medidas.ladoDoNotch : Medidas.compactaLargura,
                             height: altura)
        }
        let quadro = NSRect(x: (t.midX - tamanho.width / 2).rounded(), y: t.maxY - tamanho.height,
                            width: tamanho.width, height: tamanho.height)
        if animado {
            NSAnimationContext.runAnimationGroup { ctx in
                ctx.duration = 0.22
                ctx.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
                painel.animator().setFrame(quadro, display: true)
            }
        } else {
            painel.setFrame(quadro, display: true)
        }
        js("window.ilha && ilha.layout({notch: \(Int(expandida ? 0 : notch))})")
    }

    // MARK: Hover

    private func mouseEntrou() {
        recolher?.cancel()
        guard !expandida else { return }
        expandida = true
        posicionar(animado: true)
        js("window.ilha && ilha.expandir(true)")
    }

    private func mouseSaiu() {
        recolher?.cancel()
        let tarefa = DispatchWorkItem { [weak self] in
            guard let self, self.expandida else { return }
            self.expandida = false
            self.js("window.ilha && ilha.expandir(false)")
            self.posicionar(animado: true)
        }
        recolher = tarefa
        DispatchQueue.main.asyncAfter(deadline: .now() + Medidas.atrasoParaRecolher, execute: tarefa)
    }

    // MARK: Menu (clique direito)

    private func montarMenu(_ menu: NSMenu) {
        let som = NSMenuItem(title: "Sons", action: #selector(alternarSom), keyEquivalent: "")
        som.target = self
        som.state = somLigado ? .on : .off
        menu.addItem(som)

        let login = NSMenuItem(title: "Abrir ao iniciar o Mac", action: #selector(alternarLogin), keyEquivalent: "")
        login.target = self
        login.state = SMAppService.mainApp.status == .enabled ? .on : .off
        menu.addItem(login)

        if temas.count > 1 {
            let item = NSMenuItem(title: "Tema", action: nil, keyEquivalent: "")
            let sub = NSMenu()
            for t in temas {
                let op = NSMenuItem(title: t.nome, action: #selector(escolherTema(_:)), keyEquivalent: "")
                op.target = self
                op.representedObject = t.id
                op.state = t.id == temaEscolhido ? .on : .off
                sub.addItem(op)
            }
            item.submenu = sub
            menu.addItem(item)
        }

        menu.addItem(.separator())
        let sair = NSMenuItem(title: "Sair do Claude Sentinel", action: #selector(sairDoApp), keyEquivalent: "")
        sair.target = self
        menu.addItem(sair)
    }

    @objc private func alternarSom() {
        somLigado.toggle()
        js("window.sentinela && sentinela.silenciar(\(!somLigado))")
    }

    @objc private func alternarLogin() {
        do {
            if SMAppService.mainApp.status == .enabled {
                try SMAppService.mainApp.unregister()
            } else {
                try SMAppService.mainApp.register()
            }
        } catch {
            let alerta = NSAlert()
            alerta.messageText = "Não foi possível mudar a abertura automática"
            alerta.informativeText = "Mova o app para a pasta Aplicativos e tente de novo, ou ative em Ajustes do Sistema › Geral › Itens de Início.\n\n\(error.localizedDescription)"
            alerta.runModal()
        }
    }

    @objc private func escolherTema(_ item: NSMenuItem) {
        guard let id = item.representedObject as? String else { return }
        temaEscolhido = id
        aplicarTema()
    }

    private func aplicarTema() {
        let id = (Ilha.argumento("--tema") ?? temaEscolhido).filter { $0.isLetter || $0.isNumber || $0 == "-" }
        js("window.ilha && ilha.tema('\(id)')")
    }

    @objc private func sairDoApp() { NSApp.terminate(nil) }

    // MARK: Ponte com a página

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let corpo = message.body as? [String: Any], corpo["tipo"] as? String == "pronto" else { return }
        pronto = true
        temas = (corpo["temas"] as? [[String: Any]] ?? []).compactMap { t in
            guard let id = t["id"] as? String, let nome = t["nome"] as? String else { return nil }
            return (id, nome)
        }
        aplicarTema()
        posicionar(animado: false)
        js("window.sentinela && sentinela.silenciar(\(!somLigado))")
        buscar()
        timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.buscar() }
        if let pasta = Ilha.argumento("--teste") { autoTeste(pasta: pasta) }
    }

    // MARK: Autoteste (desenvolvimento): --teste <pasta> [--demo permissao|pergunta|plano|terminou|busy]

    static func argumento(_ nome: String) -> String? {
        let a = CommandLine.arguments
        guard let i = a.firstIndex(of: nome), i + 1 < a.count else { return nil }
        return a[i + 1]
    }

    private func autoTeste(pasta: String) {
        timer?.invalidate()
        if let demo = Ilha.argumento("--demo") { js("cavaleiroTeste('\(demo)')") }
        func foto(_ nome: String, depois: @escaping () -> Void) {
            print("\(nome): janela \(painel.frame) tela \(tela.frame) notch \(medidasDaTela())")
            web.takeSnapshot(with: nil) { imagem, _ in
                if let imagem, let tiff = imagem.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                   let png = rep.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: pasta).appendingPathComponent(nome + ".png"))
                }
                depois()
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
            foto("compacta") {
                self.web.evaluateJavaScript("cavaleiroSons('terminou'); 1") { _, _ in
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                        self.web.evaluateJavaScript("cavaleiroSom()") { estado, _ in print("som: \(estado ?? "nenhum")") }
                    }
                }
                self.mouseEntrou()
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
                    foto("expandida") {
                        self.expandida = true
                        self.mouseSaiu()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) {
                            foto("recolhida") { NSApp.terminate(nil) }
                        }
                    }
                }
            }
        }
    }

    private func js(_ codigo: String) {
        guard pronto || codigo.hasPrefix("window.ilha") else { return }
        web.evaluateJavaScript(codigo, completionHandler: nil)
    }

    // MARK: Dados

    private func buscar() {
        entregar(Ilha.sessoesDosHooks())
    }

    /// Sessões gravadas pelos hooks do plugin claude-sentinel (~/.claude-sentinel/sessoes/*.json).
    static func sessoesDosHooks() -> [[String: Any]] {
        let pasta = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".claude-sentinel/sessoes")
        guard let arquivos = try? FileManager.default.contentsOfDirectory(
            at: pasta, includingPropertiesForKeys: [.contentModificationDateKey]) else { return [] }
        let limite = Date().addingTimeInterval(-12 * 3600)
        return arquivos.compactMap { url in
            guard url.pathExtension == "json",
                  let data = try? url.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate,
                  data > limite,
                  let bytes = try? Data(contentsOf: url),
                  var s = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any] else { return nil }
            s["tool"] = "claude"
            return s
        }
    }

    private func entregar(_ lista: [[String: Any]]) {
        guard let dados = try? JSONSerialization.data(withJSONObject: lista),
              let texto = String(data: dados, encoding: .utf8) else { return }
        js("window.sentinela && sentinela.atualizar(\(texto))")
    }
}

// MARK: - Início

let app = NSApplication.shared
let delegado = Ilha()
app.delegate = delegado
app.setActivationPolicy(.accessory)   // sem ícone no Dock
app.run()
