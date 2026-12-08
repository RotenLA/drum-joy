#include "MainComponent.h"
#include "BinaryData.h"

using namespace juce;

static String u8(const char* s) { return String::fromUTF8(s); }
static var err(const String& m) { auto* o = new DynamicObject(); o->setProperty("__error", m); return var(o); }

MainComponent::MainComponent() {
    web = std::make_unique<WebBrowserComponent>(makeOptions());
    addAndMakeVisible(*web);
    web->goToURL(WebBrowserComponent::getResourceProviderRoot());
    setSize(1100, 760);
}

void MainComponent::resized() { if (web) web->setBounds(getLocalBounds()); }

File MainComponent::dataDir() {
    auto dir = File::getSpecialLocation(File::userApplicationDataDirectory).getChildFile("AeroGameChartTool");
    dir.createDirectory();
    return dir;
}

var MainComponent::readSettings() {
    auto parsed = JSON::parse(dataDir().getChildFile("settings.json").loadFileAsString());
    return parsed.isObject() ? parsed : var(new DynamicObject());
}

// every file below a folder, skipping dependency / VCS folders
static void collectFiles(const File& dir, Array<File>& out) {
    for (const auto& entry : RangedDirectoryIterator(dir, false, "*", File::findFilesAndDirectories)) {
        auto f = entry.getFile();
        if (entry.isDirectory()) {
            auto name = f.getFileName();
            if (name != "node_modules" && name != ".git") collectFiles(f, out);
        } else {
            out.add(f);
        }
    }
}

static bool writeBytes(const File& f, const void* data, size_t size) {
    f.getParentDirectory().createDirectory();
    return f.replaceWithData(data, size);
}

// ------------------------------------------------------------------ web view options + bridge

WebBrowserComponent::Options MainComponent::makeOptions() {
    using Opt = WebBrowserComponent::Options;
    return Opt {}
        .withBackend(Opt::Backend::webview2)
        .withWinWebView2Options(Opt::WinWebView2 {}.withUserDataFolder(dataDir().getChildFile("WebView2")))
        .withNativeIntegrationEnabled()
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withResourceProvider([this](const String& url) { return provide(url); })
        .withNativeFunction("pickFolder", [this](Args a, Done d) { pickFolder(a[0].toString(), a[1].toString(), std::move(d)); })
        .withNativeFunction("listFiles", [](Args a, Done d) {
            File root(a[0].toString());
            Array<File> files;
            if (root.isDirectory()) collectFiles(root, files);
            files.sort();
            Array<var> out;
            for (auto& f : files) {
                auto* o = new DynamicObject();
                o->setProperty("name", f.getFileName());
                o->setProperty("path", f.getFullPathName());
                o->setProperty("dir", f.getParentDirectory().getFullPathName());
                out.add(var(o));
            }
            d(out);
        })
        .withNativeFunction("writeFile", [](Args a, Done d) {
            File f(a[0].toString());
            MemoryOutputStream mo;
            if (!Base64::convertFromBase64(mo, a[1].toString())) { d(err("base64")); return; }
            d(writeBytes(f, mo.getData(), mo.getDataSize()) ? var(true) : err(u8("写入失败：") + f.getFullPathName()));
        })
        .withNativeFunction("writeText", [](Args a, Done d) {
            File f(a[0].toString());
            auto text = a[1].toString();
            d(writeBytes(f, text.toRawUTF8(), text.getNumBytesAsUTF8()) ? var(true) : err(u8("写入失败：") + f.getFullPathName()));
        })
        .withNativeFunction("deleteFile", [](Args a, Done d) {
            File f(a[0].toString());
            d(! f.exists() || f.deleteFile() ? var(true) : err(u8("删除失败：") + f.getFullPathName()));
        })
        .withNativeFunction("joinPath", [](Args a, Done d) {
            d(File(a[0].toString()).getChildFile(a[1].toString()).getFullPathName());
        })
        .withNativeFunction("openFolder", [](Args a, Done d) {
            File dir(a[0].toString());
            d(dir.isDirectory() && dir.startAsProcess());
        })
        .withNativeFunction("getSettings", [](Args, Done d) { d(readSettings()); })
        // merged write: each tab stores its own folders without overwriting the others
        .withNativeFunction("setSettings", [](Args a, Done d) {
            auto current = readSettings();
            if (auto* incoming = a[0].getDynamicObject())
                for (auto& p : incoming->getProperties())
                    current.getDynamicObject()->setProperty(p.name, p.value);
            auto text = JSON::toString(current);
            d(writeBytes(dataDir().getChildFile("settings.json"), text.toRawUTF8(), text.getNumBytesAsUTF8()));
        });
}

static const char* mimeFor(const String& name) {
    auto e = name.fromLastOccurrenceOf(".", false, false).toLowerCase();
    if (e == "html") return "text/html";
    if (e == "js" || e == "mjs") return "text/javascript";
    if (e == "css") return "text/css";
    if (e == "svg") return "image/svg+xml";
    if (e == "png") return "image/png";
    if (e == "jpg" || e == "jpeg") return "image/jpeg";
    if (e == "ico") return "image/x-icon";
    if (e == "json") return "application/json";
    if (e == "woff2") return "font/woff2";
    if (e == "woff") return "font/woff";
    if (e == "wasm") return "application/wasm";
    return "application/octet-stream";
}

std::optional<WebBrowserComponent::Resource> MainComponent::provide(const String& urlIn) {
    String path = urlIn.upToFirstOccurrenceOf("?", false, false);
    // local file read: /__fs/<encoded absolute path>
    if (path.startsWith("/__fs/")) {
        File f(URL::removeEscapeChars(path.substring(6)));
        if (!f.existsAsFile()) return std::nullopt;
        MemoryBlock mb;
        if (!f.loadFileAsData(mb)) return std::nullopt;
        std::vector<std::byte> data(mb.getSize());
        if (mb.getSize() > 0) std::memcpy(data.data(), mb.getData(), mb.getSize());
        return WebBrowserComponent::Resource { std::move(data), "application/octet-stream" };
    }
    String name = path == "/" || path.isEmpty() ? "index.html" : path.fromLastOccurrenceOf("/", false, false);
    for (int i = 0; i < BinaryData::namedResourceListSize; ++i) {
        if (name != BinaryData::getNamedResourceOriginalFilename(BinaryData::namedResourceList[i])) continue;
        int size = 0;
        auto* p = BinaryData::getNamedResource(BinaryData::namedResourceList[i], size);
        std::vector<std::byte> data((size_t) size);
        if (size > 0) std::memcpy(data.data(), p, (size_t) size);
        return WebBrowserComponent::Resource { std::move(data), mimeFor(name) };
    }
    return std::nullopt;
}

// The dialog always starts inside the folder the UI passes (the one currently shown
// for that button), so the system never falls back to "wherever the last dialog was".
void MainComponent::pickFolder(const String& title, const String& startPath, Done done) {
    File start = File::getSpecialLocation(File::userDocumentsDirectory);
    if (startPath.isNotEmpty() && File::isAbsolutePath(startPath) && File(startPath).isDirectory()) start = File(startPath);
    chooser = std::make_unique<FileChooser>(title.isNotEmpty() ? title : u8("选择文件夹"), start);
    chooser->launchAsync(FileBrowserComponent::openMode | FileBrowserComponent::canSelectDirectories,
                         [done](const FileChooser& fc) {
                             auto r = fc.getResult();
                             done(r == File() ? var() : var(r.getFullPathName()));
                         });
}
