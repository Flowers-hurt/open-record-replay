#!/bin/sh
set -eu
# Standalone Command Line Tools ship Swift Testing outside the default search paths.
developer="$(xcode-select -p)/Library/Developer"
if [ -d "$developer/Frameworks/Testing.framework" ]; then
  set -- -Xswiftc "-F$developer/Frameworks" \
    -Xlinker -rpath -Xlinker "$developer/Frameworks" \
    -Xlinker -rpath -Xlinker "$developer/usr/lib"
fi
exec swift test --package-path packages/platform-macos --disable-xctest "$@"
