cask "salmanotes" do
  arch arm: "aarch64", intel: "x64"

  version "2.8.1"
  sha256 arm:   "53746fd9f23544529a6246d88662135406bed08edce5ed9d128f20898e1f9a25",
         intel: "9e1b2048c1d95ebac6849ec3878dd71f706d4443de5f8262b709854437929621"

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
