#pragma once
#include <JuceHeader.h>

// Hosts the tool UI (embedded web build) in a WebBrowserComponent and provides the
// native side of tools/chart-tool/bridge.ts: folder picker, directory listing,
// file read (raw bytes through /__fs/<path>), write, delete and settings.
// All chart / audio work happens in the web UI; this side only touches the disk.
class MainComponent : public juce::Component {
public:
    MainComponent();
    void resized() override;

private:
    using Args = const juce::Array<juce::var>&;
    using Done = juce::WebBrowserComponent::NativeFunctionCompletion;

    juce::WebBrowserComponent::Options makeOptions();
    std::optional<juce::WebBrowserComponent::Resource> provide(const juce::String& url);
    void pickFolder(const juce::String& title, const juce::String& startPath, Done done);

    static juce::File dataDir();
    static juce::var readSettings();

    std::unique_ptr<juce::WebBrowserComponent> web;
    std::unique_ptr<juce::FileChooser> chooser;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(MainComponent)
};
