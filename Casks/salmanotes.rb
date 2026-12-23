cask "salmanotes" do
  arch arm: "aarch64", intel: "x64"

  version "2.9.0"
  sha256 arm:   "f34c5cc4b80343d198e9867d766ad79e1ec699015bb74afc884c73b54b0af431",
         intel: "90a1ab687130ae9a53c4e41395746e364941a22200cbe8b3094ed1e10e496749"

  url "https://github.com/kmaqsudi/SalmaNotes/releases/download/app-v#{version}/SalmaNotes_#{version}_#{arch}.dmg"
  name "SalmaNotes"
  desc "Notepad for Mac"
  homepage "https://salmanotes.com/"

  livecheck do
    url :url
    strategy :github_latest
  end

  # The app updates itself (File → Check for Updates…).
  auto_updates true
  depends_on :macos

  app "SalmaNotes.app"

  # Releases are ad-hoc signed, not notarized. Clear the quarantine flag so
  # Gatekeeper does not block the first launch.
  postflight_steps do
    run "/usr/bin/xattr",
        args:           ["-dr", "com.apple.quarantine", "SalmaNotes.app"],
        chdir:          ".",
        writable_paths: ["SalmaNotes.app"],
        writable_base:  :appdir,
        base:           nil
  end

  # The bundle identifier and data folders kept their pre-rename names, so
  # tabs and settings carried over from NotepadMac.
  zap trash: [
    "~/Library/Application Support/com.kmaqsudi.notepad",
    "~/Library/Application Support/com.kmaqsudi.notepadmac",
    "~/Library/Caches/com.kmaqsudi.notepadmac",
    "~/Library/Preferences/com.kmaqsudi.notepadmac.plist",
    "~/Library/Saved Application State/com.kmaqsudi.notepadmac.savedState",
    "~/Library/WebKit/com.kmaqsudi.notepadmac",
  ]
end
